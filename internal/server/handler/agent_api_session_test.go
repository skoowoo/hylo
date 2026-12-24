package handler

import (
	"log/slog"
	"testing"

	"github.com/hardhacker/hylo/internal/mate"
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
