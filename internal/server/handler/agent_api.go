package handler

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/hardhacker/hylo/internal/agent"
	"github.com/hardhacker/hylo/internal/apps"
	"github.com/hardhacker/hylo/internal/client"
	"github.com/hardhacker/hylo/internal/config"
	"github.com/hardhacker/hylo/internal/editorbus"
	"github.com/hardhacker/hylo/internal/mate"
	hylomcp "github.com/hardhacker/hylo/internal/mcp"
	"github.com/hardhacker/hylo/internal/prompt"
	"github.com/hardhacker/hylo/internal/skills"
	"github.com/hardhacker/hylo/internal/storage"
	"github.com/hardhacker/hylo/internal/util"
	axleagent "github.com/skoowoo/axle/agent"
	axleskills "github.com/skoowoo/axle/skills"
)

// AgentAPI serves /api/models, /api/chat, /api/runs, and /api/setup/*.
type AgentAPI struct {
	logger          *slog.Logger
	cfg             *config.Config
	vault           *storage.Vault
	hub             *agent.Hub
	store           *mate.Store // nil when store is unavailable; handles both mate config and chat history
	modelCache      *agent.ModelCache
	active          sync.Map        // runID -> context.CancelFunc
	canceled        sync.Map        // runID -> true; set by RunCancelPOST so executeChat reports "canceled"
	pathRuns        sync.Map        // vault path -> runID; set by Wake for wakes about a note
	runner          *mate.Runner    // optional; set via SetMateRunner once the mate runner exists, for TriggerRunPOST
	onWake          func(WakeEnd)   // optional; told when a wake's turn is over
	editorBus       *editorbus.Bus  // optional; cancelled alongside a run so the editor stops typing
	setupMu         sync.Mutex      // one first-bot setup at a time, so two can't both find no bots
	lanes           sync.Map        // mateID -> *chatLane; one chat run at a time, the user's first
	queued          sync.Map        // runID -> context.CancelFunc; a run still waiting for its bot's chat
	runBots         sync.Map        // runID -> mateID while a bot's run is going; its tool calls name the run
	rounds          atomic.Bool     // the main bot's own rounds run, so its agenda wakes it
	apps            RunApps         // optional; the apps the user connected, each on for some bots
	skills          *skills.Manager // optional; resolves enabled skills in-process without vault symlinks
	inProcessClient *client.Client  // optional; backs native Hylo tools for embedded Axle
	proxy           config.Proxy    // optional; outbound proxy for embedded Axle
	life            context.Context // detached runs end with it; nil leaves them to their own lifetime
	runs            sync.WaitGroup
}

// NewAgentAPI constructs the chat/models/runs HTTP surface.
func NewAgentAPI(logger *slog.Logger, cfg *config.Config, vault *storage.Vault, hub *agent.Hub, store *mate.Store, cache *agent.ModelCache) *AgentAPI {
	return &AgentAPI{
		logger:     logger,
		cfg:        cfg,
		vault:      vault,
		hub:        hub,
		store:      store,
		modelCache: cache,
	}
}

// SetMateRunner wires in the mate runner so a trigger can be fired by hand.
func (a *AgentAPI) SetMateRunner(r *mate.Runner) {
	a.runner = r
}

// WakeEnd is a wake whose turn is over. A silent one has already left the chat.
type WakeEnd struct {
	MateID         string `json:"mateId"`
	Event          string `json:"event"`
	Bot            string `json:"bot"`
	ConversationID string `json:"conversationId"`
	WakeID         string `json:"wakeId"`
	ReplyID        string `json:"replyId"`
	Status         string `json:"status"`
	Silent         bool   `json:"silent"`
	// Retry: the user ran it again from the chat, watching, so it isn't news to them.
	Retry bool   `json:"retry,omitempty"`
	Text  string `json:"text,omitempty"`
	// Ref is the wake's mate.Wake.Ref.
	Ref string `json:"-"`
}

// RunApps is what a bot's runs take from the apps it has on (internal/apps).
type RunApps interface {
	Env(apps.Bot) map[string]string
	Connected(apps.Bot) []apps.Brief
	SkillsForDir(dir string) ([]skills.SkillRef, string)
}

// SetApps hands bots' runs the apps the user connected.
func (a *AgentAPI) SetApps(x RunApps) { a.apps = x }

// SetSkills wires the skills manager so runs resolve enabled skills in-process.
func (a *AgentAPI) SetSkills(s *skills.Manager) { a.skills = s }

