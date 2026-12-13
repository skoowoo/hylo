package handler

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"

	"github.com/hardhacker/hylo/internal/agent"
	"github.com/hardhacker/hylo/internal/agent/installer"
	"github.com/hardhacker/hylo/internal/apps"
	"github.com/hardhacker/hylo/internal/config"
	"github.com/hardhacker/hylo/internal/editorbus"
	"github.com/hardhacker/hylo/internal/mate"
	"github.com/hardhacker/hylo/internal/prompt"
	"github.com/hardhacker/hylo/internal/storage"
	"github.com/hardhacker/hylo/internal/util"
)

// AgentAPI serves Open Design–compatible /api/agents, /api/chat, and /api/runs.
type AgentAPI struct {
	logger     *slog.Logger
	cfg        *config.Config
	vault      *storage.Vault
	hub        *agent.Hub
	store      *mate.Store // nil when store is unavailable; handles both mate config and chat history
	agentCache *agent.AgentCache
	installer  *installer.Manager
	active     sync.Map        // runID -> *agent.ChatProcess
	canceled   sync.Map        // runID -> true; set by RunCancelPOST so executeChat can report "canceled" instead of "failed" for a user-initiated stop
	pathRuns   sync.Map        // vault path -> runID; set by Wake for wakes about a note
	runner     *mate.Runner    // optional; set via SetMateRunner once the mate runner exists, for TriggerRunPOST
	onWake     func(WakeEnd)   // optional; told when a wake's turn is over
	editorBus  *editorbus.Bus  // optional; cancelled alongside a run so the editor stops typing
	setupMu    sync.Mutex      // one first-bot setup at a time, so two can't both find no bots
	lanes      sync.Map        // mateID -> *chatLane; one chat run at a time, the user's first
	queued     sync.Map        // runID -> context.CancelFunc; a run still waiting for its bot's chat
	runBots    sync.Map        // runID -> mateID while a bot's run is going; its tool calls name the run
	rounds     atomic.Bool     // the main bot's own rounds run, so its agenda wakes it
	apps       RunApps         // optional; the apps the user connected, each on for some bots
	life       context.Context // detached runs end with it; nil leaves them to their own lifetime
	runs       sync.WaitGroup
}

