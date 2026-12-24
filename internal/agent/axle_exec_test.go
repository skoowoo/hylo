package agent

import (
	"context"
	"encoding/json"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	axleagent "github.com/skoowoo/axle/agent"
	"github.com/hardhacker/hylo/internal/config"
)

type scriptedStream struct {
	events []axleagent.ModelEvent
	idx    int
	block  <-chan struct{}
	ctx    context.Context
}

func (s *scriptedStream) Next() (axleagent.ModelEvent, error) {
	if s.block != nil {
		select {
		case <-s.block:
		case <-s.ctx.Done():
			return axleagent.ModelEvent{}, s.ctx.Err()
		}
	}
	if s.idx >= len(s.events) {
		return axleagent.ModelEvent{}, io.EOF
	}
	ev := s.events[s.idx]
	s.idx++
	return ev, nil
}

func (s *scriptedStream) Close() error { return nil }

type scriptedProvider struct {
	mu    sync.Mutex
	calls []axleagent.ModelRequest
	turns func(call int, req axleagent.ModelRequest, ctx context.Context) (axleagent.ModelStream, error)
}

func (p *scriptedProvider) ID() string { return "mock" }

func (p *scriptedProvider) ListModels(context.Context) ([]axleagent.ModelInfo, error) {
	return []axleagent.ModelInfo{{ID: "mock/test", Provider: "mock", Label: "Mock Test", ContextWindow: 128_000}}, nil
}

func (p *scriptedProvider) Stream(ctx context.Context, req axleagent.ModelRequest) (axleagent.ModelStream, error) {
	p.mu.Lock()
	idx := len(p.calls)
	p.calls = append(p.calls, req)
	p.mu.Unlock()
	return p.turns(idx, req, ctx)
}

