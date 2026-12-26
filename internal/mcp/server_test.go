package mcp

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/hardhacker/hylo/internal/client"
	sdk "github.com/modelcontextprotocol/go-sdk/mcp"
	axleruntime "github.com/skoowoo/axle/runtime"
)

func newTestSession(t *testing.T) *sdk.ClientSession {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/status", func(w http.ResponseWriter, _ *http.Request) {
		w.Write([]byte(`{"notes":3,"indexed":2,"knowledge_notes":1,"short_days":0}`))
	})
	mux.HandleFunc("POST /api/vault/stat", func(w http.ResponseWriter, _ *http.Request) {
		w.Write([]byte(`{"dir":"/","name":"a.md"}`))
	})
	mux.HandleFunc("POST /api/vault/read", func(w http.ResponseWriter, _ *http.Request) {
		w.Write([]byte("# Title\n\nline1\nline2\n\n## Sub\n\nbody\n"))
	})
	ts := httptest.NewServer(NewHandler(client.NewInProcess(mux)))
	t.Cleanup(ts.Close)

	c := sdk.NewClient(&sdk.Implementation{Name: "test", Version: "0"}, nil)
	cs, err := c.Connect(context.Background(), &sdk.StreamableClientTransport{Endpoint: ts.URL}, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { cs.Close() })
	return cs
}

func call(t *testing.T, cs *sdk.ClientSession, name string, args map[string]any) (map[string]any, bool) {
	t.Helper()
	res, err := cs.CallTool(context.Background(), &sdk.CallToolParams{Name: name, Arguments: args})
	if err != nil {
		t.Fatal(err)
	}
	if res.IsError {
		return nil, true
	}
	m, ok := res.StructuredContent.(map[string]any)
	if !ok {
		t.Fatalf("%s: structured content is %T", name, res.StructuredContent)
	}
	return m, false
}

func TestToolsAlignWithCLI(t *testing.T) {
	cs := newTestSession(t)

	res, err := cs.ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]bool{}
	for _, tool := range res.Tools {
		got[tool.Name] = true
		if tool.OutputSchema == nil {
			t.Errorf("tool %q has no output schema", tool.Name)
		}
	}
	for _, name := range []string{
		"status", "list", "sample", "read", "search", "create", "append", "prepend", "delete", "move",
		"rename", "rename_status", "resolve", "knowledge_list", "knowledge_read",
		"knowledge_search", "knowledge_delete", "knowledge_list_indexes",
		"extract_outline", "extract_section", "extract_code", "extract_link", "extract_list",
		"extract_segment", "extract_tag", "tag_list", "tag_count",
		"short_create", "short_list", "short_get", "short_update", "short_delete",
	} {
		if !got[name] {
			t.Errorf("missing tool %q", name)
		}
	}
}

// Clients read these hints to decide which calls need the user's confirmation.
func TestToolsAnnotateTheirEffect(t *testing.T) {
	res, err := newTestSession(t).ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	byName := map[string]*sdk.ToolAnnotations{}
	for _, tool := range res.Tools {
		byName[tool.Name] = tool.Annotations
	}
	for name, want := range map[string]string{
		"read": "read", "append": "add", "short_create": "add", "bot_create": "add",
		"delete": "destroy", "create": "destroy", "trigger_delete": "destroy", "short_delete": "destroy",
	} {
		a := byName[name]
		if a == nil {
			t.Errorf("%s: no annotations", name)
			continue
		}
		var got string
		switch {
		case a.ReadOnlyHint:
			got = "read"
		case a.DestructiveHint != nil && !*a.DestructiveHint:
			got = "add"
		default:
			got = "destroy"
		}
		if got != want {
			t.Errorf("%s: %s, want %s", name, got, want)
		}
	}
}

func TestCallTools(t *testing.T) {
	cs := newTestSession(t)

	if m, isErr := call(t, cs, "status", nil); isErr || m["notes"] != float64(3) {
		t.Errorf("status: %v err=%v", m, isErr)
	}
	if m, _ := call(t, cs, "read", map[string]any{"path": "/a.md"}); !strings.Contains(m["content"].(string), "## Sub") || m["path"] != "/a.md" {
		t.Errorf("read: %v", m)
	}
	m, _ := call(t, cs, "extract_outline", map[string]any{"path": "/a.md"})
	hs := m["headings"].([]any)
	if len(hs) != 2 || hs[1].(map[string]any)["text"] != "Sub" || hs[1].(map[string]any)["level"] != float64(2) {
		t.Errorf("outline: %v", m)
	}
	if m, _ := call(t, cs, "extract_segment", map[string]any{"path": "/a.md", "head": 3}); m["content"] != "# Title\n\nline1" || m["total_lines"] != float64(8) {
		t.Errorf("segment: %v", m)
	}
	if m, _ := call(t, cs, "extract_code", map[string]any{"path": "/a.md"}); len(m["blocks"].([]any)) != 0 {
		t.Errorf("code: %v", m)
	}
	if _, isErr := call(t, cs, "extract_segment", map[string]any{"path": "/a.md"}); !isErr {
		t.Error("segment without range should fail")
	}
	if _, isErr := call(t, cs, "delete", map[string]any{"path": "relative.md"}); !isErr {
		t.Error("delete with relative path should fail")
	}
}

