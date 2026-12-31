package agent

import (
	"testing"

	axleruntime "github.com/skoowoo/axle/runtime"
)

func TestNoteAccessTracker_AxleBuiltinLocations(t *testing.T) {
	tr := NewNoteAccessTracker("/vault", "/vault")

	got := tr.RecordLocations("read", []axleruntime.Location{{Path: "/vault/journal/april.md", Action: "read"}})
	assertPaths(t, got, []NoteAccess{{Path: "/journal/april.md", Action: NoteActionRead, Tool: "read"}})

	// A later edit on the same note upgrades it from read to write and reports it again.
	got = tr.RecordLocations("edit", []axleruntime.Location{{Path: "/vault/journal/april.md", Action: "write"}})
	assertPaths(t, got, []NoteAccess{{Path: "/journal/april.md", Action: NoteActionWrite, Tool: "edit"}})

	// A repeat read of an already-upgraded path is not reported again.
	if got := tr.RecordLocations("read", []axleruntime.Location{{Path: "/vault/journal/april.md", Action: "read"}}); len(got) != 0 {
		t.Fatalf("expected no new entries for repeat read, got %+v", got)
	}
	if entries := tr.Entries(); len(entries) != 1 || entries[0].Action != NoteActionWrite {
		t.Fatalf("expected a single upgraded entry, got %+v", entries)
	}
}

func TestNoteAccessTracker_RelativeAndHyloVaultPaths(t *testing.T) {
	tr := NewNoteAccessTracker("/vault/projects", "/vault")

	got := tr.RecordLocations("write", []axleruntime.Location{{Path: "notes/todo.md", Action: "write"}})
	assertPaths(t, got, []NoteAccess{{Path: "/projects/notes/todo.md", Action: NoteActionWrite, Tool: "write"}})

	got = tr.RecordLocations("hylo_read", []axleruntime.Location{{Path: "/journal/today.md", Action: "read"}})
	assertPaths(t, got, []NoteAccess{{Path: "/journal/today.md", Action: NoteActionRead, Tool: "hylo_read"}})
}

func TestNoteAccessTracker_RejectsOutsideVaultNonMarkdownAndGlobs(t *testing.T) {
	tr := NewNoteAccessTracker("/vault", "/vault")

	cases := []struct {
		tool string
		path string
	}{
		{"read", "/etc/passwd.md"},
		{"read", "/vault/.hylo/meta.db"},
		{"read", "/vault/.hylo/uploads/x.md"},
		{"read", "/vault/image.png"},
		{"read", "*.md"},
		{"read", "/vault/**/*.md"},
		{"hylo_read", "/.hylo/x.md"},
		{"hylo_read", "/notes/a.txt"},
	}
	for _, c := range cases {
		if got := tr.RecordLocations(c.tool, []axleruntime.Location{{Path: c.path, Action: "read"}}); len(got) != 0 {
			t.Fatalf("expected rejection for %s %q, got %+v", c.tool, c.path, got)
		}
	}
	if len(tr.Entries()) != 0 {
		t.Fatalf("expected no entries, got %+v", tr.Entries())
	}
}

func assertPaths(t *testing.T, got, want []NoteAccess) {
	t.Helper()
	if len(got) != len(want) {
		t.Fatalf("length mismatch: got %+v, want %+v", got, want)
	}
	for i := range got {
		if got[i].Path != want[i].Path || got[i].Action != want[i].Action || got[i].Tool != want[i].Tool {
			t.Fatalf("entry %d mismatch: got %+v, want %+v", i, got[i], want[i])
		}
	}
}
