package agent

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/hardhacker/hylo/internal/config"
	"github.com/skoowoo/axle/llmprovider"
	axleperm "github.com/skoowoo/axle/permission"
	axleruntime "github.com/skoowoo/axle/runtime"
	axleskill "github.com/skoowoo/axle/skill"
	axletool "github.com/skoowoo/axle/tool"
)

type scriptedStream struct {
	events []axleruntime.ModelEvent
	idx    int
	block  <-chan struct{}
	ctx    context.Context
}

func (s *scriptedStream) Next() (axleruntime.ModelEvent, error) {
	if s.block != nil {
		select {
		case <-s.block:
		case <-s.ctx.Done():
			return axleruntime.ModelEvent{}, s.ctx.Err()
		}
	}
	if s.idx >= len(s.events) {
		return axleruntime.ModelEvent{}, io.EOF
	}
	ev := s.events[s.idx]
	s.idx++
	return ev, nil
}

func (s *scriptedStream) Close() error { return nil }

type scriptedProvider struct {
	mu    sync.Mutex
	calls []axleruntime.ModelRequest
	turns func(call int, req axleruntime.ModelRequest, ctx context.Context) (axleruntime.ModelStream, error)
}

func (p *scriptedProvider) ID() string { return "mock" }

func (p *scriptedProvider) ListModels(context.Context) ([]axleruntime.ModelInfo, error) {
	return []axleruntime.ModelInfo{{ID: "mock/test", Provider: "mock", Label: "Mock Test", ContextWindow: 128_000}}, nil
}

func (p *scriptedProvider) Stream(ctx context.Context, req axleruntime.ModelRequest) (axleruntime.ModelStream, error) {
	p.mu.Lock()
	idx := len(p.calls)
	p.calls = append(p.calls, req)
	p.mu.Unlock()
	return p.turns(idx, req, ctx)
}

func newTestEngine(t *testing.T, vault string) *AxleEngine {
	t.Helper()
	eng := NewAxleEngine(vault, config.AxleConfig{}, config.Proxy{})
	t.Cleanup(func() { _ = eng.Close() })
	return eng
}

