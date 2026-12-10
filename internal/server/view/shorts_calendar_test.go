package view

import (
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/hardhacker/hylo/internal/storage"
)

func TestShortsCalendarCountsAndDateNavigation(t *testing.T) {
	v, err := storage.New(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer v.Close()
	for path, body := range map[string]string{
		"/_shorts/2024-02-29.md": "###### Short Note: 2024-02-29 09:00:00\n\nleap #work\n\n---\n\n###### Short Note: 2024-02-29 10:00:00\n\npersonal #life",
		"/_shorts/2024-02-28.md": "###### Short Note: 2024-02-28 09:00:00\n\nearlier #work",
		"/_shorts/2024-03-01.md": "###### Short Note: 2024-03-01 00:00:00\n\nnext month #work",
	} {
		if err := v.WriteNote(storage.Path(path), []byte(body), storage.KindShort); err != nil {
			t.Fatal(err)
		}
	}
	vh := NewView(v, stubSearcher{}, nil)
	month := time.Date(2024, 2, 1, 0, 0, 0, 0, time.Local)
	data, err := vh.loadShortsCalendar(month, "")
	if err != nil {
		t.Fatal(err)
	}
	if len(data.Days) != 2 || data.Days["2024-02-29"] != 2 || data.FirstYear != 2024 {
		t.Fatalf("calendar: %+v", data)
	}
	data, err = vh.loadShortsCalendar(month, "work")
	if err != nil {
		t.Fatal(err)
	}
	if len(data.Days) != 2 || data.Days["2024-02-29"] != 1 {
		t.Fatalf("tag calendar: %+v", data)
	}
	html, err := vh.renderHomeShortsSection(httptest.NewRequest("GET", "/home/section?type=shorts&from=2024-02-28&calendar=2024-02", nil))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(html), "earlier") || strings.Contains(string(html), `data-day="2024-02-29"`) || strings.Contains(string(html), "next month") {
		t.Fatalf("date navigation leaked later entries: %s", html)
	}
	if !strings.Contains(string(html), `data-selected="2024-02-28"`) || strings.Contains(string(html), "Jump to month") {
		t.Fatal("calendar navigation not rendered")
	}
	if err := v.DeleteShort("2024-02-29-090000", ""); err != nil {
		t.Fatal(err)
	}
	data, err = vh.loadShortsCalendar(month, "work")
	if err != nil {
		t.Fatal(err)
	}
	if data.Days["2024-02-29"] != 0 {
		t.Fatal("deleted last matching entry left activity marker")
	}
	rec := httptest.NewRecorder()
	vh.ShortsCalendar(rec, httptest.NewRequest("GET", "/shorts/calendar?month=bad", nil))
	if rec.Code != 400 {
		t.Fatalf("invalid month status: %d", rec.Code)
	}
}
