package view

import (
	"fmt"
	"html/template"
	"math/rand/v2"
	"net/http"
	"path"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/hardhacker/hylo/internal/mate"
	"github.com/hardhacker/hylo/internal/storage"
	"github.com/hardhacker/hylo/internal/util"
)

const (
	overviewTaskMax       = 30
	overviewTaskCollapsed = 6
	overviewPinnedMax     = 4
	overviewAgendaMax     = 6
	overviewShortsDeckMax = 3
	overviewPulseFetchMax = 60
	overviewShortsDir     = "/_shorts"
)

var (
	reWikiEmbed = regexp.MustCompile(`!\[\[[^\]]*\]\]`)
	reMdImage   = regexp.MustCompile(`!\[[^\]]*\]\([^)]*\)`)
)

type overviewData struct {
	// Masthead
	DateHeading string
	Subtitle    string

	// Attention & AI
	Tasks         []overviewTask
	TaskTotal     int
	TaskCollapsed int
	MainBot       *overviewBot
	Bots          []overviewBot
	PulseWave     overviewPulseWave
	Agendas       []overviewAgenda
	ShortsDeck    []overviewShortCard

	// Pulse & vault
	Activity *activityMap
	Vault    overviewVault

	// Resume & stream
	Pinned         []noteItem
	Count          int
	Filter         *activityFilter
	ActivityGroups []activityDayGroup
	Items          []noteItem
	Empty          emptyState
	StreamHeading  string
	StreamMeta     string
}

type overviewTask struct {
	Path       string
	Title      string
	Text       string
	IsShort    bool
	Pinned     bool
	CanCompile bool
}

type overviewBot struct {
	ID         string
	Name       string
	Unread     int
	Running    bool
	StatusText string
}

type overviewPulseWave struct {
	BasePath    string // full 24h waveform SVG path (viewBox 0 0 320 56)
	SpokePaths  []string
	Points      []overviewPulsePoint
	Ticks       []string // 4 axis labels: -24h, -16h, -8h, Now
	WakeCount   int
	SpokeCount  int
	SummaryText string
	DefaultRead string // resting readout line under the waveform
}

type overviewPulsePoint struct {
	BotID string
	Kind  string  // "spoke" | "silent" | "failed"
	XPct  float64 // 0–100
	YPct  float64 // 0–100
	Label string  // e.g. "11:20 · Hylo · Spoke — ..."
}

type overviewAgenda struct {
	BotID    string
	BotName  string
	Text     string
	DueLabel string
	Overdue  bool
	Due      time.Time
}

type overviewShortCard struct {
	Path    string
	Stamp   string // "2006-01-02 15:04:05" for openShortEntry
	Excerpt string
	HTML    template.HTML
	Quote   bool
	Images  []shortImage
	Date    string // e.g. "Oct 29"
	Time    string // e.g. "14:20"
	Tag     string // first tag if any
}

type overviewVault struct {
	Notes         int
	Knowledge     int
	Memory        int
	MemoryUpdated string
	Shorts        int
}

func (vh *ViewHandler) renderHomeOverviewSection(r *http.Request) (template.HTML, error) {
	baseType := r.URL.Query().Get("type")
	if baseType != "activity" {
		baseType = "overview"
	}
	day, _ := time.ParseInLocation(time.DateOnly, r.URL.Query().Get("day"), time.Local)
	data, err := vh.buildOverviewData(day, baseType)
	if err != nil {
		return "", err
	}
	return renderHTML("home_overview_section.html", data)
}