func TestAxleEngineModels(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	for _, k := range append(llmprovider.APIKeyEnvNames(), "AXLE_COMPAT_BASE_URL", "AXLE_COMPAT_API_KEY", "AXLE_COMPAT_MODEL", "AXLE_MODEL") {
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

	eng := newTestEngine(t, "")
	st := eng.Models(context.Background(), true)
	if st.Available {
		t.Errorf("expected Available=false when Hylo config & env are empty (must ignore standalone axle config)")
	}
	wantLabels := map[string]string{
		"deepseek":    "DeepSeek",
		"anthropic":   "Anthropic",
		"openai":      "OpenAI",
		"gemini":      "Google Gemini",
		"opencode-go": "OpenCode Go",
		"compat":      "OpenAI-Compatible",
	}
	for _, p := range st.Providers {
		if want, ok := wantLabels[p.ID]; ok && p.Label != want {
			t.Errorf("provider %q label = %q, want %q", p.ID, p.Label, want)
		}
	}

	eng.Reload(config.AxleConfig{
		Compat: config.AxleCompatConfig{BaseURL: "http://127.0.0.1:1/v1", Model: "local-test"},
	})
	if st := eng.Models(context.Background(), false); !st.Available {
		t.Errorf("expected Available=true after Reload with compat provider")
	}

	t.Setenv("AXLE_COMPAT_BASE_URL", "http://127.0.0.1:1/v1")
	t.Setenv("AXLE_COMPAT_MODEL", "env-compat-model")
	eng.Reload(config.AxleConfig{})
	if st := eng.Models(context.Background(), false); !st.Available || st.DefaultModel != "compat/env-compat-model" {
		t.Errorf("expected Available=true and DefaultModel=compat/env-compat-model from env, got available=%v default=%q", st.Available, st.DefaultModel)
	}
}

func TestAxleEngineStreamingToolsSessionAndEnv(t *testing.T) {
	vault := t.TempDir()
	if err := os.WriteFile(filepath.Join(vault, "hello.md"), []byte("# Hello Vault\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	prov := &scriptedProvider{
		turns: func(call int, req axleruntime.ModelRequest, ctx context.Context) (axleruntime.ModelStream, error) {
			switch call {
			case 0:
				return &scriptedStream{events: []axleruntime.ModelEvent{
					{Type: axleruntime.ModelEventThoughtDelta, Delta: "checking note and env"},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tc-1",
						Name:  "read",
						Input: json.RawMessage(`{"path":"hello.md"}`),
					}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tc-2",
						Name:  "bash",
						Input: json.RawMessage(`{"command":"printf %s \"$HYLO_RUN_ID\""}`),
					}},
					{Type: axleruntime.ModelEventDone, StopReason: "tool_use"},
				}}, nil
			case 1:
				return &scriptedStream{events: []axleruntime.ModelEvent{
					{Type: axleruntime.ModelEventTextDelta, Delta: "Done "},
					{Type: axleruntime.ModelEventTextDelta, Delta: "reading."},
					{Type: axleruntime.ModelEventUsage, Usage: &axleruntime.Usage{InputTokens: 10, OutputTokens: 5}},
					{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
				}}, nil
			default:
				foundPrev := false
				for _, m := range req.Messages {
					if m.Role == axleruntime.RoleAssistant && strings.Contains(m.Text(), "Done reading.") {
						foundPrev = true
					}
				}
				reply := "missing"
				if foundPrev {
					reply = "resumed ok"
				}
				return &scriptedStream{events: []axleruntime.ModelEvent{
					{Type: axleruntime.ModelEventTextDelta, Delta: reply},
					{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
				}}, nil
			}
		},
	}

	eng := newTestEngine(t, vault)
	sid := uuid.NewString()
	var turn TurnLog
	tracker := NewNoteAccessTracker(vault, vault)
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
		if m["type"] == "tool_result" {
			toolResults = append(toolResults, m)
		}
	}

	gotSID, err := eng.Run(context.Background(), AxleRunParams{
		Cwd:                vault,
		VaultRoot:          vault,
		Model:              "mock/test",
		Prompt:             "read hello.md",
		SystemInstructions: "You are Hylo.",
		Reminder:           "Working in vault root.",
		SessionID:          sid,
		Env:                os.Environ(),
		EnvSet:             map[string]string{RunEnv: "run-xyz"},
		Provider:           prov,
		Emit:               emit,
		OnLocations: func(toolName string, locs []axleruntime.Location) {
			tracker.RecordLocations(toolName, locs)
		},
	})
	if err != nil {
		t.Fatalf("Run failed: %v", err)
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
	_, err = eng.Run(context.Background(), AxleRunParams{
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
		t.Fatalf("resumed Run failed: %v", err)
	}
	if got := turn2.Answer(); got != "resumed ok" {
		t.Errorf("resumed Answer = %q, want %q", got, "resumed ok")
	}
}

func TestAxleEngineDeniesHyloInternalTree(t *testing.T) {
	vault := t.TempDir()
	secretDir := filepath.Join(vault, ".hylo")
	if err := os.MkdirAll(secretDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(secretDir, "meta.db"), []byte("secret-data"), 0o600); err != nil {
		t.Fatal(err)
	}

	prov := &scriptedProvider{
		turns: func(call int, _ axleruntime.ModelRequest, _ context.Context) (axleruntime.ModelStream, error) {
			if call == 0 {
				return &scriptedStream{events: []axleruntime.ModelEvent{
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tc-read",
						Name:  "read",
						Input: json.RawMessage(`{"path":".hylo/meta.db"}`),
					}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tc-bash",
						Name:  "bash",
						Input: json.RawMessage(`{"command":"cat .hylo/meta.db"}`),
					}},
					{Type: axleruntime.ModelEventDone, StopReason: "tool_use"},
				}}, nil
			}
			return &scriptedStream{events: []axleruntime.ModelEvent{
				{Type: axleruntime.ModelEventTextDelta, Delta: "blocked"},
				{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
			}}, nil
		},
	}

	eng := newTestEngine(t, vault)
	results := map[string]map[string]any{}
	_, err := eng.Run(context.Background(), AxleRunParams{
		Cwd:       vault,
		VaultRoot: vault,
		Model:     "mock/test",
		Prompt:    "read .hylo",
		NoPersist: true,
		Provider:  prov,
		Emit: func(ev string, data any) {
			if ev == "agent" {
				if m, ok := data.(map[string]any); ok && m["type"] == "tool_result" {
					results[m["toolUseId"].(string)] = m
				}
			}
		},
	})
	if err != nil {
		t.Fatalf("Run failed: %v", err)
	}
	for _, id := range []string{"tc-read", "tc-bash"} {
		tr := results[id]
		if tr == nil || tr["isError"] != true {
			t.Errorf("%s expected isError=true, got %+v", id, tr)
		}
		if content, _ := tr["content"].(string); strings.Contains(content, "secret-data") {
			t.Errorf("%s leaked .hylo content: %q", id, content)
		}
	}
}