// SetRounds says the main bot's own rounds are running (internal/pulse).
func (a *AgentAPI) SetRounds(on bool) { a.rounds.Store(on) }

// SetWakeEnd registers fn to hear of every wake whose turn is over.
func (a *AgentAPI) SetWakeEnd(fn func(WakeEnd)) { a.onWake = fn }

// SetEditorBus lets a run cancel stop the editor from typing what the bot already sent.
func (a *AgentAPI) SetEditorBus(b *editorbus.Bus) { a.editorBus = b }

// SetInProcessClient enables native Hylo tools for embedded Axle.
func (a *AgentAPI) SetInProcessClient(c *client.Client) { a.inProcessClient = c }

// SetProxy sets the outbound HTTP proxy for embedded Axle runs and model probes.
func (a *AgentAPI) SetProxy(p config.Proxy) {
	a.proxy = p
	if a.modelCache != nil {
		a.modelCache.SetHTTPClient(a.axleHTTPClient())
	}
}

func (a *AgentAPI) axleHTTPClient() *http.Client {
	if a.proxy.Addr() == "" {
		return nil
	}
	tr := a.proxy.Transport()
	tr.ResponseHeaderTimeout = 60 * time.Second
	return &http.Client{Transport: tr}
}

// RefreshModels re-probes configured providers and models and updates the cache.
func (a *AgentAPI) RefreshModels(ctx context.Context) {
	if a.modelCache != nil {
		a.modelCache.Refresh(ctx)
	}
}

// SetLifetime ends detached runs when ctx ends.
func (a *AgentAPI) SetLifetime(ctx context.Context) { a.life = ctx }

// Wait returns once every detached run has finished.
func (a *AgentAPI) Wait() { a.runs.Wait() }

// detach runs fn past its request or caller, until fn returns or the server stops.
func (a *AgentAPI) detach(ctx context.Context, fn func(context.Context)) {
	ctx, cancel := context.WithCancel(context.WithoutCancel(ctx))
	stop := func() bool { return false }
	if a.life != nil {
		stop = context.AfterFunc(a.life, cancel)
	}
	a.runs.Add(1)
	go func() {
		defer a.runs.Done()
		defer stop()
		defer cancel()
		fn(ctx)
	}()
}

func (a *AgentAPI) uploadRoot() string {
	return filepath.Join(a.vault.Root(), storage.UploadDir)
}

type chatBody struct {
	MateID             string            `json:"mateId"` // when set, server resolves model/cwd/systemPrompt from mate
	Message            string            `json:"message"`
	SystemPrompt       string            `json:"systemPrompt"` // the bot layer of the system prompt; see prompt.Run.Bot
	Model              string            `json:"model"`
	ImagePaths         []string          `json:"imagePaths"`
	Attachments        []mate.Attachment `json:"attachments"`
	ConversationID     string            `json:"conversationId"`
	NewChat            bool              `json:"newChat"`            // the client allocated ConversationID; the turn starts that chat unless it exists
	UserMessageID      string            `json:"userMessageId"`      // pre-allocated by client (optional)
	AssistantMessageID string            `json:"assistantMessageId"` // pre-allocated by client (optional)
	TriggerEvent       string            `json:"triggerEvent"`       // set on a wake: the event that woke the bot; the message is its task
	TriggerID          string            `json:"triggerId"`          // set on a wake: the trigger that woke the bot
	RetryOf            string            `json:"retryOf"`            // failed/stopped assistant message this run replaces
	Intro              bool              `json:"intro"`              // first chat after onboarding; see prompt.Intro
	IntroLang          string            `json:"introLang"`          // language the onboarding hello picked
	oneShot            bool              // self-contained internal ask; see prompt.OneShot
	app                string            // wechat, discord or telegram; the stored message stays the raw text
	held               bool              // the caller already holds the bot's chat (inChat)
	pulse              bool              // one of the bot's own rounds: a session of its own, off the chat (Pulse)
	ticket             *ticket           // a wake's place in its bot's chat, taken by Wake; nil joins as the user
	ref                string            // a wake's mate.Wake.Ref, told back in its WakeEnd
}

// ModelsGET handles GET /api/models.
// Accepts ?force=true to bypass the cache and re-probe synchronously.
func (a *AgentAPI) ModelsGET(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	force := r.URL.Query().Get("force") == "true"
	st := a.modelCache.Get(r.Context(), force)
	respondJSON(w, http.StatusOK, map[string]any{
		"available":    st.Available,
		"defaultModel": st.DefaultModel,
		"version":      st.Version,
		"providers":    st.Providers,
		"models":       st.Models,
	})
}

