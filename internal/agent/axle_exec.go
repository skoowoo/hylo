package agent

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/hardhacker/hylo/internal/build"
	"github.com/hardhacker/hylo/internal/config"
	axleagent "github.com/skoowoo/axle/agent"
	axleperm "github.com/skoowoo/axle/permission"
	"github.com/skoowoo/axle/provider"
	"github.com/skoowoo/axle/runtime"
	"github.com/skoowoo/axle/sandbox"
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

// buildAxleRouterConfig turns Hylo's [axle] config overlaid with standard provider
// env vars into a provider.RouterConfig without reading ~/.config/axle.
func buildAxleRouterConfig(a config.AxleConfig, client *http.Client) provider.RouterConfig {
	return provider.RouterConfig{
		DefaultModel: a.DefaultModel,
		HTTPClient:   client,
		DeepSeek:     provider.EndpointConfig{APIKey: a.DeepSeek.APIKey, BaseURL: a.DeepSeek.BaseURL},
		Anthropic:    provider.EndpointConfig{APIKey: a.Anthropic.APIKey, BaseURL: a.Anthropic.BaseURL},
		OpenAI:       provider.EndpointConfig{APIKey: a.OpenAI.APIKey, BaseURL: a.OpenAI.BaseURL},
		Google:       provider.EndpointConfig{APIKey: a.Google.APIKey, BaseURL: a.Google.BaseURL},
		Compat:       provider.EndpointConfig{APIKey: a.Compat.APIKey, BaseURL: a.Compat.BaseURL, Model: a.Compat.Model},
	}.WithEnv()
}

// AxleRunParams configures one in-process Axle SDK execution.
type AxleRunParams struct {
	AxleConfig         config.AxleConfig
	Cwd                string
	VaultRoot          string
	ExtraAllowedDirs   []string
	Model              string
	Reasoning          string
	Prompt             string
	SystemInstructions string
	Instructions       string
	ImagePaths         []string
	UploadRoot         string
	SessionID          string
	NoPersist          bool
	Env                []string
	HTTPClient         *http.Client
	// Provider overrides the config-built router (primarily for tests).
	Provider axleagent.Provider
	// ExtraTools are native in-process tools (e.g. Hylo's vault tools) added alongside Axle's builtins.
	ExtraTools []axleagent.Tool
	// SkillSource supplies the skills enabled for this run.
	SkillSource    axleagent.SkillSource
	PermissionMode axleperm.Mode
	Emit           func(event string, data any)
}