// NewAgentAPI constructs the agent HTTP surface.
func NewAgentAPI(logger *slog.Logger, cfg *config.Config, vault *storage.Vault, hub *agent.Hub, store *mate.Store, cache *agent.AgentCache) *AgentAPI {
	return &AgentAPI{
		logger:     logger,
		cfg:        cfg,
		vault:      vault,
		hub:        hub,
		store:      store,
		agentCache: cache,
		installer:  installer.NewManager(),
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
}

// SetApps hands bots' runs the apps the user connected.
func (a *AgentAPI) SetApps(x RunApps) { a.apps = x }

// SetRounds says the main bot's own rounds are running (internal/pulse).
func (a *AgentAPI) SetRounds(on bool) { a.rounds.Store(on) }

// SetWakeEnd registers fn to hear of every wake whose turn is over.
func (a *AgentAPI) SetWakeEnd(fn func(WakeEnd)) { a.onWake = fn }

// SetEditorBus lets a run cancel stop the editor from typing what the agent already sent.
func (a *AgentAPI) SetEditorBus(b *editorbus.Bus) { a.editorBus = b }

// SetLifetime ends detached runs, and their agent processes, when ctx ends.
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
	AgentID            string            `json:"agentId"`
	MateID             string            `json:"mateId"` // when set, server resolves agent/model/cwd/systemPrompt from mate
	Message            string            `json:"message"`
	SystemPrompt       string            `json:"systemPrompt"` // the bot layer of the system prompt; see prompt.Run.Bot
	Model              string            `json:"model"`
	Reasoning          string            `json:"reasoning"`
	ImagePaths         []string          `json:"imagePaths"`
	Attachments        []mate.Attachment `json:"attachments"`
	ExtraAllowedDirs   []string          `json:"extraAllowedDirs"`
	AgentCliEnv        map[string]string `json:"agentCliEnv"`
	ProjectID          string            `json:"projectId"`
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

// AgentsGET handles GET /api/agents.
// Accepts ?force=true to bypass the cache and re-detect synchronously.
func (a *AgentAPI) AgentsGET(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	force := r.URL.Query().Get("force") == "true"
	res := a.agentCache.Get(r.Context(), force)
	respondJSON(w, http.StatusOK, map[string]any{
		"agents":    res.Agents,
		"jobs":      a.installer.Snapshot(),
		"fromCache": res.FromCache,
		"stale":     res.Stale,
		"fetchedAt": res.FetchedAt.UnixMilli(),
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
	meta := map[string]string{
		"projectId": body.ProjectID, "conversationId": body.ConversationID, "agentId": body.AgentID,
	}
	run := a.hub.CreateRun(meta)
	run.AgentID = body.AgentID
	a.logger.Info("agent chat",
		slog.String("runId", run.ID),
		slog.String("agentId", body.AgentID),
		slog.String("streaming", "sse"))
	// The agent subprocess outlives the SSE connection (proxy timeout, client
	// reconnect); the run is tracked in the hub and can be cancelled via
	// POST /api/runs/:id/cancel.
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
	meta := map[string]string{
		"projectId": body.ProjectID, "conversationId": body.ConversationID, "agentId": body.AgentID,
	}
	run := a.hub.CreateRun(meta)
	run.AgentID = body.AgentID
	a.logger.Info("agent run queued",
		slog.String("runId", run.ID),
		slog.String("agentId", body.AgentID))
	// The request ends as soon as the runId is sent; the run must outlive it.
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

// RunsActiveGET handles GET /api/runs/active — returns the count of currently running agent processes.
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
	// Marked before the kill so executeChat's post-exit status check
	// (a.canceled.LoadAndDelete) can tell a user-initiated stop apart from a
	// genuine crash and report "canceled" instead of "failed".
	a.canceled.Store(id, true)
	if stop, ok := a.queued.Load(id); ok {
		stop.(context.CancelFunc)()
	}
	if v, ok := a.active.Load(id); ok {
		if cp, ok := v.(*agent.ChatProcess); ok && cp.Cmd != nil && cp.Cmd.Process != nil {
			_ = cp.Cmd.Process.Kill()
		}
	}
	if a.editorBus != nil {
		a.editorBus.CancelRun(id)
	}
	a.logger.Info("agent run cancel", slog.String("runId", id))
	respondJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// RunByRefGET handles GET /api/runs/by-ref?path=VAULT_PATH.
// Returns the status of the most-recent run registered for a vault path, or
// {"status":"idle"} when no run is found. Callers can poll this endpoint after
// POST /api/compile/trigger to track progress without an SSE connection.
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
			// The note's progress says so, instead of showing an older run.
			run := a.hub.CreateRun(nil)
			a.hub.Finish(run, "busy", map[string]any{})
			a.pathRuns.Store(w.Path, run.ID)
		}
		return err
	}
	run := a.hub.CreateRun(nil)
	run.AgentID = m.AgentID
	if w.Path != "" {
		a.pathRuns.Store(w.Path, run.ID)
	}
	body := chatBody{MateID: m.ID, Message: w.Prompt, TriggerEvent: string(w.Event), TriggerID: w.TriggerID, ticket: t, ref: w.Ref}
	a.detach(context.Background(), func(ctx context.Context) { a.inChat(ctx, run, body) })
	return nil
}

// Pulse runs one of m's own rounds in a session of its own, off the chat: no
// message is saved and the user's turns don't wait for it. model overrides
// the bot's when set. The reply is the round's decision (prompt.PulseRound).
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

// inChat runs body in its bot's current chat once the chat is free. The bot is
// checked and the chat picked only then, so a bot or trigger turned off, or a
// /new or desktop new chat made, while it waited is what it goes by.
func (a *AgentAPI) inChat(ctx context.Context, run *agent.Run, body chatBody) mate.RunResult {
	// A wake that never reaches the chat still ends, so whoever waits on it hears.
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

// channelRequest is what the agent sees for a channel turn; the saved message
// stays the raw text, so the desktop shows the user's own words.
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
		// The chat a turn is sent in is the one the bot's apps and wakes continue.
		// A new one starts here, while the bot is held, so no other start prunes it before its first message.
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
	// When mateId is provided, mate config in DB is authoritative for agent/model/cwd.
	// systemPrompt can still be overridden by the caller.
	dir := "/"
	main := false
	bot := ""
	if body.MateID != "" && a.store != nil {
		if m, err := a.store.GetMate(body.MateID); err == nil && m != nil {
			body.AgentID = m.AgentID
			if !body.pulse || body.Model == "" {
				body.Model = m.Model
			}
			run.AgentID = m.AgentID
			dir = m.Cwd
			main = m.Main
			bot = m.Name
			if body.SystemPrompt == "" {
				body.SystemPrompt = m.SystemPrompt
			}
		}
	}
	pr := prompt.Run{
		Bot:    body.SystemPrompt,
		Main:   main,
		MCP:    a.mcpURL(body.AgentID) != "",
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
		// The user is watching an empty editor; drafting fast matters more than depth.
		if body.Reasoning == "" {
			body.Reasoning = "low"
		}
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

	// Persist user message and create assistant placeholder when a conversation
	// is active. assistantMsgID is carried through to the completion handler.
	// An image with no caption is still a turn; the caption stays the raw text.
	// A wake's task takes the user message's place, so the bot speaks first.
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
			AgentID:        body.AgentID,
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
			AgentID:        body.AgentID,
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

	def := agent.GetAgentDef(body.AgentID)
	if def == nil {
		a.logger.Warn("agent aborted",
			slog.String("runId", run.ID),
			slog.String("agentId", body.AgentID),
			slog.String("reason", "unknown_agent"))
		a.hub.Emit(run, "error", map[string]any{"code": "AGENT_UNAVAILABLE", "message": "unknown agent"})
		a.hub.Finish(run, "failed", map[string]any{})
		if assistantMsgID != "" && a.store != nil {
			_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "failed")
		}
		return mate.RunResult{Success: false, Error: "unknown agent"}
	}

	dir, cwd, err := a.workdir(dir)
	if err != nil {
		a.logger.Warn("agent aborted",
			slog.String("runId", run.ID),
			slog.String("agentId", def.ID),
			slog.String("reason", "bad_cwd"),
			slog.String("err", err.Error()))
		a.hub.Emit(run, "error", map[string]any{"code": "BAD_REQUEST", "message": err.Error()})
		a.hub.Finish(run, "failed", map[string]any{})
		if assistantMsgID != "" && a.store != nil {
			_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "failed")
		}
		return mate.RunResult{Success: false, Error: err.Error()}
	}

	sessionID, firstSession, resumeTurn := a.resolveAgentSession(body.ConversationID, def, cwd)
	processStarted := false
	if firstSession && a.store != nil && body.ConversationID != "" {
		defer func() {
			if !processStarted {
				if err := a.store.ClearConversationAgentSession(body.ConversationID); err != nil {
					a.logger.Warn("chat: clear unstarted agent session", slog.String("err", err.Error()))
				}
			}
		}()
	}
	up := a.uploadRoot()
	safeImages := filterImagePaths(body.ImagePaths, up)
	request := channelRequest(body.app, agent.TurnText(def.ID, body.Message, safeImages))
	// A round's brief comes already framed (prompt.PulseWake).
	if wake && a.store != nil && body.TriggerEvent != string(mate.MateEventPulse) {
		request = prompt.WakeRequest(a.store.WakeReason(body.TriggerID, mate.MateEventType(body.TriggerEvent)), request)
	}
	system := prompt.System(pr)
	composed := request
	instructions := ""
	if agent.SupportsInstructionAppend(def.ID) {
		instructions = prompt.Instructions(system, cwd, dir)
	} else {
		composed = prompt.Message(system, request, cwd, dir, resumeTurn)
	}
	if e := agent.CheckPromptArgvBudget(def, composed); e != nil {
		a.logger.Warn("agent aborted",
			slog.String("runId", run.ID),
			slog.String("agentId", def.ID),
			slog.String("reason", e.Code))
		a.hub.Emit(run, "error", map[string]any{"code": e.Code, "message": e.Message})
		a.hub.Finish(run, "failed", map[string]any{})
		if assistantMsgID != "" && a.store != nil {
			_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "failed")
		}
		return mate.RunResult{Success: false, Error: e.Message}
	}
	if body.Message == "" && len(body.ImagePaths) == 0 {
		a.logger.Warn("agent aborted",
			slog.String("runId", run.ID),
			slog.String("agentId", def.ID),
			slog.String("reason", "message_required"))
		a.hub.Emit(run, "error", map[string]any{"code": "BAD_REQUEST", "message": "message required"})
		a.hub.Finish(run, "failed", map[string]any{})
		if assistantMsgID != "" && a.store != nil {
			_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "failed")
		}
		return mate.RunResult{Success: false, Error: "message required"}
	}

	safeModel := pickModel(def, body.Model)
	safeReasoning := pickReasoning(def, body.Reasoning)

	envCfg := body.AgentCliEnv
	if envCfg == nil {
		envCfg = map[string]string{}
	}
	bin := agent.ResolveAgentExecutable(def, envCfg)
	if bin == "" {
		a.logger.Warn("agent aborted",
			slog.String("runId", run.ID),
			slog.String("agentId", def.ID),
			slog.String("reason", "binary_not_found"))
		a.hub.Emit(run, "error", map[string]any{
			"code":    "AGENT_UNAVAILABLE",
			"message": def.Name + " binary not found on PATH",
		})
		a.hub.Finish(run, "failed", map[string]any{})
		if assistantMsgID != "" && a.store != nil {
			_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "failed")
		}
		return mate.RunResult{Success: false, Error: def.Name + " binary not found on PATH"}
	}

	env := agent.SpawnEnvForAgent(def.ID, agent.ShellEnv(), envCfg)
	for k, v := range def.StaticEnv {
		env = mergeEnvKey(env, k, v)
	}
	// Keep $PWD in sync with cmd.Dir. Some agents (e.g. opencode) use $PWD
	// rather than getcwd() to locate the project root; without this they inherit
	// the server's CWD and treat the intended workspace as an external directory.
	env = mergeEnvKey(env, "PWD", cwd)

	argCtx := agent.BuildArgsContext{
		Prompt: composed, ImagePaths: safeImages, ExtraAllowedDirs: body.ExtraAllowedDirs,
		Model: safeModel, Reasoning: safeReasoning, Cwd: cwd,
		SessionID: sessionID, FirstSession: firstSession,
	}
	argv := agent.BuildInvocationArgs(def, argCtx)
	// Tools and the hylo CLI name the run, so the server knows whose call it is.
	env = mergeEnvKey(env, agent.RunEnv, run.ID)
	if body.MateID != "" && a.apps != nil {
		for k, v := range a.apps.Env(appBot) {
			env = mergeEnvKey(env, k, v)
		}
	}
	argv, env = a.injectMCP(def.ID, run.ID, cwd, argv, env)
	if instructions != "" {
		prepCtx, stop := context.WithCancel(ctx)
		a.queued.Store(run.ID, stop)
		if _, canceled := a.canceled.Load(run.ID); canceled {
			stop()
		}
		inj, err := agent.PrepareInstructions(prepCtx, def.ID, bin, cwd, instructions, env)
		a.queued.Delete(run.ID)
		stop()
		defer inj.Close()
		if _, canceled := a.canceled.LoadAndDelete(run.ID); canceled {
			a.hub.Finish(run, "canceled", map[string]any{})
			if assistantMsgID != "" && a.store != nil {
				_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "canceled")
			}
			return mate.RunResult{}
		}
		if err != nil {
			a.logger.Warn("instruction injection failed", slog.String("agentId", def.ID), slog.String("err", err.Error()))
			a.hub.Emit(run, "error", map[string]any{"code": "INSTRUCTION_INJECTION_FAILED", "message": "Could not configure agent instructions: " + err.Error()})
			a.hub.Finish(run, "failed", map[string]any{})
			if assistantMsgID != "" && a.store != nil {
				_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "failed")
			}
			return mate.RunResult{Success: false, Error: "instruction injection failed: " + err.Error()}
		}
		argv = append(argv, inj.Args...)
		for k, v := range inj.Env {
			env = mergeEnvKey(env, k, v)
		}
	}
	if e := agent.CheckWindowsCmdShimCommandLineBudget(def, bin, argv); e != nil {
		a.logger.Warn("agent aborted",
			slog.String("runId", run.ID),
			slog.String("agentId", def.ID),
			slog.String("reason", e.Code))
		a.hub.Emit(run, "error", map[string]any{"code": e.Code, "message": e.Message})
		a.hub.Finish(run, "failed", map[string]any{})
		if assistantMsgID != "" && a.store != nil {
			_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "failed")
		}
		return mate.RunResult{Success: false, Error: e.Message}
	}
	if e := agent.CheckWindowsDirectExeCommandLineBudget(def, bin, argv); e != nil {
		a.logger.Warn("agent aborted",
			slog.String("runId", run.ID),
			slog.String("agentId", def.ID),
			slog.String("reason", e.Code))
		a.hub.Emit(run, "error", map[string]any{"code": e.Code, "message": e.Message})
		a.hub.Finish(run, "failed", map[string]any{})
		if assistantMsgID != "" && a.store != nil {
			_ = a.store.UpdateMessageDone(assistantMsgID, "", "", "failed")
		}
		return mate.RunResult{Success: false, Error: e.Message}
	}

	run.Start()
	a.hub.Emit(run, "start", map[string]any{
		"runId": run.ID, "agentId": def.ID, "bin": bin,
		"streamFormat": def.StreamFormat, "cwd": cwd,
		"model": safeModel, "reasoning": safeReasoning,
	})
	spawnCmd := exec.Command(bin, agent.RedactInstructionArgs(argv)...)
	logSpawn := []any{
		slog.String("runId", run.ID),
		slog.String("agentId", def.ID),
		slog.String("streamFormat", string(def.StreamFormat)),
		slog.String("cwd", cwd),
		slog.String("cmd", spawnCmd.String()),
	}
	if safeModel != "" {
		logSpawn = append(logSpawn, slog.String("model", safeModel))
	}
	a.logger.Info("agent spawn", logSpawn...)

	var turn agent.TurnLog
	// Tracks which vault notes this run's tool calls touched, normalized across
	// every backend's tool_use shape. See agent.NoteAccessTracker.
	noteTracker := agent.NewNoteAccessTracker(cwd, a.vault.Root(), hyloNotes{a.vault})
	emit := func(ev string, data any) {
		if ev == "agent" {
			if m, ok := data.(map[string]any); ok {
				turn.Feed(m)
				if m["type"] == "tool_use" {
					for _, na := range noteTracker.Feed(m) {
						a.hub.Emit(run, "agent", map[string]any{
							"type": "note_access", "path": na.Path, "action": na.Action, "tool": na.Tool,
						})
					}
				}
			}
		}
		a.hub.Emit(run, ev, data)
	}

	cp, err := agent.ExecChat(ctx, def, bin, argv, env, cwd, composed, safeModel, sessionID, firstSession, safeImages, up, emit, func(started *agent.ChatProcess) {
		processStarted = true
		a.active.Store(run.ID, started)
		if _, canceled := a.canceled.Load(run.ID); canceled {
			_ = started.Cmd.Process.Kill()
		}
	})
	defer a.active.Delete(run.ID)

	code := 0
	if err != nil {
		var ee *exec.ExitError
		if errors.As(err, &ee) {
			code = ee.ExitCode()
		} else {
			a.canceled.Delete(run.ID)
			a.logger.Warn("agent exec failed",
				slog.String("runId", run.ID),
				slog.String("agentId", def.ID),
				slog.String("err", truncateStr(err.Error(), 256)))
			a.hub.Emit(run, "error", map[string]any{"message": err.Error()})
			if assistantMsgID != "" && a.store != nil {
				_ = a.store.UpdateMessageDone(assistantMsgID, turn.Answer(), turn.JSON(), "failed")
				_ = a.store.InsertMessageNoteAccess(assistantMsgID, toMateNoteAccess(noteTracker.Entries()))
			}
			a.hub.Finish(run, "failed", map[string]any{})
			return mate.RunResult{Success: false, LastMessage: turn.Answer(), Error: truncateStr(err.Error(), 256), Wrote: wrote(noteTracker.Entries())}
		}
	}
	st := "succeeded"
	if _, wasCanceled := a.canceled.LoadAndDelete(run.ID); wasCanceled {
		// A killed process surfaces as a non-zero/-1 exit code indistinguishable
		// from a real crash, so RunCancelPOST's flag is what tells them apart.
		st = "canceled"
	} else if code != 0 || (cp.Pi != nil && cp.Pi.HasFatalError()) {
		st = "failed"
	}
	if assistantMsgID != "" && a.store != nil {
		if err := a.store.UpdateMessageDone(assistantMsgID, turn.Answer(), turn.JSON(), st); err != nil {
			a.logger.Warn("chat: update assistant message", slog.String("err", err.Error()))
		}
		if err := a.store.InsertMessageNoteAccess(assistantMsgID, toMateNoteAccess(noteTracker.Entries())); err != nil {
			a.logger.Warn("chat: persist note access", slog.String("err", err.Error()))
		}
	}
	if st == "succeeded" && cp.SessionID != "" && body.ConversationID != "" && def.SupportsNativeSession && a.store != nil {
		if err := a.store.SetConversationAgentSession(body.ConversationID, def.ID, cwd, cp.SessionID); err != nil {
			a.logger.Warn("chat: persist agent session", slog.String("err", err.Error()))
		}
	}
	a.logger.Info("agent done",
		slog.String("runId", run.ID),
		slog.String("agentId", def.ID),
		slog.String("status", st),
		slog.Int("exitCode", code))
	a.hub.Finish(run, st, map[string]any{"exitCode": code})
	var errText string
	if st != "succeeded" {
		errText = fmt.Sprintf("agent %s (%s, exit %d)", def.ID, st, code)
	}
	return mate.RunResult{Success: st == "succeeded", LastMessage: turn.Answer(), Error: errText, Wrote: wrote(noteTracker.Entries())}
}

