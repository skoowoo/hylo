package agent

import (
	"encoding/json"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"time"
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
	// Skim marks a read that only listed, searched or counted the note: it
	// shows on the run's card but is not reading the note.
	Skim bool
}

// KnownNotes names, as vault paths, the notes a call touches for Hylo's own
// tools and CLI; ok is false for Axle's built-in filesystem/bash tools.
type KnownNotes interface {
	Tool(name string, input map[string]any) ([]NoteAccess, bool)
	Command(args []string) ([]NoteAccess, bool)
}

// NoteAccessTracker turns Axle tool_use events into a deduplicated list of
// vault notes touched during one run.
type NoteAccessTracker struct {
	cwd       string
	vaultRoot string
	known     KnownNotes
	seen      map[string]int
	order     []NoteAccess
}

// known may be nil: only Axle's built-in tools are tracked.
func NewNoteAccessTracker(cwd, vaultRoot string, known KnownNotes) *NoteAccessTracker {
	return &NoteAccessTracker{cwd: cwd, vaultRoot: vaultRoot, known: known, seen: make(map[string]int)}
}

// Entries returns every note touched so far, in first-seen order.
func (t *NoteAccessTracker) Entries() []NoteAccess { return t.order }

// Feed inspects one relayed agent event and returns newly introduced entries
// or entries upgraded from read to write.
func (t *NoteAccessTracker) Feed(m map[string]any) []NoteAccess {
	if typ, _ := m["type"].(string); typ != "tool_use" {
		return nil
	}
	name, _ := m["name"].(string)
	var added []NoteAccess
	for _, c := range extractNoteCandidates(name, m["input"], t.known) {
		full := t.resolve(c)
		if full == "" {
			continue
		}
		if idx, ok := t.seen[full]; ok {
			e := &t.order[idx]
			if !c.skim {
				e.Skim = false
			}
			if e.Action == NoteActionRead && c.action == NoteActionWrite {
				e.Action = NoteActionWrite
				e.Tool = name
				added = append(added, *e)
			}
			continue
		}
		entry := NoteAccess{Path: full, Action: c.action, Tool: name, At: time.Now(), Skim: c.skim}
		t.seen[full] = len(t.order)
		t.order = append(t.order, entry)
		added = append(added, entry)
	}
	return added
}

