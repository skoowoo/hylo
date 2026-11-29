package storage

import (
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"
)

// Task is an unchecked task item in a note.
type Task struct {
	Path    string    `json:"path"`
	Line    int       `json:"line"` // 1-based
	Text    string    `json:"text"`
	Updated time.Time `json:"updated"` // when its note last changed
}

var openTaskLine = regexp.MustCompile(`^\s*(?:[-*+]|\d+[.)])\s+\[ \]\s+(\S.*)$`)

// OpenTasks lists the unchecked tasks in notes and shorts last changed
// within [from, to), the most recently changed notes first. Knowledge,
// indexes and system folders are left out: they aren't the user's to-dos.
func (g *Vault) OpenTasks(from, to time.Time) ([]Task, error) {
	tasks, _, err := g.OpenTasksLimit(from, to, 0)
	return tasks, err
}

// OpenTasksLimit is like OpenTasks, stopping disk reads once limit tasks are
// collected (limit <= 0 means no cap) while still returning the total open
// task count across matching notes via the cached preview counts.
func (g *Vault) OpenTasksLimit(from, to time.Time, limit int) ([]Task, int, error) {
	rows, err := g.db.Query(`
		SELECT dir, name, kind, updated_at,
		       COALESCE(json_extract(preview, '$.todo_total'), 0) - COALESCE(json_extract(preview, '$.todo_done'), 0)
		FROM notes
		WHERE updated_at >= ? AND updated_at < ?
		  AND (preview = '{}' OR COALESCE(json_extract(preview, '$.todo_total'), 0) > COALESCE(json_extract(preview, '$.todo_done'), 0))
		ORDER BY updated_at DESC`,
		from.UnixNano(), to.UnixNano())
	if err != nil {
		return nil, 0, fmt.Errorf("storage: open tasks: %w", err)
	}
	type cand struct {
		path    Path
		updated time.Time
		estOpen int
	}
	var cands []cand
	for rows.Next() {
		var dir, name, kind string
		var ns int64
		var estOpen int
		if err := rows.Scan(&dir, &name, &kind, &ns, &estOpen); err != nil {
			rows.Close()
			return nil, 0, fmt.Errorf("storage: open tasks: %w", err)
		}
		switch Kind(kind) {
		case KindKnowledge, KindIndex:
			continue
		case KindShort:
		default:
			if skipSampleDir(dir) {
				continue
			}
		}
		if p, ok := ParsePath(JoinPath(dir, name)); ok {
			cands = append(cands, cand{p, time.Unix(0, ns), estOpen})
		}
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, 0, fmt.Errorf("storage: open tasks: %w", err)
	}

	var out []Task
	total := 0
	for _, c := range cands {
		if limit > 0 && len(out) >= limit {
			if c.estOpen > 0 {
				total += c.estOpen
			}
			continue
		}
		g.mu.RLock()
		raw, err := g.readNoteLocked(c.path)
		g.mu.RUnlock()
		if err != nil || !strings.Contains(string(raw), "[ ]") {
			continue
		}
		found := openTasks(string(raw))
		total += len(found)
		for _, t := range found {
			if limit > 0 && len(out) >= limit {
				break
			}
			t.Path, t.Updated = c.path.String(), c.updated
			out = append(out, t)
		}
	}
	return out, total, nil
}

func openTasks(md string) []Task {
	var out []Task
	fence := ""
	for i, line := range strings.Split(md, "\n") {
		trim := strings.TrimSpace(line)
		if fence != "" {
			if strings.HasPrefix(trim, fence) {
				fence = ""
			}
			continue
		}
		if i := slices.IndexFunc([]string{"```", "~~~"}, func(f string) bool { return strings.HasPrefix(trim, f) }); i >= 0 {
			fence = trim[:3]
			continue
		}
		if m := openTaskLine.FindStringSubmatch(line); m != nil {
			out = append(out, Task{Line: i + 1, Text: strings.TrimSpace(m[1])})
		}
	}
	return out
}
