package handler

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/hardhacker/hylo/internal/mate"
)

// ConversationAPI handles conversation CRUD endpoints.
type ConversationAPI struct {
	store           *mate.Store
	onDeleteSession func(sessionID string)
}

// NewConversationAPI constructs the handler.
func NewConversationAPI(store *mate.Store) *ConversationAPI {
	return &ConversationAPI{store: store}
}

// SetOnDeleteSession registers a hook to clean up the backing Axle session after deletion.
func (c *ConversationAPI) SetOnDeleteSession(fn func(sessionID string)) {
	c.onDeleteSession = fn
}

// ConversationsGET handles GET /api/conversations?mateId=xxx: the mate's chats,
// most recently active first, and which one is current ("" for a new chat).
func (c *ConversationAPI) ConversationsGET(w http.ResponseWriter, r *http.Request) {
	mateID := strings.TrimSpace(r.URL.Query().Get("mateId"))
	list, err := c.store.ListConversations(mateID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	active, err := c.store.ActiveConversationID(mateID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	if list == nil {
		list = []mate.Conversation{}
	}
	respondJSON(w, http.StatusOK, map[string]any{"conversations": list, "activeId": active})
}

// ActivePUT handles PUT /api/mates/{id}/conversation: continues one of the
// mate's chats, or with an empty conversationId opens a new one.
func (c *ConversationAPI) ActivePUT(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ConversationID string `json:"conversationId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}
	if err := c.store.SetActiveConversation(r.PathValue("id"), body.ConversationID); err != nil {
		http.Error(w, err.Error(), http.StatusNotFound)
		return
	}
	respondJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// ConversationGET handles GET /api/conversations/{id}.
// Returns conversation metadata + messages: all of them by default, those
// updated after ?since=<ms>, or a ?limit=N page ending before ?before=<msgId>
// (hasMore tells whether older ones remain).
func (c *ConversationAPI) ConversationGET(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if id == "" {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	conv, err := c.store.GetConversation(id)
	if err != nil {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	q := r.URL.Query()
	var msgs []mate.Message
	hasMore := false
	if sinceStr := q.Get("since"); sinceStr != "" {
		if sinceMs, err2 := strconv.ParseInt(sinceStr, 10, 64); err2 == nil {
			msgs, err = c.store.ListMessagesSince(id, sinceMs)
		}
	} else if limit, err2 := strconv.Atoi(q.Get("limit")); err2 == nil && limit > 0 {
		msgs, hasMore, err = c.store.ListMessagesPage(id, q.Get("before"), min(limit, 500))
	} else {
		msgs, err = c.store.ListMessages(id)
	}
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	if msgs == nil {
		msgs = []mate.Message{}
	}
	respondJSON(w, http.StatusOK, map[string]any{
		"conversation": conv,
		"messages":     msgs,
		"hasMore":      hasMore,
	})
}

// ConversationDELETE handles DELETE /api/conversations/{id}.
func (c *ConversationAPI) ConversationDELETE(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if id == "" {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	var sessionID string
	if c.onDeleteSession != nil {
		if conv, err := c.store.GetConversation(id); err == nil {
			sessionID = conv.SessionID
		}
	}
	if err := c.store.DeleteConversation(id); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	if sessionID != "" && c.onDeleteSession != nil {
		c.onDeleteSession(sessionID)
	}
	respondJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// BotChatGET handles GET /api/mates/{id}/chat?limit=N&before=msgId: the bot's
// current chat, or retained history when since is set, oldest first.
func (c *ConversationAPI) BotChatGET(w http.ResponseWriter, r *http.Request) {
	limit := 10
	if n, err := strconv.Atoi(r.URL.Query().Get("limit")); err == nil && n > 0 {
		limit = min(n, 50)
	}
	m, err := c.store.GetMate(r.PathValue("id"))
	if err != nil || m == nil {
		http.Error(w, "no bot with that id", http.StatusNotFound)
		return
	}
	var chat string
	var lines []mate.ChatLine
	var more bool
	if raw := r.URL.Query().Get("since"); raw != "" {
		from, parseErr := parseSince(raw, time.Now())
		if parseErr != nil {
			http.Error(w, parseErr.Error(), http.StatusBadRequest)
			return
		}
		lines, more, err = c.store.BotChatHistory(m.ID, from, r.URL.Query().Get("before"), limit)
	} else {
		chat, lines, more, err = c.store.BotChat(m.ID, r.URL.Query().Get("before"), limit)
	}
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	if lines == nil {
		lines = []mate.ChatLine{}
	}
	respondJSON(w, http.StatusOK, map[string]any{"bot": m.Name, "chatId": chat, "messages": lines, "hasMore": more})
}
