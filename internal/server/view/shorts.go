package view

import (
	"encoding/json"
	"fmt"
	"html/template"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/hardhacker/hylo/internal/storage"
	"github.com/hardhacker/hylo/internal/util"
)

// ─── stream types ─────────────────────────────────────────────────────────────

type shortsStreamGroup struct {
	Day         string // "2006-01-02"; the composer files a new card under it
	DateLabel   string // "Monday, June 16" or "Monday, June 16, 2025" — group heading
	IsToday     bool
	IsYesterday bool
	Entries     []shortRenderedEntry
}

type shortsStreamPageData struct {
	Groups       []shortsStreamGroup
	Cursor       string // RFC3339 of the oldest entry shown — load-more cursor
	HasMore      bool
	Tag          string    // the #tag the feed is filtered to, "" for all
	Tags         []tagItem // all short tags with counts, plus Tag when it has no shorts yet
	CalendarJSON string
	SelectedDay  string
}

type shortRenderedEntry struct {
	ID        string
	Hash      string
	Path      string // the daily file
	Stamp     string // the entry's heading time, for jumping to it in the daily file
	Time      string
	Tags      string // space-separated normalized #tags, so live sync can tell a card out of a filtered feed
	HTML      template.HTML
	Quote     bool         // one short line, no images: the grid view sets it large
	Images    []shortImage // attachments, rendered below HTML (stream) or as a cover (grid)
	ImageRows []shortImageRow
	Thumbs    int // grid card's thumb-row columns under the cover
	More      int // images past the grid card's cover + three thumbs
}

// shortImage carries the image's own aspect ratio so a grid card is laid out
// at its final height before the image loads.
type shortImage struct {
	Name         string
	URL          string
	Aspect       string
	StreamAspect string
}

type shortImageRow struct {
	Images  []shortImage
	Columns string
}

func shortImageRows(images []shortImage) []shortImageRow {
	var rows []shortImageRow
	for len(images) > 0 {
		n := min(3, len(images))
		if len(images) == 4 {
			n = 2
		}
		items := images[:n]
		columns := make([]string, n)
		for i, img := range items {
			columns[i] = img.StreamAspect + "fr"
		}
		rows = append(rows, shortImageRow{Images: items, Columns: strings.Join(columns, " ")})
		images = images[n:]
	}
	return rows
}

const (
	shortQuoteMaxRunes = 80
	shortGridImages    = 4
)

// Cover ratios are clamped like a photo feed's: no taller than 3:4, no wider than 3:2.
const (
	shortCoverMinRatio = 3.0 / 4
	shortCoverMaxRatio = 3.0 / 2
)

var shortImageRatios sync.Map // abs path + mtime → float64 width/height

func (vh *ViewHandler) shortImageRatio(img storage.Image) float64 {
	ratio := 4.0 / 3
	abs := vh.vault.OsImagePath(img)
	key := abs + "@" + img.UpdatedAt.String()
	if v, ok := shortImageRatios.Load(key); ok {
		ratio = v.(float64)
	} else if f, err := os.Open(abs); err == nil {
		if cfg, _, err := image.DecodeConfig(f); err == nil && cfg.Height > 0 {
			ratio = float64(cfg.Width) / float64(cfg.Height)
			shortImageRatios.Store(key, ratio)
		}
		f.Close()
	}
	return ratio
}

// resolveShortImages resolves each ![[name]] embed a short carries; names that
// no longer resolve (deleted since) are dropped rather than shown broken.
func (vh *ViewHandler) resolveShortImages(names []string) []shortImage {
	var items []shortImage
	for _, name := range names {
		imgs, err := vh.vault.GetImagesByName(name)
		if err != nil || len(imgs) == 0 {
			continue
		}
		img := imgs[0]
		ratio := vh.shortImageRatio(img)
		streamRatio := min(max(ratio, 0.6), 2.0)
		items = append(items, shortImage{
			Name: img.Name, URL: imageThumbURL(img),
			Aspect:       fmt.Sprintf("%.4f", min(max(ratio, shortCoverMinRatio), shortCoverMaxRatio)),
			StreamAspect: fmt.Sprintf("%.4f", streamRatio),
		})
	}
	return items
}

// ─── helpers ──────────────────────────────────────────────────────────────────

