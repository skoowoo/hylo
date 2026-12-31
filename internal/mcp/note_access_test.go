package mcp

import (
	"context"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"github.com/hardhacker/hylo/internal/client"
	"github.com/hardhacker/hylo/internal/editorbus"
	sdk "github.com/modelcontextprotocol/go-sdk/mcp"
	axleruntime "github.com/skoowoo/axle/runtime"
)

// A tool missing from noteToolAction would omit its Locations from native Axle results.
func TestEveryToolDeclaresItsNoteAccess(t *testing.T) {
	ts := httptest.NewServer(NewHandler(client.NewInProcess(http.NotFoundHandler()), WithEditorBus(editorbus.New())))
	defer ts.Close()
	cs, err := sdk.NewClient(&sdk.Implementation{Name: "test", Version: "0"}, nil).
		Connect(context.Background(), &sdk.StreamableClientTransport{Endpoint: ts.URL}, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer cs.Close()
	res, err := cs.ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	listed := map[string]bool{}
	for _, tool := range res.Tools {
		listed[tool.Name] = true
		if _, ok := noteToolAction[tool.Name]; !ok {
			t.Errorf("%s: not in noteToolAction", tool.Name)
		}
	}
	for name := range noteToolAction {
		if !listed[name] {
			t.Errorf("noteToolAction has %s, which is no tool", name)
		}
	}
}

func TestToolLocations(t *testing.T) {
	cases := []struct {
		name string
		in   any
		out  any
		want []axleruntime.Location
	}{
		{"read", readReq{Path: "today"}, readOut{Path: "/journal/today.md"}, []axleruntime.Location{{Path: "/journal/today.md", Action: "read"}}},
		{"create", createReq{Path: "/ideas/new.md"}, writeOut{Path: "/ideas/new.md"}, []axleruntime.Location{{Path: "/ideas/new.md", Action: "write"}}},
		{"move", moveReq{Path: "/a/n.md", NewDir: "/b"}, moveOut{Path: "/a/n.md", NewPath: "/b/n.md"}, []axleruntime.Location{{Path: "/b/n.md", Action: "write"}}},
		{"rename", renameReq{Path: "/a/n.md", NewName: "m"}, renameOut{Path: "/a/n.md", NewPath: "/a/m.md"}, []axleruntime.Location{{Path: "/a/m.md", Action: "write"}}},
		{"editor_type", editorTypeReq{Content: "hi"}, editorTypeOut{Path: "/active.md"}, []axleruntime.Location{{Path: "/active.md", Action: "write"}}},
		{"short_get", shortIDReq{ID: "2026-11-01-101500"}, client.ShortEntry{ID: "2026-11-01-101500"}, []axleruntime.Location{{Path: "/_shorts/2026-11-01.md", Action: "read"}}},
		{"short_update", shortUpdateReq{ID: "2026-11-01-101500"}, client.ShortEntry{ID: "2026-11-01-101500"}, []axleruntime.Location{{Path: "/_shorts/2026-11-01.md", Action: "write"}}},
		{"short_delete", shortDeleteReq{ID: "2026-11-01-101500"}, okOut{OK: true}, []axleruntime.Location{{Path: "/_shorts/2026-11-01.md", Action: "write"}}},
		{"search", searchReq{Query: "x"}, nil, nil},
	}
	for _, c := range cases {
		got := toolLocations(nil, c.name, c.in, c.out)
		if !reflect.DeepEqual(got, c.want) {
			t.Errorf("toolLocations(%q) = %+v, want %+v", c.name, got, c.want)
		}
	}
}