func (vh *ViewHandler) buildOverviewData(selectedDay time.Time, baseType string) (overviewData, error) {
	now := time.Now()
	today := localMidnight(now)

	data := overviewData{
		DateHeading:   today.Format("Monday, Jan 2"),
		Subtitle:      "Your notes, context, and AI in one place",
		TaskCollapsed: overviewTaskCollapsed,
		StreamHeading: "Recent activity",
	}

	// Vault stats (Notes / Knowledge / Memory / Shorts)
	data.Vault = vh.buildOverviewVault(now)

	// Open tasks
	data.Tasks, data.TaskTotal = vh.buildOverviewTasks(today)

	// Pinned strip
	if pinned, err := vh.vault.ListPinnedNotes(); err == nil && len(pinned) > 0 {
		if len(pinned) > overviewPinnedMax {
			pinned = pinned[:overviewPinnedMax]
		}
		data.Pinned = vh.noteItemsFromNotes(pinned)
	}

	// Random deck of historical shorts (deterministic per calendar day).
	data.ShortsDeck = vh.buildOverviewShortsDeck(today)

	// Bots, Pulse, Agendas & Activity
	if vh.mates != nil {
		byDay, notes, from, err := vh.activityData(today)
		if err != nil {
			return data, err
		}
		names := vh.botNames()
		am := vh.buildActivityMap(byDay, from, today, selectedDay, names, baseType)
		data.Activity = &am

		mainBot, bots, pulseWave, agendas := vh.buildOverviewBots(now)
		data.MainBot = mainBot
		data.Bots = bots
		data.PulseWave = pulseWave
		data.Agendas = agendas

		// Stream: either selected day or current month grouped by day
		if !selectedDay.IsZero() {
			items := vh.activityDayItems(byDay, notes, selectedDay, names)
			label := selectedDay.Format("Jan 2")
			data.Items = items
			data.Count = len(items)
			data.StreamHeading = label
			data.StreamMeta = plural(len(items), "note")
			data.Filter = &activityFilter{Label: label, ClearURL: "/home/section?type=" + baseType}
			data.Empty = emptyState{Icon: "recent", Title: "Nothing on " + label}
		} else {
			monthStart := time.Date(today.Year(), today.Month(), 1, 0, 0, 0, 0, time.Local)
			var activeDays []time.Time
			for d := range byDay {
				if !d.Before(monthStart) && !d.After(today) {
					activeDays = append(activeDays, d)
				}
			}
			slices.SortFunc(activeDays, func(a, b time.Time) int { return b.Compare(a) })

			total := 0
			groups := make([]activityDayGroup, 0, len(activeDays))
			for _, d := range activeDays {
				items := vh.activityDayItems(byDay, notes, d, names)
				if len(items) == 0 {
					continue
				}
				groups = append(groups, activityDayGroup{
					Date:  d.Format(time.DateOnly),
					Label: activityDayLabel(d, today),
					Items: items,
				})
				total += len(items)
			}
			data.ActivityGroups = groups
			data.Count = total
			data.StreamMeta = today.Format("January")
			data.Empty = emptyState{Icon: "recent", Title: "No activity in " + today.Format("January")}
		}
	} else {
		notes, err := vh.vault.ListRecentNotes(now.AddDate(0, 0, -7))
		if err != nil {
			return data, err
		}
		notes = slices.DeleteFunc(notes, storage.Note.IsSystem)
		data.Items = vh.noteItemsFromNotes(notes)
		data.Count = len(data.Items)
		data.StreamMeta = "Last 7 days"
		data.Empty = emptyState{Icon: "recent", Title: "Nothing this week", Desc: "Notes you edit over the last 7 days show up here."}
	}

	return data, nil
}

func (vh *ViewHandler) buildOverviewTasks(today time.Time) ([]overviewTask, int) {
	raw, total, err := vh.vault.OpenTasksLimit(time.Unix(0, 0), today.AddDate(0, 0, 1), overviewTaskMax)
	if err != nil || len(raw) == 0 {
		return nil, 0
	}

	seen := make(map[string]bool, len(raw))
	paths := make([]storage.Path, 0, len(raw))
	for _, t := range raw {
		if !seen[t.Path] {
			seen[t.Path] = true
			paths = append(paths, storage.Path(t.Path))
		}
	}
	byPath := map[string]storage.Note{}
	if notes, err := vh.vault.GetNotesByPaths(paths); err == nil {
		for _, n := range notes {
			byPath[n.PathString()] = n
		}
	}

	out := make([]overviewTask, 0, len(raw))
	for _, t := range raw {
		n, ok := byPath[t.Path]
		title := strings.TrimSuffix(path.Base(t.Path), ".md")
		isShort := strings.HasPrefix(t.Path, overviewShortsDir+"/")
		pinned := false
		canCompile := false
		if ok {
			if n.Title != "" {
				title = n.Title
			}
			pinned = n.Pinned
			canCompile = n.Kind != storage.KindKnowledge && n.Kind != storage.KindIndex && n.CompileCount == 0
		}
		out = append(out, overviewTask{
			Path:       t.Path,
			Title:      title,
			Text:       t.Text,
			IsShort:    isShort,
			Pinned:     pinned,
			CanCompile: canCompile,
		})
	}
	return out, total
}