// loadStreamGroups returns entries grouped by date, newest-first.
// It fetches limit+1 entries to determine whether more exist.
// Returns (groups, cursor, hasMore, err). cursor is the RFC3339 timestamp of
// the oldest entry returned, used as the next load-more `before` value.
func (vh *ViewHandler) loadStreamGroups(before time.Time, tag string, limit int) ([]shortsStreamGroup, string, bool, error) {
	entries, err := vh.vault.ListShortEntries(storage.ShortListOptions{
		Before: before,
		Tag:    tag,
		Limit:  limit + 1,
	})
	if err != nil {
		return nil, "", false, err
	}

	hasMore := len(entries) > limit
	if hasMore {
		entries = entries[:limit]
	}

	groups := vh.shortGroups(entries)
	var cursor string
	if len(entries) > 0 {
		cursor = entries[len(entries)-1].CreatedAt.Format(time.RFC3339)
	}

	return groups, cursor, hasMore, nil
}

// shortGroups renders entries (newest first) into day groups.
func (vh *ViewHandler) shortGroups(entries []storage.ShortEntry) []shortsStreamGroup {
	now := time.Now()
	today := now.Format("2006-01-02")
	yesterday := now.AddDate(0, 0, -1).Format("2006-01-02")
	currentYear := now.Year()
	var groups []shortsStreamGroup
	groupIdx := make(map[string]int)

	for _, e := range entries {
		text, imageNames := util.ExtractShortImages([]byte(e.Content))
		rendered, renderErr := util.MarkdownToHTMLFragmentTags(text)
		if renderErr != nil {
			rendered = []byte(template.HTMLEscapeString(string(text)))
		}

		date := e.CreatedAt.Format("2006-01-02")
		idx, ok := groupIdx[date]
		if !ok {
			dateLabel := e.CreatedAt.Format("Mon, Jan 2")
			if e.CreatedAt.Year() != currentYear {
				dateLabel = e.CreatedAt.Format("Mon, Jan 2, 2006")
			}
			idx = len(groups)
			groupIdx[date] = idx
			groups = append(groups, shortsStreamGroup{
				Day:         date,
				DateLabel:   dateLabel,
				IsToday:     date == today,
				IsYesterday: date == yesterday,
			})
		}
		images := vh.resolveShortImages(imageNames)
		groups[idx].Entries = append(groups[idx].Entries, shortRenderedEntry{
			ID:        e.ID,
			Hash:      e.Hash,
			Path:      e.Path,
			Stamp:     storage.ShortStamp(e.CreatedAt),
			Time:      e.CreatedAt.Format("15:04"),
			Tags:      strings.Join(e.Tags, " "),
			HTML:      template.HTML(rendered), //nolint:gosec // server-rendered markdown
			Quote:     len(images) == 0 && !strings.Contains(string(text), "\n") && utf8.RuneCount(text) <= shortQuoteMaxRunes,
			Images:    images,
			ImageRows: shortImageRows(images),
			Thumbs:    min(max(len(images)-1, 1), shortGridImages-1),
			More:      max(len(images)-shortGridImages, 0),
		})
	}
	return groups
}

type shortsCalendarData struct {
	Month     string         `json:"month"`
	Today     string         `json:"today"`
	Days      map[string]int `json:"days"`
	FirstYear int            `json:"firstYear"`
}

func (vh *ViewHandler) loadShortsCalendar(month time.Time, tag string) (shortsCalendarData, error) {
	entries, err := vh.vault.ListShortEntries(storage.ShortListOptions{
		After: month, Before: month.AddDate(0, 1, 0), Tag: tag,
	})
	if err != nil {
		return shortsCalendarData{}, err
	}
	now := time.Now()
	data := shortsCalendarData{Month: month.Format("2006-01"), Today: now.Format("2006-01-02"), Days: map[string]int{}, FirstYear: now.Year()}
	for _, e := range entries {
		data.Days[e.CreatedAt.Format("2006-01-02")]++
	}
	notes, err := vh.vault.ListAllNotes(storage.ListOptions{OnlyKinds: []storage.Kind{storage.KindShort}})
	if err != nil {
		return data, err
	}
	for _, n := range notes {
		if day, err := time.Parse("2006-01-02", strings.TrimSuffix(n.Name, ".md")); err == nil && day.Year() < data.FirstYear {
			data.FirstYear = day.Year()
		}
	}
	return data, nil
}