// ChatPOST handles POST /api/chat (SSE response).
func (a *AgentAPI) ChatPOST(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var body chatBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}
	meta := map[string]string{"conversationId": body.ConversationID}
	run := a.hub.CreateRun(meta)
	a.logger.Info("chat",
		slog.String("runId", run.ID),
		slog.String("mateId", body.MateID),
		slog.String("streaming", "sse"))
	a.detach(r.Context(), func(ctx context.Context) { a.executeChat(ctx, run, body) })
	a.hub.StreamSSE(w, r, run)
}

// RunsPOST handles POST /api/runs — returns 202 and runId, starts chat in background.
func (a *AgentAPI) RunsPOST(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var body chatBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}
	meta := map[string]string{"conversationId": body.ConversationID}
	run := a.hub.CreateRun(meta)
	a.logger.Info("run queued",
		slog.String("runId", run.ID),
		slog.String("mateId", body.MateID))
	a.detach(r.Context(), func(ctx context.Context) { a.executeChat(ctx, run, body) })
	respondJSON(w, http.StatusAccepted, map[string]any{"runId": run.ID})
}

// RunEventsGET handles GET /api/runs/:id/events (SSE).
func (a *AgentAPI) RunEventsGET(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	id := r.PathValue("id")
	if id == "" {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	run := a.hub.Get(id)
	if run == nil {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	a.hub.StreamSSE(w, r, run)
}

// RunGET handles GET /api/runs/:id (JSON status).
func (a *AgentAPI) RunGET(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	id := r.PathValue("id")
	if id == "" {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	run := a.hub.Get(id)
	if run == nil {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	respondJSON(w, http.StatusOK, run.StatusJSON())
}

// RunsActiveGET handles GET /api/runs/active — returns the count of currently running runs.
func (a *AgentAPI) RunsActiveGET(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	respondJSON(w, http.StatusOK, map[string]any{"count": a.hub.ActiveCount()})
}

// RunCancelPOST handles POST /api/runs/:id/cancel.
func (a *AgentAPI) RunCancelPOST(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	id := r.PathValue("id")
	if id == "" {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	if a.hub.Get(id) == nil {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	a.canceled.Store(id, true)
	if stop, ok := a.queued.Load(id); ok {
		stop.(context.CancelFunc)()
	}
	if v, ok := a.active.Load(id); ok {
		if cancel, ok := v.(context.CancelFunc); ok {
			cancel()
		}
	}
	if a.editorBus != nil {
		a.editorBus.CancelRun(id)
	}
	a.logger.Info("run cancel", slog.String("runId", id))
	respondJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// RunByRefGET handles GET /api/runs/by-ref?path=VAULT_PATH.
func (a *AgentAPI) RunByRefGET(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	path := r.URL.Query().Get("path")
	if path == "" {
		http.Error(w, "path required", http.StatusBadRequest)
		return
	}
	v, ok := a.pathRuns.Load(path)
	if !ok {
		respondJSON(w, http.StatusOK, map[string]any{"status": "idle"})
		return
	}
	runID, _ := v.(string)
	run := a.hub.Get(runID)
	if run == nil {
		respondJSON(w, http.StatusOK, map[string]any{"status": "idle"})
		return
	}
	respondJSON(w, http.StatusOK, run.StatusJSON())
}

func (a *AgentAPI) dropRetried(convID, retryOf, prompt string) {
	if a.store == nil || convID == "" || retryOf == "" {
		return
	}
	if err := a.store.DeleteRetried(convID, retryOf, prompt); err != nil {
		a.logger.Warn("chat: drop retried message", slog.String("err", err.Error()))
	}
}

// queueChat waits until the bot's chat is t's, joining as the user when t is
// nil. A cancel, or the caller going away, ends the wait before the run writes anything.
func (a *AgentAPI) queueChat(ctx context.Context, runID, mateID string, t *ticket) (release func(), ok bool) {
	l := a.lane(mateID)
	if t == nil {
		t, _ = l.join(false, "")
	}
	ctx, stop := context.WithCancel(ctx)
	defer stop()
	a.queued.Store(runID, stop)
	defer a.queued.Delete(runID)
	if _, c := a.canceled.Load(runID); c {
		l.abandon(t)
		return nil, false
	}
	if !l.wait(ctx, t) {
		return nil, false
	}
	if _, c := a.canceled.Load(runID); c {
		l.leave(t)
		return nil, false
	}
	return func() { l.leave(t) }, true
}

func (a *AgentAPI) lane(mateID string) *chatLane {
	v, _ := a.lanes.LoadOrStore(mateID, &chatLane{})
	return v.(*chatLane)
}

// Deliver runs one user turn in the bot's current chat — the same conversation
// the desktop composer writes to — and returns the reply and run status.
func (a *AgentAPI) Deliver(ctx context.Context, mateID, app, text string, images []string) (string, string) {
	if a.store == nil || a.hub == nil {
		return "", "failed"
	}
	run := a.hub.CreateRun(nil)
	result := a.inChat(ctx, run, chatBody{MateID: mateID, Message: text, app: app, ImagePaths: images})
	status, _ := run.StatusJSON()["status"].(string)
	return result.LastMessage, status
}

// Wake runs w as a turn in m's current chat, once the user's turns are done
// and they have been quiet a while (chatLane).
func (a *AgentAPI) Wake(m *mate.Mate, w mate.Wake) error {
	if a.store == nil || a.hub == nil {
		return errors.New("wake: chat unavailable")
	}
	t, err := a.lane(m.ID).join(true, w.Key)
	if t == nil {
		reason := "one already waiting"
		if err != nil {
			reason = err.Error()
		}
		a.logger.Info("wake: dropped, "+reason, slog.String("mate", m.Name), slog.String("trigger", w.TriggerID), slog.String("path", w.Path))
		if err != nil && w.Path != "" {
			run := a.hub.CreateRun(nil)
			a.hub.Finish(run, "busy", map[string]any{})
			a.pathRuns.Store(w.Path, run.ID)
		}
		return err
	}
	run := a.hub.CreateRun(nil)
	if w.Path != "" {
		a.pathRuns.Store(w.Path, run.ID)
	}
	body := chatBody{MateID: m.ID, Message: w.Prompt, TriggerEvent: string(w.Event), TriggerID: w.TriggerID, ticket: t, ref: w.Ref}
	a.detach(context.Background(), func(ctx context.Context) { a.inChat(ctx, run, body) })
	return nil
}

// Pulse runs one of m's own rounds in a session of its own, off the chat: no
// message is saved and the user's turns don't wait for it. model overrides
// the bot's when set.
func (a *AgentAPI) Pulse(ctx context.Context, m *mate.Mate, request, model string) mate.RunResult {
	if a.hub == nil {
		return mate.RunResult{}
	}
	run := a.hub.CreateRun(nil)
	res := a.executeChat(ctx, run, chatBody{MateID: m.ID, Message: request, Model: model, pulse: true})
	res.RunID = run.ID
	return res
}

// ChatIdle reports whether nothing holds or waits for the bot's chat and the
// user has been quiet there a while, the same quiet a wake waits for.
func (a *AgentAPI) ChatIdle(mateID string) bool {
	return a.lane(mateID).idle()
}

// inChat runs body in its bot's current chat once the chat is free.
func (a *AgentAPI) inChat(ctx context.Context, run *agent.Run, body chatBody) mate.RunResult {
	abort := func(status string) mate.RunResult {
		a.hub.Finish(run, status, map[string]any{})
		if body.TriggerEvent != "" {
			a.endWake(WakeEnd{MateID: body.MateID, Event: body.TriggerEvent, Ref: body.ref}, run, "")
		}
		return mate.RunResult{}
	}
	release, ok := a.queueChat(ctx, run.ID, body.MateID, body.ticket)
	if !ok {
		a.canceled.Delete(run.ID)
		return abort("canceled")
	}
	defer release()
	if _, err := a.store.TurnBot(body.MateID, body.TriggerID); err != nil {
		a.logger.Info("chat: turn dropped", slog.String("mate", body.MateID), slog.String("trigger", body.TriggerID), slog.String("err", err.Error()))
		return abort("failed")
	}
	convID, err := a.store.CurrentConversationID(body.MateID)
	if err != nil {
		a.logger.Warn("chat: conversation", slog.String("err", err.Error()))
		return abort("failed")
	}
	body.ConversationID = convID
	body.held = true
	return a.executeChat(ctx, run, body)
}

func channelRequest(app, text string) string {
	var name string
	switch app {
	case mate.ChannelWechat:
		name = "WeChat"
	case mate.ChannelDiscord:
		name = "Discord"
	case mate.ChannelTelegram:
		name = "Telegram"
	default:
		return text
	}
	return "Sent from " + name + ", usually on a phone. Reply in plain text, a few sentences, no markdown.\n\n" + text
}

func (a *AgentAPI) executeChat(ctx context.Context, run *agent.Run, body chatBody) (res mate.RunResult) {
	// Desktop chat, connected apps and wakes share this bot's chat session, so
	// only one of them runs at a time.
	if body.MateID != "" && !body.held && !body.pulse {
		release, ok := a.queueChat(ctx, run.ID, body.MateID, nil)
		if !ok {
			a.canceled.Delete(run.ID)
			a.hub.Finish(run, "canceled", map[string]any{})
			return mate.RunResult{}
		}
		defer release()
		if body.ConversationID != "" && a.store != nil {
			err := a.store.SetActiveConversation(body.MateID, body.ConversationID)
			if err != nil && body.NewChat {
				_, err = a.store.StartConversation(body.MateID, body.ConversationID)
			}
			if err != nil {
				a.logger.Warn("chat: current chat", slog.String("err", err.Error()))
				a.hub.Finish(run, "failed", map[string]any{})
				return mate.RunResult{}
			}
		}
	}

	dir := "/"
	main := false
	bot := ""
	if body.MateID != "" && a.store != nil {
		if m, err := a.store.GetMate(body.MateID); err == nil && m != nil {
			if !body.pulse || body.Model == "" {
				body.Model = m.Model
			}
			dir = m.Cwd
			main = m.Main
			bot = m.Name
			if body.SystemPrompt == "" {
				body.SystemPrompt = m.SystemPrompt
			}
		}
	}

	var hyloTools []axleagent.Tool
	if a.inProcessClient != nil {
		var toolOpts []hylomcp.Option
		if a.editorBus != nil {
			toolOpts = append(toolOpts, hylomcp.WithEditorBus(a.editorBus))
		}
		if run.ID != "" {
			toolOpts = append(toolOpts, hylomcp.WithRunID(run.ID))
		}
		hyloTools = hylomcp.NewAxleTools(a.inProcessClient, toolOpts...)
	}

	pr := prompt.Run{
		Bot:    body.SystemPrompt,
		Main:   main,
		MCP:    len(hyloTools) > 0,
		Agenda: a.rounds.Load(),
	}
	appBot := apps.Bot{ID: body.MateID, Main: main, Dir: dir}
	if body.MateID != "" && a.apps != nil {
		for _, b := range a.apps.Connected(appBot) {
			pr.Apps = append(pr.Apps, prompt.App{ID: b.ID, Name: b.Name, About: b.About, Guidance: b.Guidance, Skill: b.Skill})
		}
	}
	switch {
	case body.oneShot:
		pr.Kind = prompt.OneShot
	case body.pulse:
		pr.Kind = prompt.Round
	case body.TriggerEvent != "":
		pr.Kind = prompt.Wake
	}
	if body.Intro {
		pr.Intro = &prompt.Intro{Greeting: a.openingWords(body.ConversationID), Overview: vaultOverview(a.vault), Lang: body.IntroLang}
	}

	// Images are checked before a retry drops the failed turn, so a bad image never loses it.
	atts, paths, imgErr := a.prepareChatImages(body.Attachments, body.ImagePaths)
	if imgErr != nil {
		a.hub.Emit(run, "error", map[string]any{"code": "BAD_REQUEST", "message": imgErr.Error()})
		a.hub.Finish(run, "failed", map[string]any{})
		return mate.RunResult{Success: false}
	}
	body.Attachments = atts
	body.ImagePaths = paths

	a.dropRetried(body.ConversationID, body.RetryOf, body.Message)

	wake := body.TriggerEvent != ""
	role := "user"
	if wake {
		role = "wake"
	}
	var promptMsgID, assistantMsgID string
	if a.store != nil && body.ConversationID != "" && (body.Message != "" || len(body.ImagePaths) > 0) {
		if pm, err := a.store.InsertMessage(mate.Message{
			ID:             body.UserMessageID,
			ConversationID: body.ConversationID,
			Role:           role,
			Content:        body.Message,
			Attachments:    body.Attachments,
			MateID:         body.MateID,
			ModelID:        body.Model,
			TriggerEvent:   body.TriggerEvent,
			TriggerID:      body.TriggerID,
			App:            body.app,
		}); err != nil {
			a.logger.Warn("chat: insert "+role+" message", slog.String("err", err.Error()))
		} else {
			promptMsgID = pm.ID
		}
		if am, err := a.store.InsertMessage(mate.Message{
			ID:             body.AssistantMessageID,
			ConversationID: body.ConversationID,
			Role:           "assistant",
			MateID:         body.MateID,
			ModelID:        body.Model,
			RunID:          run.ID,
			Status:         "running",
			TriggerEvent:   body.TriggerEvent,
			TriggerID:      body.TriggerID,
			App:            body.app,
		}); err != nil {
			a.logger.Warn("chat: insert assistant placeholder", slog.String("err", err.Error()))
		} else {
			assistantMsgID = am.ID
		}
	}
	if wake {
		defer func() {
			a.endWake(WakeEnd{MateID: body.MateID, Event: body.TriggerEvent, Bot: bot, ConversationID: body.ConversationID, WakeID: promptMsgID, ReplyID: assistantMsgID, Retry: body.RetryOf != "", Ref: body.ref}, run, res.LastMessage)
		}()
	}
	if (wake && body.RetryOf == "" || body.pulse) && a.editorBus != nil {
		defer a.editorBus.Unwatched(run.ID)()
	}
	if body.MateID != "" {
		a.runBots.Store(run.ID, body.MateID)
		defer a.runBots.Delete(run.ID)
	}

	dir, cwd, err := a.workdir(dir)
	if err != nil {
		a.logger.Warn("run aborted", slog.String("runId", run.ID), slog.String("reason", "bad_cwd"), slog.String("err", err.Error()))
		a.hub.Emit(run, "error", map[string]any{"code": "BAD_REQUEST", "message": err.Error()})
		a.hub.Finish(run, "failed", map[string]any{})
		if assistantMsgID != "" && a.store != nil {
			_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "failed")
		}
		return mate.RunResult{Success: false, Error: err.Error()}
	}

	sessionID, firstSession := a.resolveSession(body.ConversationID, cwd)
	processStarted := false
	if firstSession && a.store != nil && body.ConversationID != "" {
		defer func() {
			if !processStarted {
				if err := a.store.ClearConversationSession(body.ConversationID); err != nil {
					a.logger.Warn("chat: clear unstarted session", slog.String("err", err.Error()))
				}
			}
		}()
	}

	up := a.uploadRoot()
	safeImages := filterImagePaths(body.ImagePaths, up)
	if body.Message == "" && len(safeImages) == 0 {
		a.logger.Warn("run aborted", slog.String("runId", run.ID), slog.String("reason", "message_required"))
		a.hub.Emit(run, "error", map[string]any{"code": "BAD_REQUEST", "message": "message required"})
		a.hub.Finish(run, "failed", map[string]any{})
		if assistantMsgID != "" && a.store != nil {
			_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "failed")
		}
		return mate.RunResult{Success: false, Error: "message required"}
	}

	request := channelRequest(body.app, body.Message)
	if wake && a.store != nil && body.TriggerEvent != string(mate.MateEventPulse) {
		request = prompt.WakeRequest(a.store.WakeReason(body.TriggerID, mate.MateEventType(body.TriggerEvent)), request)
	}
	systemInstructions := prompt.SystemInstructions(prompt.System(pr))
	turnContext := prompt.TurnContext(cwd, dir)
	safeModel := agent.SanitizeModel(body.Model)

	env := append([]string(nil), agent.ShellEnv()...)
	env = mergeEnvKey(env, "PWD", cwd)
	env = mergeEnvKey(env, agent.RunEnv, run.ID)
	if body.MateID != "" && a.apps != nil {
		for k, v := range a.apps.Env(appBot) {
			env = mergeEnvKey(env, k, v)
		}
	}

	run.Start()
	a.hub.Emit(run, "start", map[string]any{
		"runId": run.ID, "cwd": cwd,
		"model": safeModel, "reasoning": agent.DefaultReasoning,
	})
	logFields := []any{
		slog.String("runId", run.ID),
		slog.String("cwd", cwd),
	}
	if safeModel != "" {
		logFields = append(logFields, slog.String("model", safeModel))
	}
	a.logger.Info("axle run", logFields...)

	var turn agent.TurnLog
	noteTracker := agent.NewNoteAccessTracker(cwd, a.vault.Root(), hyloNotes{a.vault})
	emit := func(ev string, data any) {
		if ev == "agent" {
			if m, ok := data.(map[string]any); ok {
				turn.Feed(m)
			}
		}
		a.hub.Emit(run, ev, data)
		if ev == "agent" {
			if m, ok := data.(map[string]any); ok && m["type"] == "tool_use" {
				for _, na := range noteTracker.Feed(m) {
					a.hub.Emit(run, "agent", map[string]any{
						"type": "note_access", "path": na.Path, "action": na.Action, "tool": na.Tool,
					})
				}
			}
		}
	}

	runCtx, cancelRun := context.WithCancel(ctx)
	defer cancelRun()
	processStarted = true
	a.active.Store(run.ID, cancelRun)
	defer a.active.Delete(run.ID)
	if _, canceled := a.canceled.Load(run.ID); canceled {
		cancelRun()
	}

	httpClient := a.axleHTTPClient()

	var axleCfg config.AxleConfig
	if a.cfg != nil {
		axleCfg = a.cfg.AxleSnapshot()
	}

	skillSrc := a.buildSkillSource(dir)

	resolvedSID, err := agent.ExecAxle(runCtx, agent.AxleRunParams{
		AxleConfig:         axleCfg,
		Cwd:                cwd,
		VaultRoot:          a.vault.Root(),
		Model:              safeModel,
		Reasoning:          agent.DefaultReasoning,
		Prompt:             request,
		SystemInstructions: systemInstructions,
		Instructions:       turnContext,
		ImagePaths:         safeImages,
		UploadRoot:         up,
		SessionID:          sessionID,
		NoPersist:          body.oneShot,
		Env:                env,
		HTTPClient:         httpClient,
		ExtraTools:         hyloTools,
		SkillSource:        skillSrc,
		Emit:               emit,
	})

	if err != nil {
		if _, wasCanceled := a.canceled.LoadAndDelete(run.ID); wasCanceled {
			if assistantMsgID != "" && a.store != nil {
				_ = a.store.UpdateMessageDone(assistantMsgID, turn.Answer(), turn.JSON(), "canceled")
				_ = a.store.InsertMessageNoteAccess(assistantMsgID, toMateNoteAccess(noteTracker.Entries()))
			}
			a.logger.Info("run done", slog.String("runId", run.ID), slog.String("status", "canceled"))
			a.hub.Finish(run, "canceled", map[string]any{})
			return mate.RunResult{Success: false, LastMessage: turn.Answer(), Error: "run canceled", Wrote: wrote(noteTracker.Entries())}
		}
		a.logger.Warn("axle exec failed",
			slog.String("runId", run.ID),
			slog.String("err", truncateStr(err.Error(), 256)))
		a.hub.Emit(run, "error", map[string]any{"message": err.Error()})
		if assistantMsgID != "" && a.store != nil {
			_ = a.store.UpdateMessageDone(assistantMsgID, turn.Answer(), turn.JSON(), "failed")
			_ = a.store.InsertMessageNoteAccess(assistantMsgID, toMateNoteAccess(noteTracker.Entries()))
		}
		a.hub.Finish(run, "failed", map[string]any{})
		return mate.RunResult{Success: false, LastMessage: turn.Answer(), Error: truncateStr(err.Error(), 256), Wrote: wrote(noteTracker.Entries())}
	}

	st := "succeeded"
	if _, wasCanceled := a.canceled.LoadAndDelete(run.ID); wasCanceled {
		st = "canceled"
	}
	if assistantMsgID != "" && a.store != nil {
		if err := a.store.UpdateMessageDone(assistantMsgID, turn.Answer(), turn.JSON(), st); err != nil {
			a.logger.Warn("chat: update assistant message", slog.String("err", err.Error()))
		}
		if err := a.store.InsertMessageNoteAccess(assistantMsgID, toMateNoteAccess(noteTracker.Entries())); err != nil {
			a.logger.Warn("chat: persist note access", slog.String("err", err.Error()))
		}
	}
	if st == "succeeded" && resolvedSID != "" && body.ConversationID != "" && a.store != nil {
		if err := a.store.SetConversationSession(body.ConversationID, cwd, resolvedSID); err != nil {
			a.logger.Warn("chat: persist session", slog.String("err", err.Error()))
		}
	}
	a.logger.Info("run done", slog.String("runId", run.ID), slog.String("status", st))
	a.hub.Finish(run, st, map[string]any{})
	var errText string
	if st != "succeeded" {
		errText = fmt.Sprintf("run %s", st)
	}
	return mate.RunResult{Success: st == "succeeded", LastMessage: turn.Answer(), Error: errText, Wrote: wrote(noteTracker.Entries())}
}

func wrote(entries []agent.NoteAccess) []string {
	var out []string
	for _, e := range entries {
		if e.Action == agent.NoteActionWrite && !slices.Contains(out, e.Path) {
			out = append(out, e.Path)
		}
	}
	return out
}

func (a *AgentAPI) endWake(e WakeEnd, run *agent.Run, reply string) {
	e.Status, _ = run.StatusJSON()["status"].(string)
	if e.Status == "succeeded" && prompt.IsSilent(reply) {
		e.Silent = true
		ids := slices.DeleteFunc([]string{e.WakeID, e.ReplyID}, func(id string) bool { return id == "" })
		if err := a.store.DeleteMessages(ids...); err != nil {
			a.logger.Warn("wake: drop silent turn", slog.String("err", err.Error()))
		}
	} else {
		e.Text = reply
	}
	if a.onWake != nil {
		a.onWake(e)
	}
}

func (a *AgentAPI) workdir(dir string) (string, string, error) {
	dir, err := util.CleanVaultDir(dir)
	if err != nil {
		return "", "", err
	}
	cwd, err := filepath.Abs(filepath.Join(a.vault.Root(), filepath.FromSlash(dir)))
	if err != nil {
		return "", "", err
	}
	return dir, cwd, os.MkdirAll(cwd, 0755)
}

// resolveSession loads or creates the Axle session id bound to a conversation.
// Sessions keep state per directory, so one started under another cwd starts fresh.
func (a *AgentAPI) resolveSession(conversationID, cwd string) (sessionID string, firstSession bool) {
	if a.store == nil || conversationID == "" {
		return "", false
	}
	conv, err := a.store.GetConversation(conversationID)
	if err != nil {
		a.logger.Warn("chat: load conversation for session", slog.String("err", err.Error()))
		return "", false
	}
	if conv.SessionID != "" {
		if conv.SessionCwd != "" && conv.SessionCwd != cwd {
			if err := a.store.ClearConversationSession(conversationID); err != nil {
				a.logger.Warn("chat: clear stale session", slog.String("err", err.Error()))
			}
		} else {
			return conv.SessionID, false
		}
	}
	sid := agent.NewSessionID()
	if err := a.store.SetConversationSession(conversationID, cwd, sid); err != nil {
		a.logger.Warn("chat: assign session", slog.String("err", err.Error()))
		return "", false
	}
	return sid, true
}

func truncateStr(s string, max int) string {
	if max <= 0 || len(s) <= max {
		return s
	}
	return s[:max] + "…"
}

func (a *AgentAPI) openingWords(conversationID string) string {
	if a.store == nil || conversationID == "" {
		return ""
	}
	msgs, err := a.store.ListMessages(conversationID)
	if err != nil {
		return ""
	}
	var said []string
	for _, m := range msgs {
		if m.Role != "assistant" {
			break
		}
		said = append(said, m.Content)
	}
	return strings.Join(said, "\n")
}

func filterImagePaths(paths []string, uploadRoot string) []string {
	root := filepath.Clean(uploadRoot) + string(filepath.Separator)
	var out []string
	for _, p := range paths {
		p = strings.TrimSpace(p)
		if p == "" {
			continue
		}
		ap, err := filepath.Abs(p)
		if err != nil {
			continue
		}
		if strings.HasPrefix(ap, root) {
			if st, err := os.Stat(ap); err == nil && !st.IsDir() {
				out = append(out, ap)
			}
		}
	}
	return out
}

func toMateNoteAccess(entries []agent.NoteAccess) []mate.NoteAccessEntry {
	if len(entries) == 0 {
		return nil
	}
	out := make([]mate.NoteAccessEntry, len(entries))
	for i, e := range entries {
		out[i] = mate.NoteAccessEntry{Path: e.Path, Action: e.Action, Tool: e.Tool, At: e.At, Skim: e.Skim}
	}
	return out
}

func mergeEnvKey(env []string, k, v string) []string {
	m := map[string]string{}
	for _, kv := range env {
		if i := strings.IndexByte(kv, '='); i > 0 {
			m[kv[:i]] = kv[i+1:]
		}
	}
	m[k] = v
	var out []string
	for key, val := range m {
		out = append(out, key+"="+val)
	}
	return out
}

func (a *AgentAPI) buildSkillSource(dir string) axleagent.SkillSource {
	if a.skills == nil && a.apps == nil {
		return nil
	}
	seen := map[string]struct{}{}
	var metas []axleagent.SkillMeta
	addRefs := func(refs []skills.SkillRef) {
		for _, r := range refs {
			if _, dup := seen[r.Name]; dup {
				continue
			}
			seen[r.Name] = struct{}{}
			metas = append(metas, axleagent.SkillMeta{
				Name:        r.Name,
				Description: r.Description,
				Path:        r.Path,
			})
		}
	}
	if a.skills != nil {
		refs, _ := a.skills.EnabledForDir(dir)
		addRefs(refs)
	}
	if a.apps != nil {
		refs, _ := a.apps.SkillsForDir(dir)
		addRefs(refs)
	}
	return axleskills.NewPathSource(metas...)
}
