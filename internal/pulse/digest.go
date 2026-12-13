package pulse

import (
	"fmt"
	"maps"
	"slices"
	"strings"
	"time"

	"github.com/hardhacker/hylo/internal/mate"
	"github.com/hardhacker/hylo/internal/prompt"
)

const (
	digestNotes        = 20
	digestPreviewNotes = 5
	digestPreviewLen   = 180
	digestChat         = 8
	digestRounds       = 8
	digestTopics       = 20
	digestFocusNotes   = 6
	chatWithin         = 48 * time.Hour
	// digestWindow is the furthest back "since then" reaches.
	digestWindow = 24 * time.Hour
	sentWithin   = 72 * time.Hour
	topicWithin  = 7 * 24 * time.Hour
	focusWithin  = 7 * 24 * time.Hour
	excerptLen   = 280
)

// digest is what a round reads: the moment, the agenda, what each lead found
// since the bot last looked and acted (since), and the nudges it may raise,
// in sections the round prompt refers to. last is when the previous round began.
func (p *Pulse) digest(m *mate.Mate, last, since, now time.Time) (string, []liveNudge) {
	s := p.scene(m, since, now)
	sv := p.survey(s)
	var b strings.Builder
	section := func(title string, lines []string, empty string) {
		fmt.Fprintf(&b, "\n## %s\n\n", title)
		if len(lines) == 0 {
			b.WriteString(empty + "\n")
			return
		}
		b.WriteString(strings.Join(lines, "\n") + "\n")
	}

	moment := []string{"- Local time: " + now.Format("Mon 2006-01-02 15:04") + "."}
	if last.IsZero() {
		moment = append(moment, "- This is your first round.")
	} else {
		moment = append(moment, "- Your last round: "+ago(now.Sub(last))+".")
	}
	if t, err := p.store.LastUserMessageAt(m.ID); err == nil && !t.IsZero() {
		moment = append(moment, "- The user last wrote to you "+ago(now.Sub(t))+".")
	}
	_, hours, _ := p.snapshot()
	dayFrom, _, awake := hours.window(now)
	if !awake {
		dayFrom = now.Add(-24 * time.Hour)
	}
	if sentToday, _, err := p.store.PulseSentCount(m.ID, dayFrom); err == nil {
		line := fmt.Sprintf("- Proactive messages sent today: %d/%d.", sentToday, maxSpeaksPerDay)
		if ignored := p.consecutiveIgnored(m.ID, now); ignored >= ignoredBackoffAfter {
			line += fmt.Sprintf(" Last %d got no quick follow-up; keep the bar high.", ignored)
		}
		moment = append(moment, line)
	}
	section("Now", moment, "")
	section("Where the user is", p.whereLines(m.ID, now), "You can't tell: the desktop app hasn't reported lately, and they haven't written from their phone.")

	var agenda []string
	if items, err := p.store.OpenAgenda(m.ID); err == nil {
		for _, it := range items {
			when := "no set time"
			if !it.Due.IsZero() {
				when = "due " + it.Due.Format("2006-01-02 15:04")
				if !it.Due.After(now) {
					when += ", now due"
				}
			}
			agenda = append(agenda, fmt.Sprintf("- `%s` %s (%s)", it.ID, it.Text, when))
		}
	}
	section("Your agenda", agenda, "Empty.")
	if events := p.eventsText(); events != "" {
		section("Upcoming life events (from /_memory/_events.md)", []string{events}, "")
	}

	for _, sec := range sv.sections {
		section(sec.title, sec.lines, sec.empty)
	}
	if len(sv.nudges) > 0 {
		b.WriteString("\n## Nudges you could raise\n")
		for _, n := range sv.nudges {
			fmt.Fprintf(&b, "\n### %s\n\n%s\n\n%s\n", n.name, strings.Join(n.lines, "\n"), prompt.Nudge(n.name))
		}
	}
	section("Recent focus (last 7 days)", p.focusLines(now), "No active notes recorded.")
	section("Your chat lately", p.chatLines(m.ID, now), "No recent messages.")
	section("Your fellow bots", p.botLines(m.ID, s.fellows), "None; you are the user's only bot.")
	section("What you sent on your own lately", p.sentLines(m.ID, now), "Nothing in the last three days.")
	section("Topics already sent or skipped (last 7 days — do not repeat)", p.topicLines(m.ID, now), "None yet.")
	section("Your recent rounds (unverified summaries; check delivery separately)", p.roundLines(m.ID, now), "None yet.")
	return strings.TrimSpace(b.String()), sv.nudges
}