type pulseWithBot struct {
	BotID   string
	BotName string
	Run     mate.PulseRun
}

type shortsDeckCache struct {
	mu    sync.Mutex
	day   string
	cards []overviewShortCard
}

func (vh *ViewHandler) buildOverviewShortsDeck(today time.Time) []overviewShortCard {
	dayKey := today.Format(time.DateOnly)
	vh.shortsDeck.mu.Lock()
	if vh.shortsDeck.day == dayKey && len(vh.shortsDeck.cards) > 0 {
		cards := vh.shortsDeck.cards
		vh.shortsDeck.mu.Unlock()
		return cards
	}
	vh.shortsDeck.mu.Unlock()

	entries, err := vh.vault.ListShortEntries(storage.ShortListOptions{Limit: 200})
	if err != nil || len(entries) == 0 {
		return nil
	}

	type cand struct {
		entry   storage.ShortEntry
		excerpt string
	}
	var cands []cand
	for _, e := range entries {
		clean := reWikiEmbed.ReplaceAllString(e.Content, "")
		clean = reMdImage.ReplaceAllString(clean, "")
		excerpt := compactOneLine(clean, 140)
		if len([]rune(excerpt)) < 6 {
			continue
		}
		cands = append(cands, cand{entry: e, excerpt: excerpt})
	}
	if len(cands) == 0 {
		return nil
	}

	rng := rand.New(rand.NewPCG(uint64(today.Unix()), 0x53686f72))
	rng.Shuffle(len(cands), func(i, j int) { cands[i], cands[j] = cands[j], cands[i] })
	if len(cands) > overviewShortsDeckMax {
		cands = cands[:overviewShortsDeckMax]
	}

	out := make([]overviewShortCard, 0, len(cands))
	for _, c := range cands {
		tag := ""
		if len(c.entry.Tags) > 0 {
			tag = c.entry.Tags[0]
		}
		text, imageNames := util.ExtractShortImages([]byte(c.entry.Content))
		rendered, renderErr := util.MarkdownToHTMLFragmentTags(text)
		if renderErr != nil {
			rendered = []byte(template.HTMLEscapeString(string(text)))
		}
		images := vh.resolveShortImages(imageNames)
		out = append(out, overviewShortCard{
			Path:    c.entry.Path,
			Stamp:   storage.ShortStamp(c.entry.CreatedAt),
			Excerpt: c.excerpt,
			HTML:    template.HTML(rendered), //nolint:gosec // server-rendered markdown
			Quote:   len(images) == 0 && !strings.Contains(string(text), "\n") && utf8.RuneCount(text) <= shortQuoteMaxRunes,
			Images:  images,
			Date:    formatRelativeTime(c.entry.CreatedAt),
			Time:    c.entry.CreatedAt.Format("15:04"),
			Tag:     tag,
		})
	}

	vh.shortsDeck.mu.Lock()
	vh.shortsDeck.day = dayKey
	vh.shortsDeck.cards = out
	vh.shortsDeck.mu.Unlock()
	return out
}

