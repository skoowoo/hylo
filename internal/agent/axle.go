package agent

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/hardhacker/hylo/internal/build"
	"github.com/hardhacker/hylo/internal/config"
	"github.com/skoowoo/axle"
	"github.com/skoowoo/axle/llmprovider"
	axleperm "github.com/skoowoo/axle/permission"
	axlepolicy "github.com/skoowoo/axle/policy"
	axleprompt "github.com/skoowoo/axle/prompt"
	axleruntime "github.com/skoowoo/axle/runtime"
	"github.com/skoowoo/axle/session"
	sessionstore "github.com/skoowoo/axle/session/store"
	axleskill "github.com/skoowoo/axle/skill"
	"github.com/skoowoo/axle/workspace"
)

const (
	axleMaxImages     = 10
	axleMaxImageBytes = 20 * 1024 * 1024
)

var customModelRe = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._/:@#-]*$`)

// SanitizeModel validates and trims a model identifier (empty if invalid).
func SanitizeModel(id string) string {
	id = strings.TrimSpace(id)
	if id == "" || id == "default" || len(id) > 200 {
		return ""
	}
	if !customModelRe.MatchString(id) {
		return ""
	}
	return id
}

// AxleRunParams configures one in-process Axle execution on AxleEngine.
type AxleRunParams struct {
	BotKey             string // non-empty caches a long-lived Harness per slot
	Cwd                string
	VaultRoot          string
	Model              string
	Reasoning          axleruntime.ReasoningEffort
	Prompt             string
	SystemInstructions string
	Reminder           string
	ImagePaths         []string
	UploadRoot         string
	SessionID          string
	NoPersist          bool
	DisableWorkspace   bool
	// Env provides the base shell environment (scrubbed by agsh on ingress).
	Env []string
	// EnvSet injects explicit variables (e.g. HYLO_API_KEY, skill app tokens) and allowlists them past scrubbing.
	EnvSet map[string]string
	// PrepareBotEnv runs only when opening a new cached bot Harness, returning harness-scoped
	// env vars (e.g. a bot-bound HYLO_RUN_ID) and a cleanup callback.
	PrepareBotEnv func() (env map[string]string, onClose func())
	// Meta is forwarded to RunInput.Meta (readable by native tools via runtime.RunInfoFromContext).
	Meta           map[string]any
	Provider       axleruntime.LLMProvider // overrides the shared Router (primarily for tests)
	ExtraTools     []axleruntime.Tool
	Skills         []axleskill.Source
	PermissionMode axleperm.Mode
	Emit           func(event string, data any)
	OnLocations    func(toolName string, locs []axleruntime.Location)
}

type cachedHarness struct {
	h           *axle.Harness
	fingerprint string
	onClose     func()
	refs        int
	retired     bool
}

// AxleEngine owns Hylo's process-level Axle provider Router, model cache,
// shared JSONL session store, and long-lived per-bot Harness cache.
type AxleEngine struct {
	mu           sync.Mutex
	vaultRoot    string
	cfg          config.AxleConfig
	httpClient   *http.Client
	router       *llmprovider.Router
	store        *sessionstore.JSONLStore
	harnesses    map[string]*cachedHarness
	modelsLoaded bool
	modelsState  ModelsState
	closed       bool
}

// NewAxleEngine creates an App-level Axle runtime with one shared Router and HTTP pool.
func NewAxleEngine(vaultRoot string, initialCfg config.AxleConfig, proxy config.Proxy) *AxleEngine {
	client := newAxleHTTPClient(proxy)
	rcfg := buildAxleRouterConfig(initialCfg, client)
	return &AxleEngine{
		vaultRoot:  vaultRoot,
		cfg:        initialCfg,
		httpClient: client,
		router:     llmprovider.BuildRouter(rcfg),
		harnesses:  make(map[string]*cachedHarness),
	}
}