// shortLines quotes new shorts and names edited ones, oldest first.
func shortLines(changed []change) []string {
	var out []string
	for _, c := range changed {
		switch {
		case c.Short == "":
		case c.New:
			out = append(out, fmt.Sprintf("- %s, new (`%s`): %s", c.At.Format("15:04"), c.Short, excerpt(c.Content)))
		default:
			out = append(out, fmt.Sprintf("- %s, edited `%s`", c.At.Format("15:04"), c.Short))
		}
	}
	if len(out) > digestNotes {
		out = append([]string{fmt.Sprintf("- …%d earlier ones left out", len(out)-digestNotes)}, out[len(out)-digestNotes:]...)
	}
	return out
}

// changedLines lists the notes that changed, newest first, each once, with a
// short preview for the most recent edits when a note reader is wired.
func (p *Pulse) changedLines(changed []change) []string {
	type note struct {
		created bool
		at      time.Time
	}
	byPath := map[string]note{}
	for _, c := range changed {
		if c.Short != "" {
			continue
		}
		n := byPath[c.Path]
		n.created = n.created || c.Created
		n.at = c.At
		byPath[c.Path] = n
	}
	paths := make([]string, 0, len(byPath))
	for path := range byPath {
		paths = append(paths, path)
	}
	slices.SortFunc(paths, func(a, b string) int { return byPath[b].at.Compare(byPath[a].at) })
	var out []string
	for i, path := range paths {
		if i == digestNotes {
			out = append(out, fmt.Sprintf("- …and %d more", len(paths)-digestNotes))
			break
		}
		what := "changed"
		if byPath[path].created {
			what = "new"
		}
		line := fmt.Sprintf("- %s: %s, %s", path, what, byPath[path].at.Format("15:04"))
		if i < digestPreviewNotes && p.readNote != nil {
			if preview := notePreview(p.readNote(path)); preview != "" {
				line += " — " + preview
			}
		}
		out = append(out, line)
	}
	return out
}

func stripFrontmatter(raw string) string {
	s := strings.TrimSpace(raw)
	if strings.HasPrefix(s, "---\n") || strings.HasPrefix(s, "---\r\n") {
		if end := strings.Index(s[4:], "\n---"); end >= 0 {
			s = strings.TrimSpace(s[4+end+4:])
		}
	}
	return s
}

func (p *Pulse) eventsText() string {
	if p.readNote == nil {
		return ""
	}
	raw := stripFrontmatter(p.readNote("/_memory/_events.md"))
	if raw == "" {
		return ""
	}
	if r := []rune(raw); len(r) > 1000 {
		return string(r[:1000]) + "…"
	}
	return raw
}

func notePreview(raw string) string {
	return excerptN(stripFrontmatter(raw), digestPreviewLen)
}

func (p *Pulse) chatLines(mateID string, now time.Time) []string {
	_, lines, _, err := p.store.BotChat(mateID, "", digestChat)
	if err != nil {
		return nil
	}
	var out []string
	for _, l := range lines {
		if l.Text == "" && l.Status == "" || now.Sub(l.At) > chatWithin {
			continue
		}
		who := "user"
		switch {
		case l.OnItsOwn:
			who = "you, on your own"
		case l.Role == "assistant":
			who = "you"
		case l.App != "":
			who = "user, from " + appName(l.App)
		}
		if l.Status != "" {
			who += " (" + l.Status + ")"
		}
		text := excerpt(l.Text)
		if text == "" {
			text = "[no output]"
		}
		out = append(out, fmt.Sprintf("- %s, %s: %s", who, l.At.Format("Mon 15:04"), text))
	}
	return out
}

// whereLines supplies reach without making app usage a content lead.
func (p *Pulse) whereLines(mateID string, now time.Time) []string {
	st := p.desk.Now(now)
	var out []string
	switch {
	case !st.Known:
	case st.Present:
		out = append(out, "- At the computer.")
	default:
		out = append(out, "- Away from the computer: locked, idle, or not reporting.")
	}
	if l := p.reach(mateID, st, now).line(now); l != "" {
		out = append(out, l)
	}
	return out
}

// botLines is one line per other enabled bot, including its latest message preview.
func (p *Pulse) botLines(self string, fellows []mate.FellowLatest) []string {
	bots, err := p.store.ListMates()
	if err != nil {
		return nil
	}
	latestByID := make(map[string]mate.FellowLatest, len(fellows))
	for _, fl := range fellows {
		latestByID[fl.MateID] = fl
	}
	var out []string
	for _, b := range bots {
		if b.ID == self || !b.Enabled {
			continue
		}
		line := fmt.Sprintf("- %s (`%s`)", b.Name, b.ID)
		if b.Description != "" {
			line += ", " + excerpt(b.Description)
		}
		var state []string
		if b.Unread > 0 {
			state = append(state, fmt.Sprintf("%d unread", b.Unread))
		}
		if !b.LastActiveAt.IsZero() {
			state = append(state, "last active "+b.LastActiveAt.Format("Mon 15:04"))
		}
		if len(state) > 0 {
			line += ": " + strings.Join(state, ", ")
		}
		if fl, ok := latestByID[b.ID]; ok && fl.Text != "" {
			line += " — latest: " + excerptN(fl.Text, 160)
		}
		out = append(out, line)
	}
	return out
}

