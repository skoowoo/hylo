package storage

import (
	"context"
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"github.com/hardhacker/hylo/internal/plugin"
)

// A note written right after its directory is made lands before the watch on the
// directory does; it still has to be indexed and announced.
func TestWatcherCatchesNotesInANewDirectory(t *testing.T) {
	v := newTestVault(t)
	var mu sync.Mutex
	seen := map[string]bool{}
	v.SetEventHook(func(e plugin.Event) {
		if e.Type == plugin.EventFSCreate {
			mu.Lock()
			seen[e.Path] = true
			mu.Unlock()
		}
	})
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if err := v.StartWatcher(ctx, slog.New(slog.NewTextHandler(io.Discard, nil))); err != nil {
		t.Fatal(err)
	}

	dir := filepath.Join(v.Root(), "Travel", "Japan")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "kyoto.md"), []byte("# Kyoto\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		mu.Lock()
		ok := seen["/Travel/Japan/kyoto.md"]
		mu.Unlock()
		if ok {
			if _, err := v.StatNote(Path("/Travel/Japan/kyoto.md")); err != nil {
				t.Fatalf("announced but not indexed: %v", err)
			}
			return
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatal("no fs_create for a note written into a new directory")
}

func TestWatcherRegistersExternalShortsWithShortKind(t *testing.T) {
	v := newTestVault(t)
	var mu sync.Mutex
	seen := map[string]bool{}
	v.SetEventHook(func(e plugin.Event) {
		if e.Type == plugin.EventFSCreate {
			mu.Lock()
			seen[e.Path] = true
			mu.Unlock()
		}
	})
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if err := v.StartWatcher(ctx, slog.New(slog.NewTextHandler(io.Discard, nil))); err != nil {
		t.Fatal(err)
	}

	shortsDir := filepath.Join(v.Root(), "_shorts")
	if err := os.MkdirAll(shortsDir, 0o755); err != nil {
		t.Fatal(err)
	}
	files := map[string]string{
		"2026-12-30.md": "---\nkind: short\ndate: 2026-12-30\n---\n\n###### Short Note: 2026-12-30 02:11:35\n\nfrom git\n",
		"2026-05-18.md": "## Short Note: 2026-05-18 10:46:02\n\nlegacy from git\n",
	}
	for name, body := range files {
		if err := os.WriteFile(filepath.Join(shortsDir, name), []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}

	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		mu.Lock()
		ready := seen["/_shorts/2026-12-30.md"] && seen["/_shorts/2026-05-18.md"]
		mu.Unlock()
		if ready {
			for name := range files {
				n, err := v.StatNote(Path("/_shorts/" + name))
				if err != nil {
					t.Fatalf("stat %s: %v", name, err)
				}
				if n.Kind != KindShort {
					t.Fatalf("%s kind = %q, want %q", name, n.Kind, KindShort)
				}
			}
			entries, err := v.ListShortEntries(ShortListOptions{})
			if err != nil {
				t.Fatal(err)
			}
			if len(entries) != 2 {
				t.Fatalf("ListShortEntries = %d, want 2: %+v", len(entries), entries)
			}
			return
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatal("watcher did not index external short notes")
}