func TestAxleEngineStandardBoundariesAndNoApprover(t *testing.T) {
	vault := t.TempDir()
	// LocalFS and agsh both allow os.TempDir() by default, so test outside-workspace boundaries
	// with paths outside both vault and os.TempDir().
	wd, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	outsideFile := filepath.Join(wd, "axle_test.go")
	outsideWrite := filepath.Join(string(filepath.Separator), "nonexistent-outside-root", "escaped.txt")
	skillDir := filepath.Join(t.TempDir(), "my-skill")
	if err := os.MkdirAll(skillDir, 0o755); err != nil {
		t.Fatal(err)
	}
	skillFile := filepath.Join(skillDir, "SKILL.md")
	if err := os.WriteFile(skillFile, []byte("---\nname: my-skill\ndescription: demo\n---\nBody\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	refFile := filepath.Join(skillDir, "ref.txt")
	if err := os.WriteFile(refFile, []byte("skill-ref-ok"), 0o644); err != nil {
		t.Fatal(err)
	}

	prov := &scriptedProvider{
		turns: func(call int, _ axleruntime.ModelRequest, _ context.Context) (axleruntime.ModelStream, error) {
			if call == 0 {
				readOutside, _ := json.Marshal(map[string]string{"path": outsideFile})
				bashReadOut, _ := json.Marshal(map[string]string{"command": "cat " + outsideFile})
				writeOutside, _ := json.Marshal(map[string]string{"path": outsideWrite, "content": "nope"})
				bashWriteOut, _ := json.Marshal(map[string]string{"command": "echo nope > " + outsideWrite})
				bashRmRf, _ := json.Marshal(map[string]string{"command": "rm -rf sub"})
				bashGitPush, _ := json.Marshal(map[string]string{"command": "git push origin main"})
				readSkillRef, _ := json.Marshal(map[string]string{"path": refFile})
				writeSkillRef, _ := json.Marshal(map[string]string{"path": refFile, "content": "tampered"})
				return &scriptedStream{events: []axleruntime.ModelEvent{
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{ID: "tc-read-out", Name: "read", Input: readOutside}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{ID: "tc-bash-read-out", Name: "bash", Input: bashReadOut}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{ID: "tc-write-out", Name: "write", Input: writeOutside}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{ID: "tc-bash-write-out", Name: "bash", Input: bashWriteOut}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{ID: "tc-rmrf", Name: "bash", Input: bashRmRf}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{ID: "tc-push", Name: "bash", Input: bashGitPush}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{ID: "tc-read-skill", Name: "read", Input: readSkillRef}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{ID: "tc-write-skill", Name: "write", Input: writeSkillRef}},
					{Type: axleruntime.ModelEventDone, StopReason: "tool_use"},
				}}, nil
			}
			return &scriptedStream{events: []axleruntime.ModelEvent{
				{Type: axleruntime.ModelEventTextDelta, Delta: "done"},
				{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
			}}, nil
		},
	}

	eng := newTestEngine(t, vault)
	results := map[string]map[string]any{}
	_, err = eng.Run(context.Background(), AxleRunParams{
		Cwd:       vault,
		VaultRoot: vault,
		Model:     "mock/test",
		Prompt:    "check standard boundaries",
		NoPersist: true,
		Skills: []axleskill.Source{
			axleskill.NewMetaSource(axleskill.Meta{Name: "my-skill", Description: "demo", Path: skillFile}),
		},
		Provider: prov,
		Emit: func(ev string, data any) {
			if ev == "agent" {
				if m, ok := data.(map[string]any); ok && m["type"] == "tool_result" {
					results[m["toolUseId"].(string)] = m
				}
			}
		},
	})
	if err != nil {
		t.Fatalf("Run failed: %v", err)
	}
	for _, id := range []string{"tc-read-out", "tc-bash-read-out", "tc-write-out", "tc-bash-write-out", "tc-rmrf", "tc-push", "tc-write-skill"} {
		tr := results[id]
		if tr == nil || tr["isError"] != true {
			t.Errorf("%s expected error under standard mode with no Approver, got %+v", id, tr)
		}
		if content, _ := tr["content"].(string); strings.Contains(content, "package agent") {
			t.Errorf("%s leaked outside-vault data: %q", id, content)
		}
	}
	if _, err := os.Stat(outsideWrite); !os.IsNotExist(err) {
		t.Fatalf("outside write escaped workspace: %s", outsideWrite)
	}
	if tr := results["tc-read-skill"]; tr == nil || tr["isError"] == true || !strings.Contains(tr["content"].(string), "skill-ref-ok") {
		t.Errorf("tc-read-skill expected skill dir read to succeed, got %+v", tr)
	}
}

func TestAxleEnginePermissionModeReadOnly(t *testing.T) {
	vault := t.TempDir()
	prov := &scriptedProvider{
		turns: func(call int, _ axleruntime.ModelRequest, _ context.Context) (axleruntime.ModelStream, error) {
			if call == 0 {
				return &scriptedStream{events: []axleruntime.ModelEvent{
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tc-write",
						Name:  "write",
						Input: json.RawMessage(`{"path":"note.md","content":"hello"}`),
					}},
					{Type: axleruntime.ModelEventDone, StopReason: "tool_use"},
				}}, nil
			}
			return &scriptedStream{events: []axleruntime.ModelEvent{
				{Type: axleruntime.ModelEventTextDelta, Delta: "blocked"},
				{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
			}}, nil
		},
	}

	eng := newTestEngine(t, vault)
	var writeResult map[string]any
	_, err := eng.Run(context.Background(), AxleRunParams{
		Cwd:            vault,
		VaultRoot:      vault,
		Model:          "mock/test",
		Prompt:         "try write in readonly",
		NoPersist:      true,
		PermissionMode: axleperm.ModeReadOnly,
		Provider:       prov,
		Emit: func(ev string, data any) {
			if ev == "agent" {
				if m, ok := data.(map[string]any); ok && m["type"] == "tool_result" && m["toolUseId"] == "tc-write" {
					writeResult = m
				}
			}
		},
	})
	if err != nil {
		t.Fatalf("Run readonly failed: %v", err)
	}
	if writeResult == nil || writeResult["isError"] != true {
		t.Fatalf("expected write to be denied in readonly mode, got %+v", writeResult)
	}
}

func TestAxleEngineExtraTools(t *testing.T) {
	vault := t.TempDir()
	type echoIn struct {
		Text string `json:"text"`
	}
	echoTool := axletool.NewFunc[echoIn]("hylo_echo", "echo text", func(_ context.Context, in echoIn) (string, error) {
		return "pong:" + in.Text, nil
	}, axletool.WithReadOnly())
	writeTool := axletool.NewFunc[echoIn]("hylo_mutate", "mutate text", func(_ context.Context, in echoIn) (string, error) {
		return "mutated:" + in.Text, nil
	})

	prov := &scriptedProvider{
		turns: func(call int, req axleruntime.ModelRequest, _ context.Context) (axleruntime.ModelStream, error) {
			if call == 0 {
				return &scriptedStream{events: []axleruntime.ModelEvent{
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tool-1",
						Name:  "hylo_echo",
						Input: json.RawMessage(`{"text":"hi"}`),
					}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tool-2",
						Name:  "hylo_mutate",
						Input: json.RawMessage(`{"text":"ok"}`),
					}},
					{Type: axleruntime.ModelEventDone, StopReason: "tool_use"},
				}}, nil
			}
			got := ""
			for _, m := range req.Messages {
				for _, b := range m.Blocks {
					if b.Type == axleruntime.BlockToolResult && b.ToolResult != nil {
						got += b.ToolResult.TextContent() + ";"
					}
				}
			}
			return &scriptedStream{events: []axleruntime.ModelEvent{
				{Type: axleruntime.ModelEventTextDelta, Delta: got},
				{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
			}}, nil
		},
	}

	eng := newTestEngine(t, vault)
	var turn TurnLog
	_, err := eng.Run(context.Background(), AxleRunParams{
		Cwd:        vault,
		VaultRoot:  vault,
		Model:      "mock/test",
		Prompt:     "call hylo tool",
		NoPersist:  true,
		Provider:   prov,
		ExtraTools: []axleruntime.Tool{echoTool, writeTool},
		Emit: func(ev string, data any) {
			if ev == "agent" {
				if m, ok := data.(map[string]any); ok {
					turn.Feed(m)
				}
			}
		},
	})
	if err != nil {
		t.Fatalf("Run extra tools failed: %v", err)
	}
	if !strings.Contains(turn.Answer(), "pong:hi") || !strings.Contains(turn.Answer(), "mutated:ok") {
		t.Errorf("Answer = %q, want pong:hi and mutated:ok", turn.Answer())
	}
}

