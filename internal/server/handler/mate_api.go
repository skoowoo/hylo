package handler

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/hardhacker/hylo/internal/mate"
	"github.com/hardhacker/hylo/internal/skills"
)

// MateAPI handles /api/mates endpoints.
type MateAPI struct {
	logger           *slog.Logger
	store            *mate.Store
	skills           *skills.Manager
	onProactive      func(mate.ProactiveConfig) error
	onBotChange      func(mateID string)
	onDeleteSessions func(sessionIDs []string)
}

// NewMateAPI constructs the handler.
func NewMateAPI(logger *slog.Logger, store *mate.Store, skillsMgr *skills.Manager) *MateAPI {
	return &MateAPI{logger: logger, store: store, skills: skillsMgr}
}

// SetOnProactive wires the live reload hook called after saving the main bot's proactive settings.
func (h *MateAPI) SetOnProactive(fn func(mate.ProactiveConfig) error) {
	h.onProactive = fn
}

// SetOnBotChange notifies listeners when a bot's config or lifecycle changes.
func (h *MateAPI) SetOnBotChange(fn func(mateID string)) {
	h.onBotChange = fn
}

// SetOnDeleteSessions cleans up Axle sessions belonging to a deleted bot.
func (h *MateAPI) SetOnDeleteSessions(fn func(sessionIDs []string)) {
	h.onDeleteSessions = fn
}

// MatesGET handles GET /api/mates.
func (h *MateAPI) MatesGET(w http.ResponseWriter, r *http.Request) {
	list, err := h.store.ListMates()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	if list == nil {
		list = []mate.Mate{}
	}
	if chans, err := h.store.ListChannels(); err == nil {
		by := map[string][]string{}
		for _, c := range chans {
			by[c.MateID] = append(by[c.MateID], c.Kind)
		}
		for i := range list {
			list[i].Channels = by[list[i].ID]
		}
	}
	respondJSON(w, http.StatusOK, map[string]any{"mates": list})
}

func mateSaveStatus(err error) int {
	if errors.Is(err, mate.ErrMateConflict) {
		return http.StatusConflict
	}
	return http.StatusInternalServerError
}

// MatesPOST handles POST /api/mates.
func (h *MateAPI) MatesPOST(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name         string             `json:"name"`
		Description  string             `json:"description"`
		Model        string             `json:"model"`
		Color        string             `json:"color"`
		SystemPrompt string             `json:"systemPrompt"`
		Enabled      bool               `json:"enabled"`
		Triggers     []mate.MateTrigger `json:"triggers"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}
	if strings.TrimSpace(body.Name) == "" {
		http.Error(w, "name required", http.StatusBadRequest)
		return
	}
	if err := mate.ValidateTriggers(body.Triggers); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	m := &mate.Mate{
		Name:         strings.TrimSpace(body.Name),
		Description:  body.Description,
		Model:        body.Model,
		Color:        body.Color,
		SystemPrompt: body.SystemPrompt,
		Enabled:      body.Enabled,
	}

	if err := h.store.CreateMate(m); err != nil {
		http.Error(w, err.Error(), mateSaveStatus(err))
		return
	}

	if len(body.Triggers) > 0 {
		for i := range body.Triggers {
			body.Triggers[i].MateID = m.ID
		}
		if err := h.store.ReplaceTriggersForMate(m.ID, body.Triggers); err != nil {
			h.logger.Warn("mate: save triggers", slog.String("err", err.Error()))
		}
		m.Triggers = body.Triggers
	}

	respondJSON(w, http.StatusCreated, map[string]any{"mate": m})
}

// MateGET handles GET /api/mates/{id} — returns mate with triggers.
func (h *MateAPI) MateGET(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	m, err := h.store.GetMate(id)
	if err != nil || m == nil {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	triggers, _ := h.store.ListTriggers(id)
	if triggers == nil {
		triggers = []mate.MateTrigger{}
	}
	m.Triggers = triggers
	if m.Main && m.Proactive == nil {
		def := mate.DefaultProactiveConfig()
		m.Proactive = &def
	}
	respondJSON(w, http.StatusOK, map[string]any{"mate": m})
}

// MatePUT handles PUT /api/mates/{id} — updates mate config and replaces all triggers.
func (h *MateAPI) MatePUT(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	existing, err := h.store.GetMate(id)
	if err != nil || existing == nil {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}

	var body struct {
		Name         string                `json:"name"`
		Description  string                `json:"description"`
		Model        string                `json:"model"`
		Color        string                `json:"color"`
		SystemPrompt string                `json:"systemPrompt"`
		Enabled      bool                  `json:"enabled"`
		Triggers     []mate.MateTrigger    `json:"triggers"`
		Proactive    *mate.ProactiveConfig `json:"proactive,omitempty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}
	if strings.TrimSpace(body.Name) == "" {
		http.Error(w, "name required", http.StatusBadRequest)
		return
	}

	triggers := body.Triggers
	if triggers == nil {
		triggers = []mate.MateTrigger{}
	}
	if err := mate.ValidateTriggers(triggers); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if existing.Main && body.Proactive != nil {
		if err := body.Proactive.Validate(); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		existing.Proactive = body.Proactive
	}

	existing.Name = strings.TrimSpace(body.Name)
	existing.Description = body.Description
	existing.Model = body.Model
	existing.Color = body.Color
	existing.SystemPrompt = body.SystemPrompt
	existing.Enabled = body.Enabled

	// If-Match carries the updatedAt (unix ms) the caller read, so a
	// read-modify-write can't overwrite a change made in between.
	if ifMatch := r.Header.Get("If-Match"); ifMatch != "" {
		ms, err := strconv.ParseInt(ifMatch, 10, 64)
		if err != nil {
			http.Error(w, "invalid If-Match", http.StatusBadRequest)
			return
		}
		if err := h.store.UpdateMateIf(existing, time.UnixMilli(ms)); err != nil {
			http.Error(w, err.Error(), mateSaveStatus(err))
			return
		}
	} else if err := h.store.UpdateMate(existing); err != nil {
		http.Error(w, err.Error(), mateSaveStatus(err))
		return
	}

	if err := h.store.ReplaceTriggersForMate(id, triggers); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	if existing.Main && body.Proactive != nil && h.onProactive != nil {
		if err := h.onProactive(*body.Proactive); err != nil {
			h.logger.Warn("apply proactive config failed", slog.String("err", err.Error()))
		}
	}
	if h.onBotChange != nil {
		h.onBotChange(id)
	}
	existing.Triggers = triggers
	respondJSON(w, http.StatusOK, map[string]any{"mate": existing})
}

