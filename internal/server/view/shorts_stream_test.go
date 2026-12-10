package view

import (
	"bytes"
	"fmt"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/hardhacker/hylo/internal/storage"
)

func TestShortsStreamContinuesDayWithoutRepeatingHeading(t *testing.T) {
	v, err := storage.New(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer v.Close()
	var body strings.Builder
	for i := 0; i < 55; i++ {
		if i > 0 {
			body.WriteString("\n\n---\n\n")
		}
		fmt.Fprintf(&body, "###### Short Note: 2024-02-29 09:%02d:00\n\nEntry %d", i, i)
	}
	if err := v.WriteNote("/_shorts/2024-02-29.md", []byte(body.String()), storage.KindShort); err != nil {
		t.Fatal(err)
	}
	vh := NewView(v, stubSearcher{}, nil)
	groups, cursor, more, err := vh.loadStreamGroups(time.Date(2024, 3, 1, 0, 0, 0, 0, time.Local), "", 50)
	if err != nil {
		t.Fatal(err)
	}
	if len(groups) != 1 || !more {
		t.Fatalf("groups=%d more=%v", len(groups), more)
	}
	var html bytes.Buffer
	if err := views.ExecuteTemplate(&html, "shorts-days", struct{ Groups []shortsStreamGroup }{groups}); err != nil {
		t.Fatal(err)
	}
	if strings.Count(html.String(), `class="shorts-day-title"`) != 1 || strings.Count(html.String(), `class="shorts-entry-time"`) != 50 {
		t.Fatal("day heading or entry times are repeated/missing")
	}
	req := httptest.NewRequest("GET", "/shorts/stream?before="+url.QueryEscape(cursor), nil)
	req.Header.Set("HX-Request", "true")
	rec := httptest.NewRecorder()
	vh.ShortsStream(rec, req)
	if rec.Code != 200 {
		t.Fatalf("stream: %d %s", rec.Code, rec.Body.String())
	}
	out := rec.Body.String()
	if !strings.Contains(out, `.shorts-day[data-day='2024-02-29']`) || strings.Contains(out, `class="shorts-day-title"`) || strings.Count(out, `class="shorts-entry-time"`) != 5 {
		t.Fatalf("continuation did not append to existing day: %s", out)
	}
}

func TestShortImageRowsKeepOrderAndAvoidOrphans(t *testing.T) {
	for count := 1; count <= 12; count++ {
		images := make([]shortImage, count)
		for i := range images {
			images[i] = shortImage{Name: fmt.Sprintf("image-%d.png", i), URL: fmt.Sprintf("/image-%d", i), StreamAspect: "0.7500"}
		}
		rows := shortImageRows(images)
		seen := 0
		for _, row := range rows {
			if len(row.Images) > 3 || (count > 1 && len(row.Images) < 2) {
				t.Fatalf("%d images left a row of %d", count, len(row.Images))
			}
			for _, img := range row.Images {
				if img.Name != images[seen].Name {
					t.Fatal("image order changed")
				}
				seen++
			}
		}
		if seen != count {
			t.Fatalf("lost images: %d of %d", seen, count)
		}
		group := shortsStreamGroup{Day: "2024-02-29", Entries: []shortRenderedEntry{{ID: "entry", Images: images, ImageRows: rows}}}
		var html bytes.Buffer
		if err := views.ExecuteTemplate(&html, "shorts-day-entries", group); err != nil {
			t.Fatal(err)
		}
		if strings.Contains(html.String(), "ZgotmplZ") {
			t.Fatalf("row styles were rejected: %s", html.String())
		}
		if strings.Count(html.String(), `class="shorts-img-cell"`) != count {
			t.Fatal("image tiles missing in rendered group")
		}
	}
}
