package agent

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/skoowoo/axle/sandbox"
)

func TestDenyDirsBlocksPrivateTree(t *testing.T) {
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

	fs := sandbox.DenyDirs(sandbox.NewLocalFS(vault), secretDir)
	if _, err := fs.ReadFile("hello.md"); err != nil {
		t.Fatalf("note read: %v", err)
	}
	if _, err := fs.ReadFile(".hylo/meta.db"); err == nil {
		t.Fatal("expected .hylo read to fail")
	}
	if err := fs.WriteFile(".hylo/meta.db", []byte("x"), 0o600); err == nil {
		t.Fatal("expected .hylo write to fail")
	}

	var seen []string
	if err := fs.Walk("", func(path string, isDir bool) error {
		seen = append(seen, path)
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	for _, p := range seen {
		if filepath.Base(p) == ".hylo" || filepath.Base(filepath.Dir(p)) == ".hylo" {
			t.Fatalf("walk leaked private path %s", p)
		}
	}
}