func (vh *ViewHandler) buildOverviewBots(now time.Time) (*overviewBot, []overviewBot, overviewPulseWave, []overviewAgenda) {
	list, err := vh.mates.ListMates()
	if err != nil || len(list) == 0 {
		return nil, nil, buildPulseWave(nil, now), nil
	}

	var mainMate *mate.Mate
	var bots []overviewBot
	var agendas []overviewAgenda

	for i := range list {
		m := &list[i]
		if !m.Enabled {
			continue
		}
		if m.Main || mainMate == nil {
			mainMate = m
		}
		status := "Ready"
		switch {
		case m.Running:
			status = "Working"
		case !m.LastActiveAt.IsZero():
			status = formatCompactAgo(m.LastActiveAt, now)
		}
		bots = append(bots, overviewBot{
			ID:         m.ID,
			Name:       m.Name,
			Unread:     m.Unread,
			Running:    m.Running,
			StatusText: status,
		})

		if items, err := vh.mates.OpenAgenda(m.ID); err == nil {
			for _, a := range items {
				dueLabel := ""
				overdue := false
				if !a.Due.IsZero() {
					dueLabel = formatAgendaDue(a.Due, now)
					overdue = a.Due.Before(now)
				}
				agendas = append(agendas, overviewAgenda{
					BotID:    m.ID,
					BotName:  m.Name,
					Text:     compactOneLine(a.Text, 120),
					DueLabel: dueLabel,
					Overdue:  overdue,
					Due:      a.Due,
				})
			}
		}
	}

	var mainBot *overviewBot
	var rawPulses []pulseWithBot
	if mainMate != nil {
		for i := range bots {
			if bots[i].ID == mainMate.ID {
				b := bots[i]
				mainBot = &b
				break
			}
		}
		since24h := now.Add(-24 * time.Hour)
		if runs, err := vh.mates.ListPulses(mainMate.ID, overviewPulseFetchMax); err == nil {
			for _, p := range runs {
				if p.At.Before(since24h) || p.At.After(now.Add(time.Minute)) {
					continue
				}
				rawPulses = append(rawPulses, pulseWithBot{BotID: mainMate.ID, BotName: mainMate.Name, Run: p})
			}
		}
	}

	slices.SortFunc(agendas, func(a, b overviewAgenda) int {
		if a.Due.IsZero() != b.Due.IsZero() {
			if a.Due.IsZero() {
				return 1
			}
			return -1
		}
		return a.Due.Compare(b.Due)
	})
	if len(agendas) > overviewAgendaMax {
		agendas = agendas[:overviewAgendaMax]
	}

	return mainBot, bots, buildPulseWave(rawPulses, now), agendas
}