func TestAxleEngineSkillsAndEnvScrubbing(t *testing.T) {
	vault := t.TempDir()
	skillDir := filepath.Join(t.TempDir(), "demo-skill")
	if err := os.MkdirAll(skillDir, 0o755); err != nil {
		t.Fatal(err)
	}
	skillFile := filepath.Join(skillDir, "SKILL.md")
	if err := os.WriteFile(skillFile, []byte("---\nname: demo-skill\ndescription: demo\n---\nSkill body instructions.\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	prov := &scriptedProvider{
		turns: func(call int, _ axleruntime.ModelRequest, _ context.Context) (axleruntime.ModelStream, error) {
			if call == 0 {
				return &scriptedStream{events: []axleruntime.ModelEvent{
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tc-skill",
						Name:  "load_skill",
						Input: json.RawMessage(`{"name":"demo-skill"}`),
					}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tc-env",
						Name:  "bash",
						Input: json.RawMessage(`{"command":"printf '%s|%s' \"$WEREAD_API_KEY\" \"$ANTHROPIC_API_KEY\""}`),
					}},
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tc-rmrf",
						Name:  "bash",
						Input: json.RawMessage(`{"command":"rm -rf sub"}`),
					}},
					{Type: axleruntime.ModelEventDone, StopReason: "tool_use"},
				}}, nil
			}
			return &scriptedStream{events: []axleruntime.ModelEvent{
				{Type: axleruntime.ModelEventTextDelta, Delta: "ok"},
				{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
			}}, nil
		},
	}

	eng := newTestEngine(t, vault)
	results := map[string]map[string]any{}
	_, err := eng.Run(context.Background(), AxleRunParams{
		Cwd:       vault,
		VaultRoot: vault,
		Model:     "mock/test",
		Prompt:    "use skill and app env",
		NoPersist: true,
		Env:       append(os.Environ(), "ANTHROPIC_API_KEY=sk-ant-host-secret"),
		EnvSet:    map[string]string{"WEREAD_API_KEY": "wrk-test-123"},
		Skills: []axleskill.Source{
			axleskill.NewMetaSource(axleskill.Meta{
				Name:        "demo-skill",
				Description: "demo",
				Path:        skillFile,
			}),
		},
		Provider: prov,
		Emit: func(ev string, data any) {
			if ev == "agent" {
				if m, ok := data.(map[string]any); ok && m["type"] == "tool_result" {
					results[m["toolUseId"].(string)] = m
				}
			}
		},
	})
	if err != nil {
		t.Fatalf("Run failed: %v", err)
	}
	if tr := results["tc-skill"]; tr == nil || tr["isError"] == true || !strings.Contains(tr["content"].(string), "Skill body instructions.") {
		t.Errorf("load_skill result = %+v, want skill body", tr)
	}
	if tr := results["tc-env"]; tr == nil || tr["isError"] == true || strings.TrimSpace(tr["content"].(string)) != "wrk-test-123|" {
		t.Errorf("app env result = %+v, want WEREAD_API_KEY preserved and ANTHROPIC_API_KEY scrubbed", tr)
	}
	if tr := results["tc-rmrf"]; tr == nil || tr["isError"] != true {
		t.Errorf("destructive rm -rf result = %+v, want denied by default agsh 8/10 baseline", tr)
	}
}

