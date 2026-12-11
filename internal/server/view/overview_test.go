package view

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/hardhacker/hylo/internal/mate"
	"github.com/hardhacker/hylo/internal/storage"
)

func TestOverviewDefaultAndContent(t *testing.T) {
	v, err := storage.New(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if err := v.WriteNote("/plan.md", []byte("# Q4 Plan\n- [ ] Finish overview dashboard\n- [x] Ship heat map\n"), ""); err != nil {
		t.Fatal(err)
	}
	if err := v.SetNotePinned("/plan.md", true); err != nil {
		t.Fatal(err)
	}
	if err := v.WriteNote("/_memory/_focus.md", []byte("Working on Hylo"), ""); err != nil {
		t.Fatal(err)
	}
	if err := v.WriteNote("/_knowledge/design.md", []byte("Design tokens"), storage.KindKnowledge); err != nil {
		t.Fatal(err)
	}
	if _, err := v.AppendShort([]byte("A fleeting thought about personal AI #ideas")); err != nil {
		t.Fatal(err)
	}

	ms, err := mate.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = ms.Close() })

	bot := &mate.Mate{Name: "Hylo", Enabled: true}
	if err := ms.CreateMate(bot); err != nil {
		t.Fatal(err)
	}
	now := localMidnight(time.Now()).Add(12 * time.Hour)
	if err := v.WriteNote("/read_only.md", []byte("just reading"), ""); err != nil {
		t.Fatal(err)
	}
	if err := ms.RecordUserVisit("/plan.md", mate.NoteAccessWrite, now); err != nil {
		t.Fatal(err)
	}
	if err := ms.RecordUserVisit("/read_only.md", mate.NoteAccessRead, now); err != nil {
		t.Fatal(err)
	}
	if _, err := ms.AddAgenda(bot.ID, "Check weekly digest", now.Add(24*time.Hour)); err != nil {
		t.Fatal(err)
	}

	vh := NewView(v, nil, nil)
	vh.SetMates(ms)

	// Explicit /home/section?type=overview renders Overview.
	html, err := vh.renderHomeSectionHTML(httptest.NewRequest("GET", "/home/section?type=overview", nil))
	if err != nil {
		t.Fatal(err)
	}
	out := string(html)
	for _, want := range []string{
		`class="sec surface-content ov-sec"`,
		`class="ov-hero"`,
		`class="ov-stat-rail"`,
		`Finish overview dashboard`,
		`data-bot-name="Hylo"`,
		`Check weekly digest`,
		`class="ov-block ov-recent"`,
		`Continue writing`,
		`class="ov-deck-sec"`,
		`A fleeting thought about personal AI`,
		`data-note-path="/plan.md"`,
		`data-actors="user"`,
	} {
		if !strings.Contains(out, want) {
			t.Errorf("overview missing %s", want)
		}
	}
	tasksIdx := strings.Index(out, `class="ov-task-list overlay-scroll"`)
	agendasIdx := strings.Index(out, `class="ov-block ov-agendas"`)
	if tasksIdx < 0 || agendasIdx < tasksIdx {
		t.Fatalf("missing task list / agendas sections")
	}
	if strings.Contains(out[tasksIdx:agendasIdx], "Ship heat map") {
		t.Error("checked task should not appear in Open tasks")
	}
	if !strings.Contains(out[tasksIdx:agendasIdx], `data-note-can-compile="true" data-note-pinned="true"`) {
		t.Error("open task card should preserve pinned and canCompile flags")
	}
	streamIdx := strings.Index(out, `class="ov-stream-sec"`)
	if streamIdx < 0 {
		t.Fatalf("missing activity stream section")
	}
	if strings.Contains(out[streamIdx:], `data-note-path="/read_only.md"`) {
		t.Error("read-only visit should not appear in overview activity")
	}
}

func TestOverviewRendersOnEmptyVault(t *testing.T) {
	v, err := storage.New(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	ms, err := mate.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = ms.Close() })
	vh := NewView(v, nil, nil)
	vh.SetMates(ms)

	html, err := vh.renderHomeSectionHTML(httptest.NewRequest("GET", "/home/section?type=overview", nil))
	if err != nil {
		t.Fatalf("empty overview: %v", err)
	}
	out := string(html)
	if !strings.Contains(out, "All caught up") {
		t.Error("expected empty open tasks message")
	}
	if strings.Contains(out, `class="ov-block ov-agendas"`) {
		t.Error("empty vault without bots should omit Bot agenda")
	}
	if strings.Contains(out, `aria-label="View mode"`) {
		t.Error("empty activity stream should omit list/grid toggle")
	}
	if !strings.Contains(out, `class="ov-quiet-card ov-stream-empty"`) {
		t.Error("empty activity stream should use quiet card")
	}

	// Without mates at all, the left split column is omitted so Open tasks expands cleanly.
	vhNoMates := NewView(v, nil, nil)
	noMatesHTML, err := vhNoMates.renderHomeSectionHTML(httptest.NewRequest("GET", "/home/section?type=overview", nil))
	if err != nil {
		t.Fatalf("empty overview without mates: %v", err)
	}
	if strings.Contains(string(noMatesHTML), `class="ov-col-main"`) {
		t.Error("empty left split column should be omitted")
	}
}

