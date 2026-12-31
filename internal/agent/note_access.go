package agent

import (
	"path"
	"path/filepath"
	"strings"
	"time"

	axleruntime "github.com/skoowoo/axle/runtime"
)

// Note access actions (mirrors mate.NoteAccessEntry.Action; kept independent
// so this package does not need to import mate).
const (
	NoteActionRead  = "read"
	NoteActionWrite = "write"
)

// NoteAccess is one vault note an agent tool call touched, resolved to a
// vault-relative path.
type NoteAccess struct {
	Path   string
	Action string
	Tool   string
	At     time.Time
	Skim   bool
}

// NoteAccessTracker turns deterministic runtime.Location reports from Axle
// built-in tools (read/write/edit) and Hylo native tools (tool.NewResultFunc) into
// a deduplicated list of vault notes touched during one run.
type NoteAccessTracker struct {
	cwd           string
	vaultRoot     string
	vaultRealRoot string
	seen          map[string]int
	order         []NoteAccess
}

// NewNoteAccessTracker constructs a per-run vault note tracker.
func NewNoteAccessTracker(cwd, vaultRoot string) *NoteAccessTracker {
	absRoot := vaultRoot
	if a, err := filepath.Abs(vaultRoot); err == nil {
		absRoot = filepath.Clean(a)
	}
	realRoot := absRoot
	if r, err := filepath.EvalSymlinks(absRoot); err == nil {
		realRoot = filepath.Clean(r)
	}
	return &NoteAccessTracker{
		cwd:           cwd,
		vaultRoot:     absRoot,
		vaultRealRoot: realRoot,
		seen:          make(map[string]int),
	}
}

// Entries returns every note touched so far, in first-seen order.
func (t *NoteAccessTracker) Entries() []NoteAccess { return t.order }

// RecordLocations ingests structured tool result locations and returns newly
// introduced entries or entries upgraded from read to write.
func (t *NoteAccessTracker) RecordLocations(toolName string, locs []axleruntime.Location) []NoteAccess {
	if len(locs) == 0 {
		return nil
	}
	isVaultPath := strings.HasPrefix(toolName, "hylo_")
	var added []NoteAccess
	for _, loc := range locs {
		full := t.resolve(loc.Path, isVaultPath)
		if full == "" {
			continue
		}
		action := NoteActionRead
		if loc.Action == NoteActionWrite {
			action = NoteActionWrite
		}
		if idx, ok := t.seen[full]; ok {
			e := &t.order[idx]
			if e.Action == NoteActionRead && action == NoteActionWrite {
				e.Action = NoteActionWrite
				e.Tool = toolName
				added = append(added, *e)
			}
			continue
		}
		entry := NoteAccess{Path: full, Action: action, Tool: toolName, At: time.Now()}
		t.seen[full] = len(t.order)
		t.order = append(t.order, entry)
		added = append(added, entry)
	}
	return added
}

func (t *NoteAccessTracker) resolve(raw string, isVaultPath bool) string {
	raw = strings.TrimSpace(raw)
	if raw == "" || strings.ContainsAny(raw, "*?") {
		return ""
	}
	if isVaultPath {
		return vaultNotePath(strings.TrimPrefix(path.Clean("/"+raw), "/"))
	}
	abs := raw
	if !filepath.IsAbs(abs) {
		abs = filepath.Join(t.cwd, abs)
	}
	abs = filepath.Clean(abs)
	if rel, err := filepath.Rel(t.vaultRoot, abs); err == nil {
		if p := vaultNotePath(filepath.ToSlash(rel)); p != "" {
			return p
		}
	}
	// Axle LocalFS.Resolve canonicalizes symlinks (e.g. /var -> /private/var on macOS).
	if t.vaultRealRoot != "" && t.vaultRealRoot != t.vaultRoot {
		if rel, err := filepath.Rel(t.vaultRealRoot, abs); err == nil {
			if p := vaultNotePath(filepath.ToSlash(rel)); p != "" {
				return p
			}
		}
	}
	return ""
}

func vaultNotePath(rel string) string {
	if rel == "" || rel == "." || strings.HasPrefix(rel, "..") || strings.HasPrefix(rel, ".hylo/") {
		return ""
	}
	if !strings.EqualFold(path.Ext(rel), ".md") {
		return ""
	}
	return "/" + rel
}
