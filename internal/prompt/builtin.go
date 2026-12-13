package prompt

import (
	"fmt"
	"strings"
)

// HyloBot is the main bot's built-in role, independent of its stored preferences.
var HyloBot = load("system/bot_hylo")

// SupersededMain removes stored defaults now supplied by the main section.
var SupersededMain = map[string]string{
	HyloBot:                    "",
	load("legacy/bot_hylo_v1"): "",
}

// SilentReply is what a woken bot answers when it has nothing worth sending;
// the turn then leaves the chat.
const SilentReply = "[silent]"

// IsSilent reports whether a wake's reply is SilentReply. Agents often narrate
// before it, and that narration is all the reply holds.
func IsSilent(reply string) bool {
	return strings.HasSuffix(strings.TrimSpace(reply), SilentReply)
}

var wakeTmpl = parse("trigger/wake")

// WakeRequest is what the agent reads for a wake: who started the turn, how
// its reply reaches the user, and the task. reason names the source, e.g.
// `Your trigger "Memory" (daily 01:05)`.
func WakeRequest(reason, task string) string {
	return execute(wakeTmpl, struct{ Reason, Task string }{reason, task})
}

var pulseTmpl = parse("proactive/pulse")

// PulseRound is what the agent reads for one of its own rounds: why it woke
// and the digest of what changed. Its reply is SilentReply or a brief.
func PulseRound(why, digest string) string {
	return execute(pulseTmpl, struct{ Why, Digest string }{why, digest})
}

var pulseWakeTmpl = parse("proactive/pulse_wake")

// PulseWake carries a round's brief into the bot's chat. A round that wrote
// notes must say so, so its chat turn may not stay silent. mode names the
// proactive stance (companion, help, radar, sparring). phone: the reply lands
// on the user's phone as a notification. nudge: the brief raises a nudge,
// which asks something of the user.
func PulseWake(brief, mode string, wrote []string, phone, nudge bool) string {
	return execute(pulseWakeTmpl, struct {
		Brief, Mode, Wrote string
		Phone, Nudge       bool
	}{brief, mode, quoted(wrote), phone, nudge})
}

// Nudge is how a round raises nudge name (internal/pulse), from text/proactive/nudge_<name>.md.
func Nudge(name string) string { return load("proactive/nudge_" + name) }

// Trigger templates of the Hylo bot.
var (
	TriggerCompile = load("trigger/compile")
	TriggerCurate  = load("trigger/curate")
	TriggerMemory  = load("trigger/memory")
)

// Trigger templates of the Recall bot. Setup quotes the weekly and random ones
// word for word. The short-note one stays for bots that already have it.
var (
	TriggerRecallShort  = load("trigger/recall_short")
	TriggerRecallWeekly = load("trigger/recall_weekly")
	TriggerRecallRandom = load("trigger/recall_random")
)

// Superseded maps former texts of the built-in trigger prompts to the current
// ones. Bots keep their own copy of a trigger's prompt, so one still holding a
// former text word for word is moved to the new text; edited ones stay.
var Superseded = map[string]string{
	"Please update my personal memory from my recent notes.":                                                       TriggerMemory,
	"Use the hylo-memory skill to update my personal memory from recent notes and conversations with all my bots.": TriggerMemory,
	"Use the hylo-curate-knowledge skill to curate one batch of my knowledge base: trim repetition, merge duplicate units and delete units without independent collection value. Keep original notes unchanged.": TriggerCurate,
	"Use the hylo-recall skill for a random look back: a few things from my history that I have likely forgotten.": TriggerRecallRandom,
	"Use the hylo-recall skill to bring back a few worthwhile passages I may have forgotten from across my whole history, avoiding recent repeats. Let the original words lead, with source links and only brief introductions.": TriggerRecallRandom,
	"Use the hylo-recall skill to review everything I wrote this past week.":                                                                                                                                                   TriggerRecallWeekly,
	"Use the hylo-recall skill to reflect on this short note of mine against everything I've written before.\n\nIf my notes give you nothing worth saying about it, reply with exactly `[silent]` and nothing else.\n\nShort note content: `{Content}`": TriggerRecallShort,
	"Use the hylo-recall skill to find what in my knowledge base backs up or pushes against this short note of mine.\n\nIf nothing in my notes is related or in conflict, reply with exactly `[silent]` and nothing else.\n\nShort note content: `{Content}`":                                                                                                                                                                                      TriggerRecallShort,
	"Compile note `{Path}` into structured knowledge under `/_knowledge`. Steps:\n\n1. Use the `hylo-compile-note` skill to compile the note\n2. Once compiled, use the `hylo-index-knowledge` skill to create or update the index\n3. Finally, if the `humanizer` skill is available, use it to polish the wording of the newly generated knowledge unit(s) — you must preserve the `frontmatter`, `link`, `wiki link`, and paragraph structure.": TriggerCompile,
	"Use the hylo-recall skill to compare this short note of mine with my knowledge base — anything that backs it up or pushes against it?\n\nIf nothing in my notes is related or in conflict, reply with exactly `[silent]` and nothing else.\n\nShort note content: `{Content}`":                                                                                                                                                                TriggerRecallShort,
	"Use the hylo-recap skill to cross-check this short note against my knowledge base — anything related or conflicting?\n\nShort note content: `{Content}`":                                                                                                                                                                                                                                                                                      TriggerRecallShort,
	"Use the hylo-recall skill to cross-check this short note against my knowledge base — anything related or conflicting?\n\nShort note content: `{Content}`":                                                                                                                                                                                                                                                                                     TriggerRecallShort,
}