func (vh *ViewHandler) ShortsCalendar(w http.ResponseWriter, r *http.Request) {
	month, err := time.ParseInLocation("2006-01", r.URL.Query().Get("month"), time.Local)
	if err != nil {
		http.Error(w, "invalid month", http.StatusBadRequest)
		return
	}
	data, err := vh.loadShortsCalendar(month, util.NormalizeTag(r.URL.Query().Get("tag")))
	if err != nil {
		http.Error(w, "could not load calendar", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(data)
}

// shortsTagRow returns the shorts' tags with counts, keeping the selected tag
// visible even when no short currently carries it.
func (vh *ViewHandler) shortsTagRow(selected string) []tagItem {
	counts, _ := vh.vault.ShortTagCounts()
	tags := make([]tagItem, 0, len(counts)+1)
	found := selected == ""
	for i, c := range counts {
		if i < tagWallMaxTags || c.Tag == selected {
			tags = append(tags, tagItem{Name: c.Tag, Count: int(c.Count)})
			found = found || c.Tag == selected
		}
	}
	if !found {
		tags = append(tags, tagItem{Name: selected, Count: 0})
	}
	return tags
}

// ─── handlers ─────────────────────────────────────────────────────────────────

// ShortsStream handles GET /shorts/stream?before=RFC3339 — HTMX load-more
// fragment, used by home's embedded Shorts section (see home.go).
func (vh *ViewHandler) ShortsStream(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if !htmxOnly(w, r, "/home") {
		return
	}

	beforeStr := r.URL.Query().Get("before")
	if beforeStr == "" {
		http.Error(w, "before required", http.StatusBadRequest)
		return
	}
	before, err := time.Parse(time.RFC3339, beforeStr)
	if err != nil {
		http.Error(w, "invalid before", http.StatusBadRequest)
		return
	}

	tag := util.NormalizeTag(r.URL.Query().Get("tag"))
	groups, cursor, hasMore, err := vh.loadStreamGroups(before, tag, 30)
	if err != nil {
		http.Error(w, "shorts/stream: "+err.Error(), http.StatusInternalServerError)
		return
	}

	var continuation *shortsStreamGroup
	if len(groups) > 0 && groups[0].Day == before.In(time.Local).Format("2006-01-02") {
		continuation = &groups[0]
		groups = groups[1:]
	}
	data := struct {
		Groups       []shortsStreamGroup
		Continuation *shortsStreamGroup
		Cursor       string
		HasMore      bool
		Tag          string
	}{groups, continuation, cursor, hasMore, tag}

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	if err := views.ExecuteTemplate(w, "shorts_stream.html", data); err != nil {
		http.Error(w, "render: "+err.Error(), http.StatusInternalServerError)
	}
}

// ShortsEntry handles GET /shorts/entry?id= — one card in its day group, which
// the composer files into the feed itself instead of reloading the section.
func (vh *ViewHandler) ShortsEntry(w http.ResponseWriter, r *http.Request) {
	if !htmxOnly(w, r, "/home") {
		return
	}
	e, err := vh.vault.GetShort(r.URL.Query().Get("id"))
	if err != nil {
		http.Error(w, "shorts/entry: "+err.Error(), http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	data := struct{ Groups []shortsStreamGroup }{vh.shortGroups([]storage.ShortEntry{e})}
	if err := views.ExecuteTemplate(w, "shorts-days", data); err != nil {
		http.Error(w, "render: "+err.Error(), http.StatusInternalServerError)
	}
}

// ShortsTags handles GET /shorts/tags?tag= — the feed's tag row, refetched
// after a short changes so its counts follow the cards.
func (vh *ViewHandler) ShortsTags(w http.ResponseWriter, r *http.Request) {
	if !htmxOnly(w, r, "/home") {
		return
	}
	tag := util.NormalizeTag(r.URL.Query().Get("tag"))
	data := struct {
		Tag  string
		Tags []tagItem
	}{tag, vh.shortsTagRow(tag)}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	if err := views.ExecuteTemplate(w, "shorts-tags", data); err != nil {
		http.Error(w, "render: "+err.Error(), http.StatusInternalServerError)
	}
}

// ─── templates ────────────────────────────────────────────────────────────────