func newAxleHTTPClient(proxy config.Proxy) *http.Client {
	var tr *http.Transport
	if proxy.Addr() != "" {
		tr = proxy.Transport()
	} else {
		tr = &http.Transport{
			Proxy:               http.ProxyFromEnvironment,
			IdleConnTimeout:     90 * time.Second,
			TLSHandshakeTimeout: 15 * time.Second,
		}
	}
	tr.ResponseHeaderTimeout = 180 * time.Second
	return &http.Client{Transport: tr}
}

// buildAxleRouterConfig overlays Hylo's [axle] config with standard provider
// env vars without reading ~/.config/axle.
func buildAxleRouterConfig(a config.AxleConfig, client *http.Client) llmprovider.RouterConfig {
	return llmprovider.RouterConfig{
		DefaultModel: a.DefaultModel,
		UserAgent:    "hylo/" + build.Get().Version,
		HTTPClient:   client,
		DeepSeek:     llmprovider.EndpointConfig{APIKey: a.DeepSeek.APIKey, BaseURL: a.DeepSeek.BaseURL},
		Anthropic:    llmprovider.EndpointConfig{APIKey: a.Anthropic.APIKey, BaseURL: a.Anthropic.BaseURL},
		OpenAI:       llmprovider.EndpointConfig{APIKey: a.OpenAI.APIKey, BaseURL: a.OpenAI.BaseURL},
		Gemini:       llmprovider.EndpointConfig{APIKey: a.Gemini.APIKey, BaseURL: a.Gemini.BaseURL},
		Google:       llmprovider.EndpointConfig{APIKey: a.Google.APIKey, BaseURL: a.Google.BaseURL},
		OpenCodeGo:   llmprovider.EndpointConfig{APIKey: a.OpenCodeGo.APIKey, BaseURL: a.OpenCodeGo.BaseURL},
		Compat:       llmprovider.EndpointConfig{APIKey: a.Compat.APIKey, BaseURL: a.Compat.BaseURL, Model: a.Compat.Model},
	}.WithEnv()
}

// Router returns the shared hot-reloadable provider Router.
func (e *AxleEngine) Router() *llmprovider.Router {
	return e.router
}

// Reload atomically updates built-in provider credentials and defaults on the
// shared Router without rebuilding any cached bot Harnesses.
func (e *AxleEngine) Reload(cfg config.AxleConfig) {
	e.mu.Lock()
	e.cfg = cfg
	e.modelsLoaded = false
	rcfg := buildAxleRouterConfig(cfg, e.httpClient)
	e.mu.Unlock()
	e.router.Reload(rcfg)
}

// SetProxy replaces the outbound HTTP transport and reloads the shared Router.
func (e *AxleEngine) SetProxy(proxy config.Proxy) {
	client := newAxleHTTPClient(proxy)
	e.mu.Lock()
	e.httpClient = client
	e.modelsLoaded = false
	rcfg := buildAxleRouterConfig(e.cfg, client)
	e.mu.Unlock()
	e.router.Reload(rcfg)
}

// Models returns configured providers and available models, caching until
// Reload, SetProxy, or force=true.
func (e *AxleEngine) Models(ctx context.Context, force bool) ModelsState {
	e.mu.Lock()
	if !force && e.modelsLoaded {
		st := e.modelsState
		e.mu.Unlock()
		return st
	}
	rcfg := buildAxleRouterConfig(e.cfg, e.httpClient)
	e.mu.Unlock()

	st := probeModels(ctx, rcfg, e.router)

	e.mu.Lock()
	e.modelsState = st
	e.modelsLoaded = true
	e.mu.Unlock()
	return st
}

