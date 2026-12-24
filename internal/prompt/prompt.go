// Package prompt owns every prompt Hylo hands an agent. The texts under text/
// are grouped by what they do: system (the layered system prompt), setup
// (the install hello and the first chat), proactive (a round the bot starts
// on its own) and trigger (built-in trigger tasks, and the wake envelope
// around one).
package prompt

import (
	"path/filepath"
	"strings"
)

// Kind is where a run comes from; sections use it to decide whether they apply.
type Kind int

const (
	// Chat is a user-initiated turn.
	Chat Kind = iota
	// OneShot is an internal single-shot ask, like the setup hello: its
	// message is self-contained and must not read the vault or use tools.
	OneShot
	// Round is an independent background inspection.
	Round
	// Wake delivers background work in the shared chat session.
	Wake
)

// Run is everything the system prompt depends on. Callers gather it; sections
// stay pure functions of it.
type Run struct {
	Kind Kind
	// Bot is a specialist's role, or the main bot's additional preferences.
	Bot string
	// Main is set for the main bot, the user's one entry point.
	Main bool
	// MCP is set when Hylo's vault tools are injected into this run.
	MCP bool
	// Agenda is set when the bot's own rounds are on, so a due agenda item wakes it.
	Agenda bool
	// Apps are the user's connected outside apps this bot has on.
	Apps  []App
	Intro *Intro
}

// App is a connected app (internal/apps): through its skill, or else through
// the apps_* tools.
type App struct {
	ID, Name, About string
	Guidance        string
	Skill           string
}

// Section is one layer of the system prompt.
type Section struct {
	ID      string
	Applies func(Run) bool
	Text    func(Run) string
}

// Part is a rendered section.
type Part struct {
	ID   string
	Text string
}

const divider = "\n\n---\n\n"

// Parts renders the sections that apply to r, in order.
func Parts(r Run) []Part {
	var out []Part
	for _, s := range sections {
		if s.Applies != nil && !s.Applies(r) {
			continue
		}
		t := strings.TrimSpace(s.Text(r))
		if t != "" {
			out = append(out, Part{s.ID, t})
		}
	}
	return out
}

// System is the full system prompt for r.
func System(r Run) string {
	parts := Parts(r)
	texts := make([]string, len(parts))
	for i, p := range parts {
		texts[i] = p.Text
	}
	return strings.Join(texts, divider)
}

// SystemInstructions is the stable system prompt for a run. It belongs in
// Axle's cached StaticPrefix, not in the per-turn reminder.
func SystemInstructions(system string) string {
	t := strings.TrimSpace(system)
	if t == "" {
		return ""
	}
	return "# Instructions\n\n" + t
}

// TurnContext is the per-run working-directory reminder. Paths change by bot
// and vault, so this stays out of the cached system prompt.
func TurnContext(cwd, dir string) string {
	var sb strings.Builder
	sb.WriteString("Your working directory: ")
	sb.WriteString(cwd)
	if dir == "/" {
		sb.WriteString(" (the vault root)")
	} else {
		// Skills run shell commands from the root, which a bot's own folder isn't.
		root := strings.TrimSuffix(cwd, filepath.FromSlash(dir))
		sb.WriteString(" (vault path " + dir + "; the vault root is " + root + ")")
	}
	return sb.String()
}

// Instructions includes both filesystem and vault paths, which use different roots.
func Instructions(system, cwd, dir string) string {
	var sb strings.Builder
	if t := SystemInstructions(system); t != "" {
		sb.WriteString(t)
		sb.WriteString("\n\n---\n\n")
	}
	sb.WriteString(TurnContext(cwd, dir))
	sb.WriteString("\n\n")
	return sb.String()
}