// wrote lists the notes a run wrote, each once.
func wrote(entries []agent.NoteAccess) []string {
	var out []string
	for _, e := range entries {
		if e.Action == agent.NoteActionWrite && !slices.Contains(out, e.Path) {
			out = append(out, e.Path)
		}
	}
	return out
}

// endWake settles a wake once its turn is over: a silent one leaves the chat,
// and whoever listens hears the bot has something, or nothing, for the user.
func (a *AgentAPI) endWake(e WakeEnd, run *agent.Run, reply string) {
	e.Status, _ = run.StatusJSON()["status"].(string)
	if e.Status == "succeeded" && prompt.IsSilent(reply) {
		e.Silent = true
		// A wake whose messages never got saved has none to drop.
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

// workdir resolves a bot's vault directory to the filesystem path its agent runs in,
// creating it if it went missing.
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

// resolveAgentSession loads or creates the agent-native session id bound to a mate conversation.
// Agents keep sessions per directory, so one started under another cwd can't be resumed.
func (a *AgentAPI) resolveAgentSession(conversationID string, def *agent.AgentDef, cwd string) (sessionID string, firstSession, resumeTurn bool) {
	if a.store == nil || conversationID == "" || def == nil || !def.SupportsNativeSession {
		return "", false, false
	}
	conv, err := a.store.GetConversation(conversationID)
	if err != nil {
		a.logger.Warn("chat: load conversation for session", slog.String("err", err.Error()))
		return "", false, false
	}
	if conv.AgentSessionID != "" {
		if (conv.AgentSessionAgentID != "" && conv.AgentSessionAgentID != def.ID) || (conv.AgentSessionCwd != "" && conv.AgentSessionCwd != cwd) {
			if err := a.store.ClearConversationAgentSession(conversationID); err != nil {
				a.logger.Warn("chat: clear stale agent session", slog.String("err", err.Error()))
			}
		} else {
			return conv.AgentSessionID, false, true
		}
	}
	if agent.HostAssignsSessionID(def.ID) {
		sid := agent.NewSessionID()
		if err := a.store.SetConversationAgentSession(conversationID, def.ID, cwd, sid); err != nil {
			a.logger.Warn("chat: assign agent session", slog.String("err", err.Error()))
			return "", false, false
		}
		return sid, true, false
	}
	return "", false, false
}

func truncateStr(s string, max int) string {
	if max <= 0 || len(s) <= max {
		return s
	}
	return s[:max] + "…"
}

// openingWords is what the bot already said in a conversation before the user
// wrote anything: onboarding seeds it with the hello.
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

func pickModel(def *agent.AgentDef, model string) string {
	if model == "" {
		return ""
	}
	if agent.IsKnownModel(def, model) {
		return model
	}
	if s := agent.SanitizeCustomModel(model); s != "" {
		return s
	}
	return ""
}

func pickReasoning(def *agent.AgentDef, r string) string {
	if r == "" || r == "default" {
		return ""
	}
	for _, x := range def.ReasoningOptions {
		if x.ID == r {
			return r
		}
	}
	return ""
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

// toMateNoteAccess converts the agent package's run-scoped note list to the
// mate package's persisted shape. Kept as a conversion at this boundary so
// mate (storage) doesn't need to import agent (CLI orchestration).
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