func TestNewServerInMemoryWithRunID(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/status", func(w http.ResponseWriter, _ *http.Request) {
		w.Write([]byte(`{"notes":7,"indexed":7,"knowledge_notes":2,"short_days":1}`))
	})
	srv := NewServer(client.NewInProcess(mux), WithRunID("run-inproc-1"))
	var gotRunID string
	addTool(&toolRegistrar{srv: srv}, "check_run", "return bound run id", readOnly, func(ctx context.Context, _ struct{}) (map[string]string, error) {
		gotRunID = runFrom(ctx)
		return map[string]string{"runId": gotRunID}, nil
	})

	tClient, tServer := sdk.NewInMemoryTransports()
	ss, err := srv.Connect(context.Background(), tServer, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = ss.Close() })

	c := sdk.NewClient(&sdk.Implementation{Name: "test", Version: "0"}, nil)
	cs, err := c.Connect(context.Background(), tClient, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = cs.Close() })

	if m, isErr := call(t, cs, "status", nil); isErr || m["notes"] != float64(7) {
		t.Errorf("status: %v err=%v", m, isErr)
	}
	if m, isErr := call(t, cs, "check_run", nil); isErr || m["runId"] != "run-inproc-1" || gotRunID != "run-inproc-1" {
		t.Errorf("check_run: %v gotRunID=%q err=%v", m, gotRunID, isErr)
	}
}

func TestNewAxleTools(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/status", func(w http.ResponseWriter, _ *http.Request) {
		w.Write([]byte(`{"notes":9,"indexed":9,"knowledge_notes":3,"short_days":2}`))
	})
	mux.HandleFunc("POST /api/vault/stat", func(w http.ResponseWriter, _ *http.Request) {
		w.Write([]byte(`{"dir":"/","name":"a.md"}`))
	})
	mux.HandleFunc("POST /api/vault/read", func(w http.ResponseWriter, _ *http.Request) {
		w.Write([]byte("# Title\nbody\n"))
	})
	tools := NewAxleTools(client.NewInProcess(mux), WithRunID("run-native-1"))
	byName := map[string]axleruntime.Tool{}
	for _, tl := range tools {
		byName[tl.Spec().Name] = tl
	}
	stTool, ok := byName["hylo_status"]
	if !ok {
		t.Fatalf("missing hylo_status tool; got %d tools", len(tools))
	}
	if !stTool.Spec().ReadOnly {
		t.Error("expected hylo_status to be ReadOnly")
	}
	if createTool, ok := byName["hylo_create"]; !ok || createTool.Spec().ReadOnly {
		t.Errorf("expected hylo_create to exist and not be ReadOnly (ok=%v)", ok)
	}
	res, err := stTool.Execute(context.Background(), axleruntime.ToolCall{ID: "c1", Name: "hylo_status", Input: json.RawMessage(`{}`)})
	if err != nil || res.IsError {
		t.Fatalf("hylo_status execute failed: res=%+v err=%v", res, err)
	}
	if !strings.Contains(res.Content, `"notes":9`) {
		t.Errorf("unexpected hylo_status content: %s", res.Content)
	}

	readTool := byName["hylo_read"]
	readRes, err := readTool.Execute(context.Background(), axleruntime.ToolCall{ID: "c-read", Name: "hylo_read", Input: json.RawMessage(`{"path":"/a.md"}`)})
	if err != nil || readRes.IsError {
		t.Fatalf("hylo_read execute failed: res=%+v err=%v", readRes, err)
	}
	if len(readRes.Locations) != 1 || readRes.Locations[0].Path != "/a.md" || readRes.Locations[0].Action != "read" {
		t.Errorf("hylo_read Locations = %+v, want [{Path:/a.md Action:read}]", readRes.Locations)
	}

	reg := &toolRegistrar{runID: "run-native-1"}
	var gotRunID string
	addTool(reg, "check_run", "check run", readOnly, func(ctx context.Context, _ struct{}) (map[string]string, error) {
		gotRunID = runFrom(ctx)
		return map[string]string{"runId": gotRunID}, nil
	})
	if _, err := reg.tools[0].Execute(context.Background(), axleruntime.ToolCall{ID: "c2", Name: "hylo_check_run"}); err != nil {
		t.Fatal(err)
	}
	if gotRunID != "run-native-1" {
		t.Errorf("gotRunID = %q, want run-native-1", gotRunID)
	}
}