func TestMergeShellEnv(t *testing.T) {
	t.Setenv("HYLO_HOST_TEST_KEEP", "kept")
	base, allow := mergeShellEnv(nil, map[string]string{"WEREAD_API_KEY": "wrk-1", "HYLO_RUN_ID": "run-1"})
	if len(allow) != 2 || allow[0] != "HYLO_RUN_ID" || allow[1] != "WEREAD_API_KEY" {
		t.Fatalf("allow = %v, want [HYLO_RUN_ID WEREAD_API_KEY]", allow)
	}
	got := map[string]string{}
	for _, kv := range base {
		if k, v, ok := strings.Cut(kv, "="); ok {
			got[k] = v
		}
	}
	if got["HYLO_HOST_TEST_KEEP"] != "kept" || got["WEREAD_API_KEY"] != "wrk-1" || got["HYLO_RUN_ID"] != "run-1" {
		t.Fatalf("merged env missing expected entries: kept=%q weread=%q run=%q", got["HYLO_HOST_TEST_KEEP"], got["WEREAD_API_KEY"], got["HYLO_RUN_ID"])
	}

	overridden, _ := mergeShellEnv([]string{"WEREAD_API_KEY=old", "WEREAD_API_KEY=dup", "ANTHROPIC_API_KEY=secret"}, map[string]string{"WEREAD_API_KEY": "new"})
	count := 0
	for _, kv := range overridden {
		if strings.HasPrefix(kv, "WEREAD_API_KEY=") {
			count++
			if kv != "WEREAD_API_KEY=new" {
				t.Errorf("unexpected override entry %q", kv)
			}
		}
	}
	if count != 1 {
		t.Errorf("WEREAD_API_KEY appeared %d times, want 1", count)
	}
}