// buildPulseWave turns the last 24h of pulse rounds into an ECG-like SVG path
// (viewBox 0 0 320 56, baseline y=38) plus interactive peak markers.
func buildPulseWave(runs []pulseWithBot, now time.Time) overviewPulseWave {
	const (
		vbW   = 320.0
		vbH   = 56.0
		padX  = 8.0
		spanX = vbW - 2*padX
		baseY = 38.0
	)
	start := now.Add(-24 * time.Hour)
	wave := overviewPulseWave{
		Ticks: []string{
			start.Format("15:04"),
			start.Add(8 * time.Hour).Format("15:04"),
			start.Add(16 * time.Hour).Format("15:04"),
			"Now",
		},
	}

	if len(runs) == 0 {
		wave.BasePath = fmt.Sprintf("M 0 %.1f L %.1f %.1f", baseY, vbW, baseY)
		wave.SummaryText = "Quiet · 24h"
		return wave
	}

	slices.SortFunc(runs, func(a, b pulseWithBot) int { return a.Run.At.Compare(b.Run.At) })

	const minGap = 1.0
	rawHalfW := func(kind string) float64 {
		switch kind {
		case "spoke":
			return 7.0
		case "failed":
			return 4.5
		default:
			return 5.5
		}
	}
	kinds := make([]string, len(runs))
	totalSpan := 0.0
	for i, item := range runs {
		kinds[i] = pulseVisualKind(item.Run)
		totalSpan += 2 * rawHalfW(kinds[i])
		if i > 0 {
			totalSpan += minGap
		}
	}
	// Shrink spikes proportionally when many pulses crowd 24h so paths stay monotonic.
	scale := 1.0
	if maxSpan := vbW - 4.0; totalSpan > maxSpan {
		scale = maxSpan / totalSpan
	}
	gap := minGap * scale

	xs := make([]float64, len(runs))
	hws := make([]float64, len(runs))
	for i, item := range runs {
		frac := item.Run.At.Sub(start).Seconds() / (24 * 3600)
		if frac < 0 {
			frac = 0
		} else if frac > 1 {
			frac = 1
		}
		hw := rawHalfW(kinds[i]) * scale
		hws[i] = hw
		x := padX + frac*spanX
		if x < 2+hw {
			x = 2 + hw
		}
		if x > vbW-2-hw {
			x = vbW - 2 - hw
		}
		xs[i] = x
	}
	for i := 1; i < len(xs); i++ {
		if minX := xs[i-1] + hws[i-1] + gap + hws[i]; xs[i] < minX {
			xs[i] = minX
		}
	}
	if last := len(xs) - 1; xs[last]+hws[last] > vbW-2 {
		xs[last] = vbW - 2 - hws[last]
		for i := last - 1; i >= 0; i-- {
			if maxX := xs[i+1] - hws[i+1] - gap - hws[i]; xs[i] > maxX {
				xs[i] = maxX
			}
		}
	}

	var base strings.Builder
	fmt.Fprintf(&base, "M 0 %.1f", baseY)
	lastSpokeLabel := ""

	for i, item := range runs {
		r := item.Run
		kind := kinds[i]
		x := xs[i]
		wave.WakeCount++
		if kind == "spoke" {
			wave.SpokeCount++
		}

		var seg string
		peakY := baseY
		switch kind {
		case "spoke":
			peakY = 10.0
			seg = fmt.Sprintf("L %.1f %.1f L %.1f %.1f L %.1f %.1f L %.1f %.1f L %.1f %.1f",
				x-7*scale, baseY, x-4*scale, baseY+4, x, peakY, x+3.5*scale, baseY+7, x+7*scale, baseY)
			wave.SpokePaths = append(wave.SpokePaths, fmt.Sprintf("M %.1f %.1f L %.1f %.1f L %.1f %.1f L %.1f %.1f L %.1f %.1f",
				x-7*scale, baseY, x-4*scale, baseY+4, x, peakY, x+3.5*scale, baseY+7, x+7*scale, baseY))
		case "failed":
			peakY = 47.0
			seg = fmt.Sprintf("L %.1f %.1f L %.1f %.1f L %.1f %.1f",
				x-4.5*scale, baseY, x, peakY, x+4.5*scale, baseY)
		default: // silent wake
			peakY = 25.0
			seg = fmt.Sprintf("L %.1f %.1f L %.1f %.1f L %.1f %.1f L %.1f %.1f L %.1f %.1f",
				x-5.5*scale, baseY, x-2.5*scale, baseY+1.5, x, peakY, x+2.5*scale, baseY+2.5, x+5.5*scale, baseY)
		}
		base.WriteByte(' ')
		base.WriteString(seg)

		label := formatPulseReadout(item.BotName, kind, r)
		if kind == "spoke" {
			lastSpokeLabel = label
		}
		wave.Points = append(wave.Points, overviewPulsePoint{
			BotID: item.BotID,
			Kind:  kind,
			XPct:  x * 100 / vbW,
			YPct:  peakY * 100 / vbH,
			Label: label,
		})
	}

	fmt.Fprintf(&base, " L %.1f %.1f", vbW, baseY)
	wave.BasePath = base.String()

	if wave.SpokeCount > 0 {
		wave.SummaryText = fmt.Sprintf("%s · %d spoke", plural(wave.WakeCount, "wake"), wave.SpokeCount)
	} else {
		wave.SummaryText = fmt.Sprintf("%s · quiet", plural(wave.WakeCount, "wake"))
	}
	if lastSpokeLabel != "" {
		wave.DefaultRead = lastSpokeLabel
	} else if len(wave.Points) > 0 {
		wave.DefaultRead = wave.Points[len(wave.Points)-1].Label
	}
	return wave
}