func probeModels(ctx context.Context, cfg llmprovider.RouterConfig, router *llmprovider.Router) ModelsState {
	builtins := llmprovider.BuiltinProviders()
	providers := make([]ProviderStatus, 0, len(builtins))
	for _, bp := range builtins {
		ep, _ := cfg.Endpoint(bp.ID)
		configured := strings.TrimSpace(ep.APIKey) != ""
		if bp.NeedsBaseURL {
			configured = strings.TrimSpace(ep.BaseURL) != ""
		}
		label := bp.Label
		if label == "" {
			label = bp.ID
		}
		providers = append(providers, ProviderStatus{
			ID:         bp.ID,
			Label:      label,
			Configured: configured,
		})
	}
	state := ModelsState{
		Available:    cfg.HasLLMProvider(),
		DefaultModel: cfg.DefaultModel,
		Version:      build.Get().Version,
		Providers:    providers,
		Models:       []ModelOption{DefaultModelOption},
	}
	if !cfg.HasLLMProvider() || router == nil {
		return state
	}
	pctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	infos, err := router.ListModels(pctx)
	if err != nil || len(infos) == 0 {
		return state
	}
	seen := map[string]struct{}{}
	for _, info := range infos {
		if info.ID == "" {
			continue
		}
		if _, ok := seen[info.ID]; ok {
			continue
		}
		seen[info.ID] = struct{}{}
		label := info.Label
		if label == "" {
			label = info.ID
		} else if info.Provider != "" && !strings.Contains(label, "("+info.Provider+")") {
			label = fmt.Sprintf("%s (%s)", label, info.Provider)
		}
		state.Models = append(state.Models, ModelOption{
			ID:       info.ID,
			Label:    label,
			Provider: info.Provider,
		})
	}
	return state
}