var helloTmpl = parse("setup/hello")

// Hello scenes: what the first words should do for someone in that spot.
const (
	// HelloSeen shows we read their notes, from one detail only a reader knows.
	HelloSeen = "seen"
	// HelloObsidian is for someone who keeps an Obsidian vault but started
	// Hylo on an empty folder, likely trying it before trusting it.
	HelloObsidian = "obsidian"
	// HelloOtherApp is for an empty vault whose notes likely live in another app.
	HelloOtherApp = "other-app"
	// HelloFresh is for someone with no notes anywhere we can see.
	HelloFresh = "fresh"
)

// Hello is a glimpse of the user's notes and note apps for the agent's first words.
type Hello struct {
	Vault    string
	Notes    int
	Obsidian bool // the vault is also an Obsidian vault
	Folders  []string
	Recent   []HelloNote
	Older    []HelloNote
	// WritingTime names when they usually write, e.g. "late at night"; empty when unclear.
	WritingTime string
	// OtherVaults are Obsidian vaults they didn't pick.
	OtherVaults []HelloVault
	NoteApps    []string
	Lang        string
	Now         string
}

type HelloNote struct {
	Title   string
	Excerpt string
	Age     string // e.g. "3 days ago"
}

type HelloVault struct {
	Name       string
	LastOpened string // e.g. "opened yesterday"; may be empty
}

// Scene picks what the first words should do; it's a fact about the user, not a guess for the agent.
func (h Hello) Scene() string {
	switch {
	case h.Notes > 0:
		return HelloSeen
	case len(h.OtherVaults) > 0:
		return HelloObsidian
	case len(h.NoteApps) > 0:
		return HelloOtherApp
	}
	return HelloFresh
}

// HelloMessage asks for the agent's first words, something only an AI that
// sees these notes, or this user's setup, could say.
func HelloMessage(h Hello) string {
	var known []string
	if h.Now != "" {
		known = append(known, fmt.Sprintf("- Their local time: %s.", h.Now))
	}
	if h.Notes == 0 {
		known = append(known, fmt.Sprintf("- The notes folder they gave Hylo, %q, is brand new and empty.", h.Vault))
	} else {
		plural := "notes"
		if h.Notes == 1 {
			plural = "note"
		}
		line := fmt.Sprintf("- The notes folder they gave Hylo, %q, holds %d %s", h.Vault, h.Notes, plural)
		if h.Obsidian {
			line += "; it is also their Obsidian vault"
		}
		if len(h.Folders) > 0 {
			line += ", mostly in " + quoted(h.Folders)
		}
		known = append(known, line+".")
		if len(h.Recent) > 0 {
			known = append(known, "- Most recently edited:"+notes(h.Recent))
		}
		if len(h.Older) > 0 {
			known = append(known, "- Some older notes:"+notes(h.Older))
		}
		if h.WritingTime != "" {
			known = append(known, "- They mostly write "+h.WritingTime+".")
		}
	}
	if len(h.OtherVaults) > 0 {
		var vs []string
		for _, v := range h.OtherVaults {
			if v.LastOpened != "" {
				vs = append(vs, fmt.Sprintf("%q (%s)", v.Name, v.LastOpened))
			} else {
				vs = append(vs, fmt.Sprintf("%q", v.Name))
			}
		}
		known = append(known, "- Obsidian vaults they have but didn't give Hylo: "+strings.Join(vs, ", ")+".")
	}
	if len(h.NoteApps) > 0 {
		known = append(known, "- Note apps installed on this computer: "+strings.Join(h.NoteApps, ", ")+".")
	}
	lang := h.Lang
	if lang == "" {
		lang = "English"
	}
	return execute(helloTmpl, struct{ Known, Scene, Lang string }{strings.Join(known, "\n"), h.Scene(), lang})
}

func notes(ns []HelloNote) string {
	var sb strings.Builder
	for _, n := range ns {
		fmt.Fprintf(&sb, "\n  - %q", n.Title)
		if n.Age != "" {
			sb.WriteString(", " + n.Age)
		}
		if n.Excerpt != "" {
			fmt.Fprintf(&sb, ": %q", n.Excerpt)
		}
	}
	return sb.String()
}

func quoted(items []string) string {
	q := make([]string, len(items))
	for i, s := range items {
		q[i] = fmt.Sprintf("%q", s)
	}
	return strings.Join(q, ", ")
}
