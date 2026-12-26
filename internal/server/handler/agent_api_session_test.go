package handler

import (
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/google/uuid"
	"github.com/hardhacker/hylo/internal/agent"
	"github.com/hardhacker/hylo/internal/config"
	"github.com/hardhacker/hylo/internal/mate"
	"github.com/hardhacker/hylo/internal/storage"
)

func TestSessionIsBoundToCwd(t *testing.T) {
	store, err := mate.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = store.Close() })
	a := &AgentAPI{store: store, logger: slog.Default()}
	conv, err := store.CreateConversation("m")
	if err != nil {
		t.Fatal(err)
	}
	sid, first := a.resolveSession(conv.ID, "/v")
	if sid == "" || !first {
		t.Fatalf("first session = %q first=%v", sid, first)
	}
	if again, first := a.resolveSession(conv.ID, "/v"); again != sid || first {
		t.Fatalf("same cwd should resume %q, got %q first=%v", sid, again, first)
	}
	if moved, first := a.resolveSession(conv.ID, "/v/_bots/_news"); moved == sid || !first {
		t.Fatalf("another cwd should start a new session, got %q first=%v", moved, first)
	}
}

func TestConversationDeleteCleansAxleSession(t *testing.T) {
	vaultDir := t.TempDir()
	vault, err := storage.New(vaultDir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = vault.Close() })

	store, err := mate.Open(vaultDir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = store.Close() })

	ah := NewAgentAPI(slog.Default(), &config.Config{}, vault, agent.NewHub(), store)
	t.Cleanup(func() { _ = ah.Close() })

	conv, err := store.CreateConversation("m1")
	if err != nil {
		t.Fatal(err)
	}
	sid := uuid.NewString()
	if err := store.SetConversationSession(conv.ID, vaultDir, sid); err != nil {
		t.Fatal(err)
	}

	sessDir := filepath.Join(vaultDir, ".hylo", "axle", "sessions")
	if err := os.MkdirAll(sessDir, 0o755); err != nil {
		t.Fatal(err)
	}
	sessFile := filepath.Join(sessDir, sid+".jsonl")
	if err := os.WriteFile(sessFile, []byte("{\"id\":\"r1\",\"seq\":1,\"kind\":\"meta\"}\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	ch := NewConversationAPI(store)
	ch.SetOnDeleteSession(func(id string) { ah.DeleteAxleSessions(id) })

	mux := http.NewServeMux()
	mux.HandleFunc("DELETE /api/conversations/{id}", ch.ConversationDELETE)
	req := httptest.NewRequest(http.MethodDelete, "/api/conversations/"+conv.ID, nil)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("DELETE status = %d, body = %s", rec.Code, rec.Body.String())
	}
	if _, err := os.Stat(sessFile); !os.IsNotExist(err) {
		t.Fatalf("expected Axle session file %s to be deleted, err=%v", sessFile, err)
	}
}