func (e *AxleEngine) sessionStore() (*sessionstore.JSONLStore, error) {
	if strings.TrimSpace(e.vaultRoot) == "" {
		return nil, nil
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.store != nil {
		return e.store, nil
	}
	dir := filepath.Join(e.vaultRoot, ".hylo", "axle", "sessions")
	st, err := sessionstore.NewJSONLStore(dir)
	if err != nil {
		return nil, err
	}
	e.store = st
	return st, nil
}

// DeleteSession removes a persisted Axle JSONL session file if present.
func (e *AxleEngine) DeleteSession(sessionID string) error {
	sessionID = strings.TrimSpace(sessionID)
	if sessionID == "" {
		return nil
	}
	st, err := e.sessionStore()
	if err != nil || st == nil {
		return err
	}
	err = session.Delete(context.Background(), session.DeleteOptions{
		Store:     st,
		SessionID: sessionID,
	})
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return nil
}

// GCBlobs sweeps unreferenced content-addressed blobs across live sessions.
func (e *AxleEngine) GCBlobs() (sessionstore.BlobGCReport, error) {
	st, err := e.sessionStore()
	if err != nil || st == nil {
		return sessionstore.BlobGCReport{}, err
	}
	return st.GCBlobs()
}

// InvalidateBot retires cached chat and pulse Harnesses for a bot.
func (e *AxleEngine) InvalidateBot(mateID string) {
	if mateID == "" {
		return
	}
	prefix := mateID + ":"
	_ = e.retireMatching(func(k string) bool {
		return k == mateID || strings.HasPrefix(k, prefix)
	}, false)
}

// InvalidateAll retires every cached bot Harness (e.g. after global skills/apps changes).
func (e *AxleEngine) InvalidateAll() {
	_ = e.retireMatching(func(string) bool { return true }, false)
}

// Close retires and closes all cached Harnesses.
func (e *AxleEngine) Close() error {
	return e.retireMatching(func(string) bool { return true }, true)
}

func (e *AxleEngine) retireMatching(match func(string) bool, markClosed bool) error {
	var toClose []*cachedHarness
	e.mu.Lock()
	if markClosed {
		e.closed = true
	}
	for k, ch := range e.harnesses {
		if match(k) {
			delete(e.harnesses, k)
			ch.retired = true
			if ch.refs == 0 {
				toClose = append(toClose, ch)
			}
		}
	}
	e.mu.Unlock()
	var errs []error
	for _, ch := range toClose {
		if err := closeCachedHarness(ch); err != nil {
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}

// CachedSlots returns the number of currently cached bot Harnesses.
func (e *AxleEngine) CachedSlots() int {
	e.mu.Lock()
	defer e.mu.Unlock()
	return len(e.harnesses)
}

// Run executes one turn on the App-level Router and SessionStore, reusing a
// cached per-bot Harness when BotKey is set, or using lightweight runtime.New
// directly for tool-less OneShot turns.
func (e *AxleEngine) Run(ctx context.Context, p AxleRunParams) (string, error) {
	sessionID := p.SessionID

	e.mu.Lock()
	rcfg := buildAxleRouterConfig(e.cfg, e.httpClient)
	e.mu.Unlock()

	prov := p.Provider
	if prov == nil {
		if !rcfg.HasLLMProvider() {
			return sessionID, fmt.Errorf("axle: no model provider configured (configure a provider API key in Settings → Models, or set %s)", strings.Join(llmprovider.APIKeyEnvNames(), " / "))
		}
		prov = e.router
	}

	model := p.Model
	if model == "" || model == "default" {
		model = rcfg.DefaultModel
	}
	reasoning := DefaultReasoning
	if strings.TrimSpace(string(p.Reasoning)) != "" {
		parsed, ok := axleruntime.ParseReasoningEffort(string(p.Reasoning))
		if !ok {
			return sessionID, fmt.Errorf("axle: unknown reasoning effort %q (want none|low|medium|high|max)", p.Reasoning)
		}
		reasoning = parsed
	}

	emit := p.Emit
	if emit == nil {
		emit = func(string, any) {}
	}
	emit("agent", map[string]any{"type": "status", "label": "initializing", "model": model})

	if p.DisableWorkspace {
		return runOneShot(ctx, prov, model, reasoning, p, emit)
	}

	permMode := p.PermissionMode
	if permMode == "" {
		permMode = axleperm.ModeStandard
	}
	if _, ok := axleperm.ParseMode(string(permMode)); !ok {
		return sessionID, fmt.Errorf("axle: unknown permission mode %q", permMode)
	}

	var store axleruntime.SessionStore
	if !p.NoPersist {
		st, serr := e.sessionStore()
		if serr != nil {
			return sessionID, fmt.Errorf("axle session store: %w", serr)
		}
		if st != nil {
			store = st
		}
	}

	if p.BotKey != "" && p.Provider == nil {
		ch, aerr := e.acquireBotHarness(ctx, p, model, reasoning, permMode, store)
		if aerr != nil {
			return sessionID, aerr
		}
		defer e.releaseHarness(ch)

		cw := 0
		if info, ok := e.router.LookupPresetModel(model); ok && info.ContextWindow > 0 {
			cw = info.ContextWindow
		}
		ch.h.SetContextWindow(cw)
		return runOnHarness(ctx, ch.h, model, reasoning, p, emit)
	}

	h, err := openHarness(ctx, prov, rcfg, store, model, reasoning, permMode, p)
	if err != nil {
		return sessionID, err
	}
	defer h.Close()
	return runOnHarness(ctx, h, model, reasoning, p, emit)
}

func (e *AxleEngine) acquireBotHarness(
	ctx context.Context,
	p AxleRunParams,
	model string,
	reasoning axleruntime.ReasoningEffort,
	permMode axleperm.Mode,
	store axleruntime.SessionStore,
) (*cachedHarness, error) {
	fp := harnessFingerprint(ctx, p, permMode)

	e.mu.Lock()
	if existing, ok := e.harnesses[p.BotKey]; ok && existing.fingerprint == fp && !e.closed {
		existing.refs++
		e.mu.Unlock()
		return existing, nil
	}
	rcfg := buildAxleRouterConfig(e.cfg, e.httpClient)
	e.mu.Unlock()

	openParams := p
	var onClose func()
	if p.PrepareBotEnv != nil {
		extra, cleanup := p.PrepareBotEnv()
		onClose = cleanup
		if len(extra) > 0 {
			merged := make(map[string]string, len(p.EnvSet)+len(extra))
			for k, v := range p.EnvSet {
				merged[k] = v
			}
			for k, v := range extra {
				merged[k] = v
			}
			openParams.EnvSet = merged
		}
	}

	h, err := openHarness(ctx, e.router, rcfg, store, model, reasoning, permMode, openParams)
	if err != nil {
		if onClose != nil {
			onClose()
		}
		return nil, err
	}
	entry := &cachedHarness{h: h, fingerprint: fp, onClose: onClose, refs: 1}

	var stale *cachedHarness
	e.mu.Lock()
	if e.closed {
		entry.retired = true
		e.mu.Unlock()
		return entry, nil
	}
	if prev, ok := e.harnesses[p.BotKey]; ok {
		if prev.fingerprint == fp {
			prev.refs++
			e.mu.Unlock()
			_ = closeCachedHarness(entry)
			return prev, nil
		}
		prev.retired = true
		if prev.refs == 0 {
			stale = prev
		}
	}
	e.harnesses[p.BotKey] = entry
	e.mu.Unlock()

	if stale != nil {
		_ = closeCachedHarness(stale)
	}
	return entry, nil
}

func (e *AxleEngine) releaseHarness(ch *cachedHarness) {
	e.mu.Lock()
	ch.refs--
	closeNow := ch.retired && ch.refs == 0
	e.mu.Unlock()
	if closeNow {
		_ = closeCachedHarness(ch)
	}
}

func closeCachedHarness(ch *cachedHarness) error {
	if ch == nil {
		return nil
	}
	var err error
	if ch.h != nil {
		err = ch.h.Close()
	}
	if ch.onClose != nil {
		ch.onClose()
	}
	return err
}

func harnessFingerprint(ctx context.Context, p AxleRunParams, permMode axleperm.Mode) string {
	h := sha256.New()
	write := func(s string) {
		_, _ = h.Write([]byte(s))
		_, _ = h.Write([]byte{0})
	}
	write(p.Cwd)
	write(p.VaultRoot)
	write(string(permMode))
	write(p.SystemInstructions)
	if len(p.EnvSet) > 0 {
		keys := make([]string, 0, len(p.EnvSet))
		for k := range p.EnvSet {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			write("env:" + k + "=" + p.EnvSet[k])
		}
	}
	for _, tl := range p.ExtraTools {
		if tl != nil {
			write("tool:" + tl.Spec().Name)
		}
	}
	for _, src := range p.Skills {
		if src == nil {
			continue
		}
		list, err := src.List(ctx)
		if err != nil {
			continue
		}
		for _, sk := range list {
			write("skill:" + sk.Name + "|" + sk.Description + "|" + sk.Path)
		}
	}
	return hex.EncodeToString(h.Sum(nil))
}

func runOneShot(
	ctx context.Context,
	prov axleruntime.LLMProvider,
	model string,
	reasoning axleruntime.ReasoningEffort,
	p AxleRunParams,
	emit func(string, any),
) (string, error) {
	ag, err := axleruntime.New(
		axleruntime.WithLLMProvider(prov),
		axleruntime.WithModel(model),
		axleruntime.WithReasoning(reasoning),
		axleruntime.WithPromptComposer(axleprompt.Static(p.SystemInstructions)),
		axleruntime.WithLoopPolicies(axlepolicy.MaxSteps(1)),
	)
	if err != nil {
		return p.SessionID, err
	}
	defer ag.Close()
	res, err := ag.Run(ctx, axleruntime.RunInput{
		SessionID: p.SessionID,
		Blocks:    buildAxleBlocks(p.Prompt, p.ImagePaths, p.UploadRoot),
		Model:     model,
		Reasoning: reasoning,
		Reminder:  p.Reminder,
		NoPersist: true,
		Sink:      newAxleEventBridge(emit, p.OnLocations),
		Approver:  axleruntime.DenyApprover(),
		Meta:      p.Meta,
	})
	if res != nil && res.SessionID != "" {
		return res.SessionID, err
	}
	return p.SessionID, err
}

func openHarness(
	ctx context.Context,
	prov axleruntime.LLMProvider,
	cfg llmprovider.RouterConfig,
	store axleruntime.SessionStore,
	model string,
	reasoning axleruntime.ReasoningEffort,
	permMode axleperm.Mode,
	p AxleRunParams,
) (*axle.Harness, error) {
	// Approver stays nil/DenyApprover so Ask verdicts fail closed without interactive prompts.
	fc, _ := axleperm.Preset(permMode)
	fc.Path.DefaultRead = "deny"
	if p.VaultRoot != "" {
		deny := filepath.Join(p.VaultRoot, ".hylo")
		fc.Path.DenyRead = append(fc.Path.DenyRead, deny)
		fc.Path.DenyWrite = append(fc.Path.DenyWrite, deny)
	}
	baseEnv, allowEnv := mergeShellEnv(p.Env, p.EnvSet)
	if len(allowEnv) > 0 {
		fc.Env.Allow = append(fc.Env.Allow, allowEnv...)
	}

	return axle.Open(ctx, axle.Config{
		Model: axle.ModelConfig{
			Model:       model,
			LLMProvider: prov,
			Router:      cfg,
			Reasoning:   reasoning,
		},
		Prompt: axle.PromptConfig{
			Instructions: p.SystemInstructions,
		},
		Tools: axle.ToolsConfig{
			Static: p.ExtraTools,
		},
		Skills: axle.SkillsConfig{
			Sources: p.Skills,
		},
		Workspace: axle.WorkspaceConfig{
			Cwd: p.Cwd,
			Shell: &workspace.ShellOptions{
				BaseEnv: baseEnv,
			},
		},
		Permission: axle.PermissionConfig{
			Rules: &fc,
		},
		Session: axle.SessionConfig{
			Store: store,
		},
	})
}

func mergeShellEnv(base []string, set map[string]string) ([]string, []string) {
	if len(set) == 0 {
		return base, nil
	}
	src := base
	if src == nil {
		src = os.Environ()
	}
	allow := make([]string, 0, len(set))
	for k := range set {
		if k != "" {
			allow = append(allow, k)
		}
	}
	sort.Strings(allow)
	out := make([]string, 0, len(src)+len(allow))
	seen := make(map[string]struct{}, len(allow))
	for _, kv := range src {
		k, _, ok := strings.Cut(kv, "=")
		if !ok || k == "" {
			continue
		}
		if v, overridden := set[k]; overridden {
			if _, dup := seen[k]; !dup {
				out = append(out, k+"="+v)
				seen[k] = struct{}{}
			}
			continue
		}
		out = append(out, kv)
	}
	for _, k := range allow {
		if _, ok := seen[k]; !ok {
			out = append(out, k+"="+set[k])
		}
	}
	return out, allow
}

func runOnHarness(
	ctx context.Context,
	h *axle.Harness,
	model string,
	reasoning axleruntime.ReasoningEffort,
	p AxleRunParams,
	emit func(string, any),
) (string, error) {
	res, err := h.Run(ctx, axleruntime.RunInput{
		SessionID: p.SessionID,
		Blocks:    buildAxleBlocks(p.Prompt, p.ImagePaths, p.UploadRoot),
		Model:     model,
		Reasoning: reasoning,
		Reminder:  p.Reminder,
		NoPersist: p.NoPersist,
		Sink:      newAxleEventBridge(emit, p.OnLocations),
		Approver:  axleruntime.DenyApprover(),
		Meta:      p.Meta,
	})
	if res != nil && res.SessionID != "" {
		return res.SessionID, err
	}
	return p.SessionID, err
}

func buildAxleBlocks(prompt string, imagePaths []string, uploadRoot string) []axleruntime.ContentBlock {
	var blocks []axleruntime.ContentBlock
	if prompt != "" {
		blocks = append(blocks, axleruntime.TextBlock(prompt))
	}
	images, err := workspace.ImageFileBlocks(imagePaths, workspace.ImageFileOptions{
		Root:          uploadRoot,
		MaxFileBytes:  axleMaxImageBytes,
		MaxTotalBytes: axleMaxImageBytes,
		MaxCount:      axleMaxImages,
		SkipInvalid:   true,
	})
	if err != nil {
		return blocks
	}
	return append(blocks, images...)
}

func newAxleEventBridge(emit func(string, any), onLocations func(string, []axleruntime.Location)) axleruntime.EventSink {
	started := time.Now()
	sentFirstText := false
	inThought := false

	return axleruntime.EventSinkFunc(func(ev axleruntime.Event) {
		switch ev.Type {
		case axleruntime.EventRunStart:
			emit("agent", map[string]any{"type": "status", "label": "working"})
		case axleruntime.EventStepStart:
			inThought = false
			emit("agent", map[string]any{"type": "status", "label": "thinking"})
		case axleruntime.EventCompactStart:
			inThought = false
			emit("agent", map[string]any{"type": "status", "label": "compacting"})
		case axleruntime.EventCompactEnd:
			evData := map[string]any{"type": "compact"}
			if ev.Compact != nil {
				evData["beforeTokens"] = ev.Compact.BeforeTokens
				evData["afterTokens"] = ev.Compact.AfterTokens
			}
			emit("agent", evData)
		case axleruntime.EventStatus:
			if s := strings.TrimSpace(ev.Status); s != "" {
				emit("agent", map[string]any{"type": "status", "label": s})
			}
		case axleruntime.EventThoughtDelta:
			if ev.Delta == "" {
				return
			}
			if !inThought {
				inThought = true
				emit("agent", map[string]any{"type": "thinking_start"})
			}
			emit("agent", map[string]any{"type": "thinking_delta", "delta": ev.Delta})
		case axleruntime.EventTextDelta:
			if ev.Delta == "" {
				return
			}
			inThought = false
			if !sentFirstText {
				sentFirstText = true
				ttftMs := ev.TTFTMs
				if ttftMs <= 0 {
					ttftMs = time.Since(started).Milliseconds()
				}
				emit("agent", map[string]any{
					"type":   "status",
					"label":  "streaming",
					"ttftMs": ttftMs,
				})
			}
			emit("agent", map[string]any{"type": "text_delta", "delta": ev.Delta})
		case axleruntime.EventToolStart:
			inThought = false
			if ev.ToolCall == nil {
				return
			}
			var input any
			if len(ev.ToolCall.Input) > 0 {
				var m map[string]any
				if err := json.Unmarshal(ev.ToolCall.Input, &m); err == nil {
					input = m
				} else {
					input = string(ev.ToolCall.Input)
				}
			}
			emit("agent", map[string]any{
				"type":  "tool_use",
				"id":    ev.ToolCall.ID,
				"name":  ev.ToolCall.Name,
				"input": input,
			})
		case axleruntime.EventToolEnd:
			if ev.ToolResult == nil {
				return
			}
			emit("agent", map[string]any{
				"type":      "tool_result",
				"toolUseId": ev.ToolResult.ToolCallID,
				"content":   ev.ToolResult.TextContent(),
				"isError":   ev.ToolResult.IsError,
			})
			if !ev.ToolResult.IsError && len(ev.ToolResult.Locations) > 0 && onLocations != nil {
				onLocations(ev.ToolResult.Name, ev.ToolResult.Locations)
			}
		case axleruntime.EventUsage:
			if ev.Usage == nil {
				return
			}
			emit("agent", map[string]any{
				"type":       "usage",
				"usage":      ev.Usage,
				"durationMs": ev.DurationMs,
			})
		case axleruntime.EventError:
			if ev.Error != "" {
				errEv := map[string]any{"type": "error", "message": ev.Error}
				if ev.ErrorKind != "" {
					errEv["errorKind"] = string(ev.ErrorKind)
				}
				if ev.Retryable {
					errEv["retryable"] = true
				}
				emit("agent", errEv)
			}
		}
	})
}