func TestProbeModels(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	for _, k := range []string{"DEEPSEEK_API_KEY", "ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "AXLE_COMPAT_BASE_URL"} {
		t.Setenv(k, "")
	}
	// Standalone ~/.config/axle/config.toml must not leak into Hylo's provider probing.
	axleDir := filepath.Join(home, ".config", "axle")
	if err := os.MkdirAll(axleDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(axleDir, "config.toml"), []byte("[deepseek]\napi_key = \"sk-standalone\"\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	st := ProbeModels(context.Background(), config.AxleConfig{}, nil)
	if st.Available {
		t.Errorf("expected Available=false when Hylo config & env are empty (must ignore standalone axle config)")
	}

	stFromHyloCfg := ProbeModels(context.Background(), config.AxleConfig{
		Compat: config.AxleCompatConfig{BaseURL: "http://127.0.0.1:1/v1", Model: "local-test"},
	}, nil)
	if !stFromHyloCfg.Available {
		t.Errorf("expected Available=true when Hylo AxleConfig provides a provider")
	}

	t.Setenv("AXLE_COMPAT_BASE_URL", "http://127.0.0.1:1/v1")
	stFromEnv := ProbeModels(context.Background(), config.AxleConfig{}, nil)
	if !stFromEnv.Available {
		t.Errorf("expected Available=true when compat base url env is set")
	}
}

func TestExecAxleStreamingToolsSessionAndEnv(t *testing.T) {
	vault := t.TempDir()
	notePath := filepath.Join(vault, "hello.md")
	if err := os.WriteFile(notePath, []byte("# Hello Vault\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	prov := &scriptedProvider{
		turns: func(call int, req axleagent.ModelRequest, ctx context.Context) (axleagent.ModelStream, error) {
			switch call {
			case 0:
				return &scriptedStream{events: []axleagent.ModelEvent{
					{Type: axleagent.ModelEventThoughtDelta, Delta: "checking note and env"},
					{Type: axleagent.ModelEventToolCall, ToolCall: &axleagent.ToolCall{
						ID:    "tc-1",
						Name:  "read",
						Input: json.RawMessage(`{"path":"hello.md"}`),
					}},
					{Type: axleagent.ModelEventToolCall, ToolCall: &axleagent.ToolCall{
						ID:    "tc-2",
						Name:  "bash",
						Input: json.RawMessage(`{"command":"printf %s \"$HYLO_RUN_ID\""}`),
					}},
					{Type: axleagent.ModelEventDone, StopReason: "tool_use"},
				}}, nil
			case 1:
				return &scriptedStream{events: []axleagent.ModelEvent{
					{Type: axleagent.ModelEventTextDelta, Delta: "Done "},
					{Type: axleagent.ModelEventTextDelta, Delta: "reading."},
					{Type: axleagent.ModelEventUsage, Usage: &axleagent.Usage{InputTokens: 10, OutputTokens: 5}},
					{Type: axleagent.ModelEventDone, StopReason: "end_turn"},
				}}, nil
			default:
				// Second run resuming the same session: verify prior assistant message is in history.
				foundPrev := false
				for _, m := range req.Messages {
					if m.Role == axleagent.RoleAssistant && strings.Contains(m.Text(), "Done reading.") {
						foundPrev = true
					}
				}
				reply := "missing"
				if foundPrev {
					reply = "resumed ok"
				}
				return &scriptedStream{events: []axleagent.ModelEvent{
					{Type: axleagent.ModelEventTextDelta, Delta: reply},
					{Type: axleagent.ModelEventDone, StopReason: "end_turn"},
				}}, nil
			}
		},
	}

	sid := NewSessionID()
	var turn TurnLog
	tracker := NewNoteAccessTracker(vault, vault, nil)
	var toolResults []map[string]any
	emit := func(ev string, data any) {
		if ev != "agent" {
			return
		}
		m, ok := data.(map[string]any)
		if !ok {
			return
		}
		turn.Feed(m)
		if m["type"] == "tool_use" {
			tracker.Feed(m)
		}
		if m["type"] == "tool_result" {
			toolResults = append(toolResults, m)
		}
	}

	gotSID, err := ExecAxle(context.Background(), AxleRunParams{
		Cwd:          vault,
		VaultRoot:    vault,
		Model:        "mock/test",
		Prompt:       "read hello.md",
		Instructions: "You are Hylo.",
		SessionID:    sid,
		Env:          append(os.Environ(), RunEnv+"=run-xyz"),
		Provider:     prov,
		Emit:         emit,
	})
	if err != nil {
		t.Fatalf("ExecAxle failed: %v", err)
	}
	if gotSID != sid {
		t.Errorf("SessionID = %q, want %q", gotSID, sid)
	}
	if got := turn.Answer(); got != "Done reading." {
		t.Errorf("Answer = %q, want %q", got, "Done reading.")
	}
	if entries := tracker.Entries(); len(entries) != 1 || entries[0].Path != "/hello.md" || entries[0].Action != NoteActionRead {
		t.Errorf("NoteAccess entries = %+v, want read /hello.md", entries)
	}
	foundRunID := false
	for _, tr := range toolResults {
		if tr["toolUseId"] == "tc-2" && strings.Contains(tr["content"].(string), "run-xyz") {
			foundRunID = true
		}
	}
	if !foundRunID {
		t.Errorf("expected bash tool to observe HYLO_RUN_ID=run-xyz, got %+v", toolResults)
	}

	// Verify second turn resumes persisted JSONL session under vault/.hylo/axle/sessions.
	var turn2 TurnLog
	_, err = ExecAxle(context.Background(), AxleRunParams{
		Cwd:       vault,
		VaultRoot: vault,
		Model:     "mock/test",
		Prompt:    "follow up",
		SessionID: sid,
		Provider:  prov,
		Emit: func(ev string, data any) {
			if ev == "agent" {
				if m, ok := data.(map[string]any); ok {
					turn2.Feed(m)
				}
			}
		},
	})
	if err != nil {
		t.Fatalf("resumed ExecAxle failed: %v", err)
	}
	if got := turn2.Answer(); got != "resumed ok" {
		t.Errorf("resumed Answer = %q, want %q", got, "resumed ok")
	}
}

func TestExecAxleExtraTools(t *testing.T) {
	vault := t.TempDir()
	type echoIn struct {
		Text string `json:"text"`
	}
	echoTool := axleagent.NewFuncTool[echoIn]("hylo_echo", "echo text", func(_ context.Context, in echoIn) (string, error) {
		return "pong:" + in.Text, nil
	}, axleagent.FuncToolReadOnly())

	prov := &scriptedProvider{
		turns: func(call int, req axleagent.ModelRequest, _ context.Context) (axleagent.ModelStream, error) {
			if call == 0 {
				return &scriptedStream{events: []axleagent.ModelEvent{
					{Type: axleagent.ModelEventToolCall, ToolCall: &axleagent.ToolCall{
						ID:    "tool-1",
						Name:  "hylo_echo",
						Input: json.RawMessage(`{"text":"hi"}`),
					}},
					{Type: axleagent.ModelEventDone, StopReason: "tool_use"},
				}}, nil
			}
			got := ""
			for _, m := range req.Messages {
				for _, b := range m.Blocks {
					if b.Type == axleagent.BlockToolResult && b.ToolResult != nil {
						got += b.ToolResult.Content
					}
				}
			}
			return &scriptedStream{events: []axleagent.ModelEvent{
				{Type: axleagent.ModelEventTextDelta, Delta: got},
				{Type: axleagent.ModelEventDone, StopReason: "end_turn"},
			}}, nil
		},
	}

	var turn TurnLog
	_, err := ExecAxle(context.Background(), AxleRunParams{
		Cwd:        vault,
		VaultRoot:  vault,
		Model:      "mock/test",
		Prompt:     "call hylo tool",
		NoPersist:  true,
		Provider:   prov,
		ExtraTools: []axleagent.Tool{echoTool},
		Emit: func(ev string, data any) {
			if ev == "agent" {
				if m, ok := data.(map[string]any); ok {
					turn.Feed(m)
				}
			}
		},
	})
	if err != nil {
		t.Fatalf("ExecAxle extra tools failed: %v", err)
	}
	if !strings.Contains(turn.Answer(), "pong:hi") {
		t.Errorf("Answer = %q, want pong:hi", turn.Answer())
	}
}

func TestExecAxleCancel(t *testing.T) {
	vault := t.TempDir()
	release := make(chan struct{})
	defer close(release)

	started := make(chan struct{}, 1)
	prov := &scriptedProvider{
		turns: func(_ int, _ axleagent.ModelRequest, ctx context.Context) (axleagent.ModelStream, error) {
			started <- struct{}{}
			return &scriptedStream{block: release, ctx: ctx}, nil
		},
	}

	runCtx, cancel := context.WithCancel(context.Background())
	errCh := make(chan error, 1)
	go func() {
		_, err := ExecAxle(runCtx, AxleRunParams{
			Cwd:       vault,
			VaultRoot: vault,
			Model:     "mock/test",
			Prompt:    "hang",
			NoPersist: true,
			Provider:  prov,
		})
		errCh <- err
	}()

	<-started
	cancel()

	select {
	case err := <-errCh:
		if err == nil {
			t.Fatal("expected cancellation error, got nil")
		}
	case <-time.After(3 * time.Second):
		t.Fatal("ExecAxle did not stop after ctx cancel")
	}
}