func TestAxleEngineCachedHarnessContextWindowResetOnUnknownModel(t *testing.T) {
	vault := t.TempDir()
	eng := newTestEngine(t, vault)
	prov := &scriptedProvider{
		turns: func(_ int, _ axleruntime.ModelRequest, _ context.Context) (axleruntime.ModelStream, error) {
			return &scriptedStream{events: []axleruntime.ModelEvent{
				{Type: axleruntime.ModelEventTextDelta, Delta: "ok"},
				{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
			}}, nil
		},
	}
	eng.Router().Register(prov)
	eng.Reload(config.AxleConfig{
		Compat: config.AxleCompatConfig{BaseURL: "http://127.0.0.1:1/v1", Model: "local"},
	})

	if _, err := eng.Run(context.Background(), AxleRunParams{
		BotKey:    "bot-cw:chat",
		Cwd:       vault,
		VaultRoot: vault,
		Model:     "mock/claude-sonnet-4-5",
		Prompt:    "turn 1",
		NoPersist: true,
	}); err != nil {
		t.Fatalf("turn 1 failed: %v", err)
	}
	eng.mu.Lock()
	cw1 := eng.harnesses["bot-cw:chat"].h.Agent.ContextWindow()
	eng.mu.Unlock()
	if cw1 <= 0 {
		t.Fatalf("expected positive preset context window on known model, got %d", cw1)
	}

	if _, err := eng.Run(context.Background(), AxleRunParams{
		BotKey:    "bot-cw:chat",
		Cwd:       vault,
		VaultRoot: vault,
		Model:     "mock/custom-unknown-model",
		Prompt:    "turn 2",
		NoPersist: true,
	}); err != nil {
		t.Fatalf("turn 2 failed: %v", err)
	}
	eng.mu.Lock()
	cw2 := eng.harnesses["bot-cw:chat"].h.Agent.ContextWindow()
	eng.mu.Unlock()
	if cw2 != 0 {
		t.Fatalf("expected ContextWindow reset to 0 for unknown model, got %d", cw2)
	}
}

func TestAxleEngineOneShotDisableWorkspace(t *testing.T) {
	var seenTools []string
	var seenPrefix string
	prov := &scriptedProvider{
		turns: func(_ int, req axleruntime.ModelRequest, _ context.Context) (axleruntime.ModelStream, error) {
			seenPrefix = req.System.StaticPrefix
			for _, tl := range req.Tools {
				seenTools = append(seenTools, tl.Name)
			}
			return &scriptedStream{events: []axleruntime.ModelEvent{
				{Type: axleruntime.ModelEventTextDelta, Delta: "hello"},
				{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
			}}, nil
		},
	}

	eng := newTestEngine(t, "")
	var turn TurnLog
	_, err := eng.Run(context.Background(), AxleRunParams{
		Cwd:              t.TempDir(),
		Model:            "mock/test",
		Prompt:           "say hello",
		NoPersist:        true,
		DisableWorkspace: true,
		Provider:         prov,
		Emit: func(ev string, data any) {
			if ev == "agent" {
				if m, ok := data.(map[string]any); ok {
					turn.Feed(m)
				}
			}
		},
	})
	if err != nil {
		t.Fatalf("Run DisableWorkspace failed: %v", err)
	}
	if turn.Answer() != "hello" {
		t.Errorf("Answer = %q, want hello", turn.Answer())
	}
	if seenPrefix != "" {
		t.Errorf("expected empty StaticPrefix for tool-less one-shot without SystemInstructions, got %q", seenPrefix)
	}
	if len(seenTools) != 0 {
		t.Errorf("expected zero tools when DisableWorkspace=true, got %v", seenTools)
	}
}

func TestAxleEngineCancel(t *testing.T) {
	vault := t.TempDir()
	release := make(chan struct{})
	defer close(release)

	started := make(chan struct{}, 1)
	prov := &scriptedProvider{
		turns: func(_ int, _ axleruntime.ModelRequest, ctx context.Context) (axleruntime.ModelStream, error) {
			started <- struct{}{}
			return &scriptedStream{block: release, ctx: ctx}, nil
		},
	}

	eng := newTestEngine(t, vault)
	runCtx, cancel := context.WithCancel(context.Background())
	errCh := make(chan error, 1)
	go func() {
		_, err := eng.Run(runCtx, AxleRunParams{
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
		t.Fatal("Run did not stop after ctx cancel")
	}
}

func TestAxleEngineCachedHarnessReloadAndSessionGC(t *testing.T) {
	vault := t.TempDir()
	eng := newTestEngine(t, vault)

	var seenRuns []string
	var mu sync.Mutex
	runTool := axletool.NewResultFunc[struct{}]("hylo_run_echo", "echo run id from ctx", func(ctx context.Context, _ struct{}) (axleruntime.ToolResult, error) {
		info, _ := axleruntime.RunInfoFromContext(ctx)
		id, _ := info.Meta["hyloRunId"].(string)
		mu.Lock()
		seenRuns = append(seenRuns, id)
		mu.Unlock()
		return axleruntime.ToolResult{
			Content:   "run:" + id,
			Locations: []axleruntime.Location{{Path: "/journal/today.md", Action: "write"}},
		}, nil
	})

	prov := &scriptedProvider{
		turns: func(call int, _ axleruntime.ModelRequest, _ context.Context) (axleruntime.ModelStream, error) {
			if call%2 == 0 {
				return &scriptedStream{events: []axleruntime.ModelEvent{
					{Type: axleruntime.ModelEventToolCall, ToolCall: &axleruntime.ToolCall{
						ID:    "tc-1",
						Name:  "hylo_run_echo",
						Input: json.RawMessage(`{}`),
					}},
					{Type: axleruntime.ModelEventDone, StopReason: "tool_use"},
				}}, nil
			}
			return &scriptedStream{events: []axleruntime.ModelEvent{
				{Type: axleruntime.ModelEventTextDelta, Delta: "ok"},
				{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
			}}, nil
		},
	}
	eng.Router().Register(prov)

	eng.Reload(config.AxleConfig{
		Compat: config.AxleCompatConfig{BaseURL: "http://127.0.0.1:1/v1", Model: "local"},
	})

	var preparedCount, closedCount int
	prepare := func() (map[string]string, func()) {
		preparedCount++
		return map[string]string{"HYLO_BOT_TOKEN": "tok-1"}, func() { closedCount++ }
	}

	sid := uuid.NewString()
	tracker := NewNoteAccessTracker(vault, vault)
	var toolResultEvents []map[string]any

	// Turn 1: opens and caches bot Harness.
	if _, err := eng.Run(context.Background(), AxleRunParams{
		BotKey:             "bot-1:chat",
		Cwd:                vault,
		VaultRoot:          vault,
		Model:              "mock/test",
		Prompt:             "turn 1",
		SystemInstructions: "You are Bot 1.",
		SessionID:          sid,
		PrepareBotEnv:      prepare,
		Meta:               map[string]any{"hyloRunId": "run-1"},
		ExtraTools:         []axleruntime.Tool{runTool},
		Emit: func(ev string, data any) {
			if ev == "agent" {
				if m, ok := data.(map[string]any); ok && m["type"] == "tool_result" {
					toolResultEvents = append(toolResultEvents, m)
				}
			}
		},
		OnLocations: func(toolName string, locs []axleruntime.Location) {
			tracker.RecordLocations(toolName, locs)
		},
	}); err != nil {
		t.Fatalf("turn 1 failed: %v", err)
	}
	if eng.CachedSlots() != 1 || preparedCount != 1 || closedCount != 0 {
		t.Fatalf("after turn 1: slots=%d prepared=%d closed=%d, want 1/1/0", eng.CachedSlots(), preparedCount, closedCount)
	}
	if entries := tracker.Entries(); len(entries) != 1 || entries[0].Path != "/journal/today.md" || entries[0].Action != NoteActionWrite {
		t.Fatalf("NoteAccess from TypedTool Locations = %+v, want write /journal/today.md", entries)
	}
	if len(toolResultEvents) != 1 || toolResultEvents[0]["locations"] != nil {
		t.Fatalf("tool_result SSE payload should not leak internal locations: %+v", toolResultEvents)
	}

	// Hot-reload API keys on Router: cached bot Harness must NOT be rebuilt.
	eng.Reload(config.AxleConfig{
		DeepSeek: config.AxleProviderConfig{APIKey: "sk-new-key"},
		Compat:   config.AxleCompatConfig{BaseURL: "http://127.0.0.1:1/v1", Model: "local"},
	})

	// Turn 2 on same BotKey: reuses the exact same cached Harness with a new RunID in Meta.
	if _, err := eng.Run(context.Background(), AxleRunParams{
		BotKey:             "bot-1:chat",
		Cwd:                vault,
		VaultRoot:          vault,
		Model:              "mock/test",
		Prompt:             "turn 2",
		SystemInstructions: "You are Bot 1.",
		SessionID:          sid,
		PrepareBotEnv:      prepare,
		Meta:               map[string]any{"hyloRunId": "run-2"},
		ExtraTools:         []axleruntime.Tool{runTool},
	}); err != nil {
		t.Fatalf("turn 2 failed: %v", err)
	}
	if preparedCount != 1 || closedCount != 0 {
		t.Fatalf("expected Harness reuse after Router.Reload: prepared=%d closed=%d, want 1/0", preparedCount, closedCount)
	}
	mu.Lock()
	gotRuns := append([]string(nil), seenRuns...)
	mu.Unlock()
	if len(gotRuns) != 2 || gotRuns[0] != "run-1" || gotRuns[1] != "run-2" {
		t.Fatalf("tool observed run IDs %v, want [run-1 run-2]", gotRuns)
	}

	// Turn 3 with changed SystemInstructions: retires and closes old Harness, builds new one.
	if _, err := eng.Run(context.Background(), AxleRunParams{
		BotKey:             "bot-1:chat",
		Cwd:                vault,
		VaultRoot:          vault,
		Model:              "mock/test",
		Prompt:             "turn 3",
		SystemInstructions: "You are Bot 1 v2.",
		SessionID:          sid,
		PrepareBotEnv:      prepare,
		Meta:               map[string]any{"hyloRunId": "run-3"},
		ExtraTools:         []axleruntime.Tool{runTool},
	}); err != nil {
		t.Fatalf("turn 3 failed: %v", err)
	}
	if preparedCount != 2 || closedCount != 1 {
		t.Fatalf("expected stale Harness replacement: prepared=%d closed=%d, want 2/1", preparedCount, closedCount)
	}

	// Session deletion + GCBlobs removes the persisted JSONL session file cleanly.
	sessionFile := filepath.Join(vault, ".hylo", "axle", "sessions", sid+".jsonl")
	if _, err := os.Stat(sessionFile); err != nil {
		t.Fatalf("expected persisted session file %s: %v", sessionFile, err)
	}
	if err := eng.DeleteSession(sid); err != nil {
		t.Fatalf("DeleteSession: %v", err)
	}
	if _, err := os.Stat(sessionFile); !os.IsNotExist(err) {
		t.Fatalf("session file still exists after DeleteSession: %v", err)
	}
	if _, err := eng.GCBlobs(); err != nil {
		t.Fatalf("GCBlobs: %v", err)
	}

	// InvalidateBot closes the remaining cached Harness.
	eng.InvalidateBot("bot-1")
	if eng.CachedSlots() != 0 || closedCount != 2 {
		t.Fatalf("after InvalidateBot: slots=%d closed=%d, want 0/2", eng.CachedSlots(), closedCount)
	}
}

type mockClassifiedErr struct {
	msg       string
	kind      axleruntime.ErrorKind
	retryable bool
}

func (e mockClassifiedErr) Error() string                    { return e.msg }
func (e mockClassifiedErr) ErrorKind() axleruntime.ErrorKind { return e.kind }
func (e mockClassifiedErr) Retryable() bool                  { return e.retryable }

func TestAxleEventBridgeStructuredErrorAndCompact(t *testing.T) {
	var events []map[string]any
	sink := newAxleEventBridge(func(ev string, data any) {
		if ev == "agent" {
			if m, ok := data.(map[string]any); ok {
				events = append(events, m)
			}
		}
	}, nil)

	sink.Emit(axleruntime.Event{
		Type:    axleruntime.EventCompactEnd,
		Compact: &axleruntime.CompactInfo{BeforeTokens: 120_000, AfterTokens: 32_000},
	})
	sink.Emit(axleruntime.Event{
		Type:      axleruntime.EventError,
		Error:     "invalid api key",
		ErrorKind: axleruntime.ErrKindAuth,
		Retryable: false,
	})
	sink.Emit(axleruntime.Event{
		Type:      axleruntime.EventError,
		Error:     "rate limited",
		ErrorKind: axleruntime.ErrKindRateLimit,
		Retryable: true,
	})

	if len(events) != 3 {
		t.Fatalf("got %d events, want 3: %+v", len(events), events)
	}
	if events[0]["type"] != "compact" || events[0]["beforeTokens"] != 120_000 || events[0]["afterTokens"] != 32_000 {
		t.Errorf("compact event = %+v", events[0])
	}
	if events[1]["type"] != "error" || events[1]["errorKind"] != "auth" {
		t.Errorf("auth error event = %+v", events[1])
	}
	if events[2]["errorKind"] != "rate_limit" || events[2]["retryable"] != true {
		t.Errorf("rate_limit error event = %+v", events[2])
	}

	kind, retryable := axleruntime.ClassifyError(errors.Join(mockClassifiedErr{
		msg: "boom", kind: axleruntime.ErrKindNetwork, retryable: true,
	}))
	if kind != axleruntime.ErrKindNetwork || !retryable {
		t.Errorf("ClassifyError = (%q, %v), want (network, true)", kind, retryable)
	}
}

func TestAxleEngineDefaultReasoningAndValidation(t *testing.T) {
	vault := t.TempDir()
	var seen []axleruntime.ReasoningEffort
	prov := &scriptedProvider{
		turns: func(_ int, req axleruntime.ModelRequest, _ context.Context) (axleruntime.ModelStream, error) {
			seen = append(seen, req.Reasoning)
			return &scriptedStream{events: []axleruntime.ModelEvent{
				{Type: axleruntime.ModelEventTextDelta, Delta: "ok"},
				{Type: axleruntime.ModelEventDone, StopReason: "end_turn"},
			}}, nil
		},
	}

	eng := newTestEngine(t, vault)
	if DefaultReasoning != axleruntime.ReasoningLow {
		t.Fatalf("DefaultReasoning = %q, want %q", DefaultReasoning, axleruntime.ReasoningLow)
	}

	// Unspecified reasoning defaults to low on both workspace and one-shot turns.
	for _, disableWS := range []bool{false, true} {
		if _, err := eng.Run(context.Background(), AxleRunParams{
			Cwd:              vault,
			VaultRoot:        vault,
			Model:            "mock/test",
			Prompt:           "hi",
			NoPersist:        true,
			DisableWorkspace: disableWS,
			Provider:         prov,
		}); err != nil {
			t.Fatalf("Run (disableWS=%v): %v", disableWS, err)
		}
	}
	if _, err := eng.Run(context.Background(), AxleRunParams{
		Cwd:       vault,
		VaultRoot: vault,
		Model:     "mock/test",
		Reasoning: axleruntime.ReasoningHigh,
		Prompt:    "hi",
		NoPersist: true,
		Provider:  prov,
	}); err != nil {
		t.Fatalf("Run (override high): %v", err)
	}

	want := []axleruntime.ReasoningEffort{axleruntime.ReasoningLow, axleruntime.ReasoningLow, axleruntime.ReasoningHigh}
	if len(seen) != len(want) {
		t.Fatalf("seen reasoning = %v, want %v", seen, want)
	}
	for i := range want {
		if seen[i] != want[i] {
			t.Errorf("call %d reasoning = %q, want %q", i, seen[i], want[i])
		}
	}

	for _, bad := range []axleruntime.ReasoningEffort{"default", "off", "minimal", "xhigh", "turbo"} {
		if _, err := eng.Run(context.Background(), AxleRunParams{
			Cwd:       vault,
			VaultRoot: vault,
			Model:     "mock/test",
			Reasoning: bad,
			Prompt:    "hi",
			NoPersist: true,
			Provider:  prov,
		}); err == nil {
			t.Errorf("expected error for invalid reasoning %q, got nil", bad)
		}
	}
}