// ProbeModels inspects configured Axle providers and queries available models.
// client, when non-nil, is the same outbound HTTP client used for runs.
func ProbeModels(ctx context.Context, hyloCfg config.AxleConfig, client *http.Client) ModelsState {
	cfg := buildAxleRouterConfig(hyloCfg, client)
	providers := []ProviderStatus{
		{ID: "deepseek", Label: "DeepSeek", Configured: cfg.DeepSeek.APIKey != ""},
		{ID: "anthropic", Label: "Anthropic", Configured: cfg.Anthropic.APIKey != ""},
		{ID: "openai", Label: "OpenAI", Configured: cfg.OpenAI.APIKey != ""},
		{ID: "google", Label: "Google Gemini", Configured: cfg.Google.APIKey != ""},
		{ID: "compat", Label: "OpenAI-Compatible", Configured: cfg.Compat.BaseURL != ""},
	}
	state := ModelsState{
		Available:    cfg.HasProvider(),
		DefaultModel: cfg.DefaultModel,
		Version:      build.Get().Version,
		Providers:    providers,
		Models:       []ModelOption{DefaultModelOption},
	}
	if !cfg.HasProvider() {
		return state
	}
	router := provider.BuildRouter(cfg)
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

// ExecAxle runs the embedded Axle agent SDK in-process until completion or ctx cancellation.
func ExecAxle(ctx context.Context, p AxleRunParams) (string, error) {
	sessionID := p.SessionID
	cfg := buildAxleRouterConfig(p.AxleConfig, p.HTTPClient)
	if p.Provider == nil && !cfg.HasProvider() {
		return sessionID, errors.New("axle: no model provider configured (configure a provider API key in Settings → Models, or set DEEPSEEK_API_KEY / ANTHROPIC_API_KEY / OPENAI_API_KEY / GEMINI_API_KEY)")
	}

	model := p.Model
	if model == "" || model == "default" {
		model = cfg.DefaultModel
	}

	reasoning := strings.TrimSpace(p.Reasoning)
	if reasoning == "" || reasoning == "default" {
		reasoning = DefaultReasoning
	}

	sessionDir := ""
	if !p.NoPersist && p.VaultRoot != "" {
		sessionDir = filepath.Join(p.VaultRoot, ".hylo", "axle", "sessions")
	}

	permMode := p.PermissionMode
	if permMode == "" {
		permMode = axleperm.ModeBypass
	}

	emit := p.Emit
	if emit == nil {
		emit = func(string, any) {}
	}
	emit("agent", map[string]any{"type": "status", "label": "initializing", "model": model})

	var wrapFS func(sandbox.FS) sandbox.FS
	if p.VaultRoot != "" {
		deny := filepath.Join(p.VaultRoot, ".hylo")
		wrapFS = func(fs sandbox.FS) sandbox.FS {
			return sandbox.DenyDirs(fs, deny)
		}
	}

	rt, err := runtime.Open(ctx, runtime.Config{
		Provider:         p.Provider,
		RouterConfig:     cfg,
		Model:            model,
		Reasoning:        axleagent.ReasoningEffort(reasoning),
		Cwd:              p.Cwd,
		ExtraAllowedDirs: p.ExtraAllowedDirs,
		WrapFS:           wrapFS,
		Env:              p.Env,
		SkillSource:      p.SkillSource,
		ExtraTools:       p.ExtraTools,
		SessionDir:       sessionDir,
		Permission:       permMode,
		Instructions:     p.SystemInstructions,
		Sink:             newAxleEventBridge(emit),
	})
	if err != nil {
		return sessionID, err
	}
	defer rt.Close()

	blocks := buildAxleBlocks(p.Prompt, p.ImagePaths, p.UploadRoot)
	res, err := rt.Agent.Run(ctx, axleagent.RunInput{
		SessionID:    p.SessionID,
		Blocks:       blocks,
		Model:        model,
		Reasoning:    axleagent.ReasoningEffort(reasoning),
		Instructions: p.Instructions,
		NoPersist:    p.NoPersist,
	})
	if res != nil && res.SessionID != "" {
		sessionID = res.SessionID
		emit("agent", sessionAgentEvent(res.SessionID))
	}
	return sessionID, err
}

func buildAxleBlocks(prompt string, imagePaths []string, uploadRoot string) []axleagent.ContentBlock {
	var blocks []axleagent.ContentBlock
	if prompt != "" {
		blocks = append(blocks, axleagent.TextBlock(prompt))
	}
	images, err := axleagent.ImageFileBlocks(imagePaths, axleagent.ImageFileOptions{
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

func newAxleEventBridge(emit func(string, any)) axleagent.EventSink {
	started := time.Now()
	sentFirstText := false
	inThought := false

	return axleagent.EventSinkFunc(func(ev axleagent.Event) {
		switch ev.Type {
		case axleagent.EventRunStart:
			emit("agent", map[string]any{"type": "status", "label": "working"})
		case axleagent.EventStepStart:
			inThought = false
			emit("agent", map[string]any{"type": "status", "label": "thinking"})
		case axleagent.EventThoughtDelta:
			if ev.Delta == "" {
				return
			}
			if !inThought {
				inThought = true
				emit("agent", map[string]any{"type": "thinking_start"})
			}
			emit("agent", map[string]any{"type": "thinking_delta", "delta": ev.Delta})
		case axleagent.EventTextDelta:
			if ev.Delta == "" {
				return
			}
			inThought = false
			if !sentFirstText {
				sentFirstText = true
				emit("agent", map[string]any{
					"type":   "status",
					"label":  "streaming",
					"ttftMs": time.Since(started).Milliseconds(),
				})
			}
			emit("agent", map[string]any{"type": "text_delta", "delta": ev.Delta})
		case axleagent.EventToolStart:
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
		case axleagent.EventToolEnd:
			if ev.ToolResult == nil {
				return
			}
			emit("agent", map[string]any{
				"type":      "tool_result",
				"toolUseId": ev.ToolResult.ToolCallID,
				"content":   ev.ToolResult.Content,
				"isError":   ev.ToolResult.IsError,
			})
		case axleagent.EventUsage:
			if ev.Usage == nil {
				return
			}
			emit("agent", map[string]any{
				"type":       "usage",
				"usage":      ev.Usage,
				"durationMs": ev.DurationMs,
			})
		case axleagent.EventError:
			if ev.Error != "" {
				emit("agent", map[string]any{"type": "error", "message": ev.Error})
			}
		}
	})
}