// MateEventsGET handles GET /api/mate-events — returns the built-in event definitions.
func (h *MateAPI) MateEventsGET(w http.ResponseWriter, r *http.Request) {
	respondJSON(w, http.StatusOK, map[string]any{"events": mate.BuiltinEvents})
}

// MatesReorderPOST handles POST /api/mates/reorder — sets the display order of mates.
func (h *MateAPI) MatesReorderPOST(w http.ResponseWriter, r *http.Request) {
	var body struct {
		IDs []string `json:"ids"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || len(body.IDs) == 0 {
		http.Error(w, "ids required", http.StatusBadRequest)
		return
	}
	if err := h.store.ReorderMates(body.IDs); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	respondJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// MateDELETE handles DELETE /api/mates/{id}.
func (h *MateAPI) MateDELETE(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	m, err := h.store.GetMate(id)
	if err == nil && m != nil && m.Main {
		http.Error(w, "the main bot can't be deleted", http.StatusBadRequest)
		return
	}
	var sessionIDs []string
	if h.onDeleteSessions != nil {
		if convs, err := h.store.ListConversations(id); err == nil {
			for _, conv := range convs {
				if conv.SessionID != "" {
					sessionIDs = append(sessionIDs, conv.SessionID)
				}
			}
		}
	}
	if err := h.store.DeleteMate(id); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	if h.onBotChange != nil {
		h.onBotChange(id)
	}
	if len(sessionIDs) > 0 && h.onDeleteSessions != nil {
		h.onDeleteSessions(sessionIDs)
	}
	// The folder is free for the next bot named the same; it shouldn't inherit these skills.
	if m != nil && h.skills != nil {
		if err := h.skills.DisableDir(m.Cwd); err != nil {
			h.logger.Warn("mate: turn off deleted bot's skills", slog.String("err", err.Error()))
		}
	}
	respondJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// MateSeenPOST handles POST /api/mates/{id}/seen {ids}: the user saw the bot's
// chat up to the newest of those rows. Replies with what is still unread.
func (h *MateAPI) MateSeenPOST(w http.ResponseWriter, r *http.Request) {
	var body struct {
		IDs []string `json:"ids"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || len(body.IDs) == 0 || len(body.IDs) > 200 {
		http.Error(w, "ids required", http.StatusBadRequest)
		return
	}
	n, err := h.store.MarkChatSeen(r.PathValue("id"), body.IDs)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	respondJSON(w, http.StatusOK, map[string]any{"unread": n})
}
