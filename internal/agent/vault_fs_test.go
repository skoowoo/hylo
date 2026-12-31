package agent

import (
	"os"
	"path/filepath"
	"testing"

	axleperm "github.com/skoowoo/axle/permission"
	"github.com/skoowoo/axle/workspace"
)

func TestAgshPathGuardBlocksPrivateTree(t *testing.T) {
	vault := t.TempDir()
	note := filepath.Join(vault, "hello.md")
	if err := os.WriteFile(note, []byte("ok"), 0o644); err != nil {
		t.Fatal(err)
	}
	secretDir := filepath.Join(vault, ".hylo")
	if err := os.MkdirAll(secretDir, 0o755); err != nil {
		t.Fatal(err)
	}
	secret := filepath.Join(secretDir, "meta.db")
	if err := os.WriteFile(secret, []byte("secret"), 0o600); err != nil {
		t.Fatal(err)
	}

	fc, _ := axleperm.Preset(axleperm.ModeStandard)
	fc.Path.DenyRead = append(fc.Path.DenyRead, secretDir)
	fc.Path.DenyWrite = append(fc.Path.DenyWrite, secretDir)
	eng, err := fc.BuildEngine(vault)
	if err != nil {
		t.Fatalf("BuildEngine: %v", err)
	}

	fs := workspace.NewLocalFS(vault).WithPathGuard(eng.PathGuard())
	if _, err := fs.ReadFile("hello.md"); err != nil {
		t.Fatalf("note read: %v", err)
	}
	if _, err := fs.ReadFile(".hylo/meta.db"); err == nil {
		t.Fatal("expected .hylo read to fail")
	}
	if err := fs.WriteFile(".hylo/meta.db", []byte("x"), 0o600); err == nil {
		t.Fatal("expected .hylo write to fail")
	}

	if _, err := fs.Stat(".hylo/meta.db"); err == nil {
		t.Fatal("expected .hylo stat to fail")
	}
	if _, err := fs.Resolve(".hylo/meta.db"); err == nil {
		t.Fatal("expected .hylo resolve to fail")
	}
}