// resolve maps a path argument (vault path, or filesystem path relative to cwd)
// to a vault-relative note path ("/journal/april.md"), or "" if outside the vault
// or not a markdown note.
func (t *NoteAccessTracker) resolve(c noteCandidate) string {
	raw := strings.TrimSpace(c.path)
	if raw == "" || strings.ContainsAny(raw, "*?") {
		return ""
	}
	if c.vault {
		return vaultNotePath(strings.TrimPrefix(path.Clean("/"+raw), "/"))
	}
	abs := raw
	if !filepath.IsAbs(abs) {
		abs = filepath.Join(t.cwd, abs)
	}
	abs = filepath.Clean(abs)
	rootAbs, err := filepath.Abs(t.vaultRoot)
	if err != nil {
		return ""
	}
	rel, err := filepath.Rel(rootAbs, abs)
	if err != nil {
		return ""
	}
	return vaultNotePath(filepath.ToSlash(rel))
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

type noteCandidate struct {
	path   string
	action string
	vault  bool // path is already vault-absolute, not a filesystem path
	skim   bool // a read that is a NoteAccess.Skim
}

func knownCandidates(accs []NoteAccess) []noteCandidate {
	out := make([]noteCandidate, 0, len(accs))
	for _, a := range accs {
		out = append(out, noteCandidate{path: a.Path, action: a.Action, vault: true})
	}
	return out
}

// extractNoteCandidates resolves notes touched by Hylo's own tools or Axle's
// six built-in tools (read, write, edit, glob, grep, bash).
func extractNoteCandidates(name string, input any, known KnownNotes) []noteCandidate {
	inputMap, _ := input.(map[string]any)
	if inputMap == nil {
		if s, ok := input.(string); ok && s != "" {
			var parsed map[string]any
			if json.Unmarshal([]byte(s), &parsed) == nil {
				inputMap = parsed
			}
		}
	}
	if inputMap == nil {
		return nil
	}
	if known != nil {
		if accs, ok := known.Tool(name, inputMap); ok {
			return knownCandidates(accs)
		}
	}

	switch name {
	case "read":
		if p := toString(inputMap["path"]); p != "" {
			return []noteCandidate{{path: p, action: NoteActionRead}}
		}
	case "write", "edit":
		if p := toString(inputMap["path"]); p != "" {
			return []noteCandidate{{path: p, action: NoteActionWrite}}
		}
	case "glob", "grep":
		if p := toString(inputMap["path"]); p != "" {
			return []noteCandidate{{path: p, action: NoteActionRead, skim: true}}
		}
	case "bash":
		if cmd := toString(inputMap["command"]); cmd != "" {
			return extractNotesFromShellCommand(cmd, known)
		}
	}
	return nil
}

var (
	mdTokenRe        = regexp.MustCompile(`'([^']*\.md)'|"([^"]*\.md)"|(\S*\.md)`)
	shellWriteVerbRe = regexp.MustCompile(`^(mv|rm|tee|mkdir|touch)$`)
	shellReadVerbRe  = regexp.MustCompile(`^(cat|less|more|head|tail|grep|rg|find|ls|awk|wc|nl|sort|cut|stat)$`)
	shellSkimVerbRe  = regexp.MustCompile(`^(grep|rg|find|ls|wc|stat)$`)
	sedInPlaceRe     = regexp.MustCompile(`^(-[a-zA-Z]*i[a-zA-Z]*|--in-place.*)$`)
	// A real output redirect: `>` / `>>` / `2>` with a target.
	shellRedirectRe = regexp.MustCompile(`(?:^|\s)(?:[0-9]|&)?>>?\s*("[^"]*"|'[^']*'|[^\s&=>]\S*)`)
)

func extractNotesFromShellCommand(cmd string, known KnownNotes) []noteCandidate {
	var out []noteCandidate
	for _, c := range splitShell(cmd) {
		part, fields := c.raw, c.words
		if len(fields) == 0 {
			continue
		}
		verb := fields[0]
		if path.Base(verb) == "hylo" {
			if known != nil {
				if accs, ok := known.Command(fields[1:]); ok {
					out = append(out, knownCandidates(accs)...)
				}
			}
			continue
		}
		targets := map[string]bool{}
		for _, m := range shellRedirectRe.FindAllStringSubmatch(part, -1) {
			if t := strings.Trim(m[1], `"'`); t != "/dev/null" {
				targets[t] = true
			}
		}
		verbAction := ""
		switch {
		case shellReadVerbRe.MatchString(verb):
			verbAction = NoteActionRead
		case verb == "sed":
			verbAction = NoteActionRead
			for _, f := range fields[1:] {
				if sedInPlaceRe.MatchString(f) {
					verbAction = NoteActionWrite
				}
			}
		case shellWriteVerbRe.MatchString(verb), verb == "cp":
			verbAction = NoteActionWrite
		}
		var paths []string
		for _, m := range mdTokenRe.FindAllStringSubmatch(part, -1) {
			if p := firstNonEmpty(m[1], m[2], m[3]); p != "" {
				paths = append(paths, p)
			}
		}
		for i, p := range paths {
			action := verbAction
			switch {
			case targets[p]:
				action = NoteActionWrite
			case verb == "cp":
				action = NoteActionRead
				if i == len(paths)-1 {
					action = NoteActionWrite
				}
			}
			if action != "" {
				out = append(out, noteCandidate{path: p, action: action, skim: action == NoteActionRead && shellSkimVerbRe.MatchString(verb)})
			}
		}
	}
	return out
}

type shellCommand struct {
	raw   string
	words []string
}

func splitShell(cmd string) []shellCommand {
	var out []shellCommand
	var words []string
	var word strings.Builder
	inWord, quote, start := false, rune(0), 0
	endWord := func() {
		if inWord {
			words = append(words, word.String())
			word.Reset()
			inWord = false
		}
	}
	endCommand := func(end int) {
		endWord()
		if len(words) > 0 {
			out = append(out, shellCommand{raw: cmd[start:end], words: words})
		}
		words = nil
	}
	escaped := false
	for i, r := range cmd {
		switch {
		case escaped:
			word.WriteRune(r)
			escaped = false
		case r == '\\' && quote != '\'':
			inWord, escaped = true, true
		case quote != 0:
			if r == quote {
				quote = 0
			} else {
				word.WriteRune(r)
			}
		case r == '\'' || r == '"':
			inWord, quote = true, r
		case r == ';' || r == '&' || r == '|':
			endCommand(i)
			start = i + 1
		case r == ' ' || r == '\t' || r == '\n':
			endWord()
		default:
			inWord = true
			word.WriteRune(r)
		}
	}
	endCommand(len(cmd))
	return out
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if v != "" {
			return v
		}
	}
	return ""
}

func toString(v any) string {
	if s, ok := v.(string); ok {
		return s
	}
	return ""
}