func (p *Pulse) focusLines(now time.Time) []string {
	notes, err := p.store.RecentFocusNotes(now.Add(-focusWithin), digestFocusNotes)
	if err != nil {
		return nil
	}
	var out []string
	for _, fn := range notes {
		var parts []string
		if fn.Writes > 0 {
			parts = append(parts, fmt.Sprintf("%d edits", fn.Writes))
		}
		if fn.Reads > 0 {
			parts = append(parts, fmt.Sprintf("%d reads", fn.Reads))
		}
		out = append(out, fmt.Sprintf("- %s (%s, last %s)", fn.Path, strings.Join(parts, ", "), ago(now.Sub(fn.LastAt))))
	}
	return out
}

func (p *Pulse) topicLines(mateID string, now time.Time) []string {
	topics, err := p.store.RecentTopics(mateID, now.Add(-topicWithin), digestTopics)
	if err != nil {
		return nil
	}
	var out []string
	for _, t := range topics {
		status := t.Delivery
		if status == "" {
			status = "in flight"
		} else if status == "silent" {
			status = "skipped by chat"
		}
		if t.Mode != "" {
			status += ", " + t.Mode
		}
		out = append(out, fmt.Sprintf("- %s [%s]: %s", t.At.Format("Mon 15:04"), status, t.Topic))
	}
	return out
}

func (p *Pulse) sentLines(mateID string, now time.Time) []string {
	sent, err := p.store.SentWakes(mateID, now.Add(-sentWithin), now)
	if err != nil {
		return nil
	}
	var out []string
	for _, w := range sent {
		from := "your rounds"
		if w.Event != string(mate.MateEventPulse) {
			from = "a trigger"
			if w.TriggerName != "" {
				from = fmt.Sprintf("trigger %q", w.TriggerName)
			}
		}
		took := "no follow-up"
		switch {
		case w.Replied:
			took = fmt.Sprintf("user wrote %s later: %q", span(w.NextUserAt.Sub(w.At)), excerptN(w.NextUserText, 100))
		case !w.NextUserAt.IsZero():
			took = fmt.Sprintf("no quick reply; user later wrote (%s later): %q", span(w.NextUserAt.Sub(w.At)), excerptN(w.NextUserText, 80))
		case w.ReplyPending:
			took = "sent recently; waiting"
		}
		out = append(out, fmt.Sprintf("- %s, from %s (%s): %s", w.At.Format("Mon 15:04"), from, took, excerpt(w.Text)))
	}
	return out
}

func (p *Pulse) roundLines(mateID string, now time.Time) []string {
	rounds, err := p.store.ListPulses(mateID, digestRounds+1)
	if err != nil {
		return nil
	}
	var out []string
	for _, r := range rounds {
		if r.Decision == "" {
			continue // this one
		}
		line := fmt.Sprintf("- %s, %s", ago(now.Sub(r.At)), r.Decision)
		switch r.Decision {
		case mate.PulseSilent:
			line += ": " + excerpt(r.Summary)
		case mate.PulseSpeak:
			line += ": " + excerpt(r.Brief)
			if len(r.Nudged) > 0 {
				line += " (nudged " + strings.Join(slices.Sorted(maps.Keys(r.Nudged)), ", ") + ")"
			}
			if r.Delivery != "" {
				line += " → " + r.Delivery
			}
		}
		out = append(out, line)
	}
	return out
}

func excerpt(s string) string { return excerptN(s, excerptLen) }

func excerptN(s string, maxLen int) string {
	s = strings.Join(strings.Fields(s), " ")
	if r := []rune(s); len(r) > maxLen {
		return string(r[:maxLen]) + "…"
	}
	return s
}

func ago(d time.Duration) string {
	switch {
	case d < time.Minute:
		return "just now"
	case d < time.Hour:
		return fmt.Sprintf("%dm ago", int(d.Minutes()))
	case d < 48*time.Hour:
		return fmt.Sprintf("%dh %dm ago", int(d.Hours()), int(d.Minutes())%60)
	}
	return fmt.Sprintf("%d days ago", int(d.Hours()/24))
}