func TestBuildPulseWave(t *testing.T) {
	now := time.Date(2026, 11, 29, 14, 30, 0, 0, time.Local)

	quiet := buildPulseWave(nil, now)
	if quiet.SummaryText != "Quiet · 24h" || quiet.WakeCount != 0 || quiet.BasePath == "" {
		t.Fatalf("quiet wave = %+v", quiet)
	}

	runs := []pulseWithBot{
		{BotID: "b1", BotName: "Hylo", Run: mate.PulseRun{At: now.Add(-6 * time.Hour), Decision: mate.PulseSilent, Summary: "checked notes"}},
		{BotID: "b1", BotName: "Hylo", Run: mate.PulseRun{At: now.Add(-2 * time.Hour), Decision: mate.PulseSpeak, Delivery: "sent", Brief: "Found a new paper"}},
		{BotID: "b1", BotName: "Hylo", Run: mate.PulseRun{At: now.Add(-1 * time.Hour), Decision: mate.PulseFailed, Summary: "timeout"}},
	}
	w := buildPulseWave(runs, now)
	if w.WakeCount != 3 || w.SpokeCount != 1 {
		t.Fatalf("counts = %d wakes / %d spoke, want 3 / 1", w.WakeCount, w.SpokeCount)
	}
	if len(w.SpokePaths) != 1 || len(w.Points) != 3 {
		t.Fatalf("spokePaths=%d points=%d", len(w.SpokePaths), len(w.Points))
	}
	if !strings.Contains(w.DefaultRead, "Found a new paper") {
		t.Errorf("default readout = %q, want latest spoke brief", w.DefaultRead)
	}

	// High-density pulses must stay strictly monotonic without folding back at the right edge.
	dense := make([]pulseWithBot, 40)
	for i := range dense {
		dense[i] = pulseWithBot{
			BotID:   "b1",
			BotName: "Hylo",
			Run:     mate.PulseRun{At: now.Add(-time.Duration(40-i) * time.Minute), Decision: mate.PulseSpeak, Delivery: "sent"},
		}
	}
	dw := buildPulseWave(dense, now)
	if len(dw.Points) != 40 {
		t.Fatalf("dense points = %d, want 40", len(dw.Points))
	}
	for i := 1; i < len(dw.Points); i++ {
		if dw.Points[i].XPct <= dw.Points[i-1].XPct {
			t.Fatalf("point %d XPct=%.2f <= prev %.2f", i, dw.Points[i].XPct, dw.Points[i-1].XPct)
		}
	}
	if dw.Points[0].XPct < 0 || dw.Points[len(dw.Points)-1].XPct > 100 {
		t.Fatalf("points out of bounds: first=%.2f last=%.2f", dw.Points[0].XPct, dw.Points[len(dw.Points)-1].XPct)
	}
}

func TestOverviewShortsDeckCachedPerDay(t *testing.T) {
	v, err := storage.New(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if _, err := v.AppendShort([]byte("First cached short entry for today")); err != nil {
		t.Fatal(err)
	}
	vh := NewView(v, nil, nil)
	day1 := time.Date(2026, 11, 29, 0, 0, 0, 0, time.Local)

	first := vh.buildOverviewShortsDeck(day1)
	if len(first) != 1 {
		t.Fatalf("first = %d, want 1", len(first))
	}

	// Appending another short the same day must not rebuild the cached deck.
	if _, err := v.AppendShort([]byte("Second short added later the same day")); err != nil {
		t.Fatal(err)
	}
	sameDay := vh.buildOverviewShortsDeck(day1)
	if len(sameDay) != 1 {
		t.Fatalf("sameDay = %d, want 1 (cached)", len(sameDay))
	}

	// Next calendar day refreshes the deck from storage.
	nextDay := vh.buildOverviewShortsDeck(day1.AddDate(0, 0, 1))
	if len(nextDay) != 2 {
		t.Fatalf("nextDay = %d, want 2", len(nextDay))
	}
}

func TestOverviewJSON(t *testing.T) {
	v, err := storage.New(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if err := v.WriteNote("/plan.md", []byte("# Q4 Plan\n- [ ] Ship mobile overview\n"), ""); err != nil {
		t.Fatal(err)
	}
	if err := v.SetNotePinned("/plan.md", true); err != nil {
		t.Fatal(err)
	}
	if _, err := v.AppendShort([]byte("A short entry for mobile overview deck #ideas")); err != nil {
		t.Fatal(err)
	}
	ms, err := mate.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = ms.Close() })
	bot := &mate.Mate{Name: "Hylo", Enabled: true}
	if err := ms.CreateMate(bot); err != nil {
		t.Fatal(err)
	}
	if _, err := ms.AddAgenda(bot.ID, "Review overview", time.Now().Add(2*time.Hour)); err != nil {
		t.Fatal(err)
	}

	vh := NewView(v, nil, nil)
	vh.SetMates(ms)

	rec := httptest.NewRecorder()
	vh.OverviewJSON(rec, httptest.NewRequest(http.MethodGet, "/api/overview", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	var got overviewJSON
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if got.Vault.Notes != 1 || got.Vault.Shorts != 1 {
		t.Fatalf("vault = %+v", got.Vault)
	}
	if got.TaskTotal != 1 || len(got.Tasks) != 1 || got.Tasks[0].Text != "Ship mobile overview" {
		t.Fatalf("tasks = %+v (total %d)", got.Tasks, got.TaskTotal)
	}
	if len(got.Agendas) != 1 || got.Agendas[0].BotName != "Hylo" {
		t.Fatalf("agendas = %+v", got.Agendas)
	}
	if len(got.ShortsDeck) != 1 || got.ShortsDeck[0].Tag != "ideas" {
		t.Fatalf("shortsDeck = %+v", got.ShortsDeck)
	}
	if len(got.Pinned) != 1 || got.Pinned[0].Path != "/plan.md" {
		t.Fatalf("pinned = %+v", got.Pinned)
	}
	if got.MainBotID != bot.ID {
		t.Fatalf("mainBotId = %q, want %q", got.MainBotID, bot.ID)
	}
}