func pulseVisualKind(r mate.PulseRun) string {
	switch {
	case r.Decision == mate.PulseFailed || r.Delivery == "failed" || r.Delivery == "dropped":
		return "failed"
	case r.Decision == mate.PulseSpeak && r.Delivery != "silent":
		return "spoke"
	default:
		return "silent"
	}
}

func formatPulseReadout(botName, kind string, r mate.PulseRun) string {
	t := r.At.Format("15:04")
	var detail string
	switch kind {
	case "spoke":
		detail = compactOneLine(r.Brief, 72)
		if detail == "" {
			detail = compactOneLine(r.Summary, 72)
		}
		if detail != "" {
			return fmt.Sprintf("%s · %s spoke — %s", t, botName, detail)
		}
		return fmt.Sprintf("%s · %s spoke", t, botName)
	case "failed":
		detail = compactOneLine(r.Summary, 72)
		if detail != "" {
			return fmt.Sprintf("%s · %s failed — %s", t, botName, detail)
		}
		return fmt.Sprintf("%s · %s round failed", t, botName)
	default:
		detail = compactOneLine(r.Summary, 72)
		if detail != "" {
			return fmt.Sprintf("%s · %s quiet — %s", t, botName, detail)
		}
		return fmt.Sprintf("%s · %s checked in, stayed quiet", t, botName)
	}
}

func (vh *ViewHandler) buildOverviewVault(now time.Time) overviewVault {
	var v overviewVault
	dirs, _ := vh.vault.ListAllDirs()
	for _, d := range dirs {
		switch {
		case d.Dir == storage.KnowledgeDir || (strings.HasPrefix(d.Dir, storage.KnowledgeDir+"/") && !strings.HasPrefix(d.Dir, storage.KnowledgeDir+"/_")):
			v.Knowledge += d.Count
		case d.Dir == storage.MemoryDir:
			v.Memory += d.Count
		case d.Dir == overviewShortsDir:
			v.Shorts += d.Count
		case strings.HasPrefix(d.Dir, "/_"):
			// Other system dirs (e.g. /_knowledge/_index) stay out of user notes.
		default:
			v.Notes += d.Count
		}
	}

	if memNotes, err := vh.vault.ListDirNotes(storage.MemoryDir, storage.ListOptions{SortByTime: true, Limit: 1}); err == nil && len(memNotes) > 0 {
		v.MemoryUpdated = formatCompactAgo(memNotes[0].UpdatedAt, now)
	}
	return v
}

func formatCompactAgo(t, now time.Time) string {
	if t.IsZero() {
		return ""
	}
	d := now.Sub(t)
	if d < 0 {
		d = 0
	}
	switch {
	case d < time.Minute:
		return "just now"
	case d < time.Hour:
		return fmt.Sprintf("%dm ago", int(d.Minutes()))
	case d < 24*time.Hour:
		return fmt.Sprintf("%dh ago", int(d.Hours()))
	default:
		return formatRelativeTime(t)
	}
}

func formatAgendaDue(due, now time.Time) string {
	today := localMidnight(now)
	dueDay := localMidnight(due)
	switch {
	case dueDay.Equal(today):
		return "Today, " + due.Format("15:04")
	case dueDay.Equal(today.AddDate(0, 0, 1)):
		return "Tomorrow, " + due.Format("15:04")
	case due.Year() == now.Year():
		return due.Format("Jan 2")
	default:
		return due.Format("Jan 2, 2006")
	}
}

func compactOneLine(s string, maxRunes int) string {
	s = strings.NewReplacer("**", "", "__", "", "`", "").Replace(s)
	s = strings.TrimLeft(strings.TrimSpace(s), "# ")
	s = strings.Join(strings.Fields(s), " ")
	runes := []rune(s)
	if len(runes) <= maxRunes {
		return s
	}
	return string(runes[:maxRunes-1]) + "…"
}
