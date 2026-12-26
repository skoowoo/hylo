// Package mcp exposes Hylo's vault tools both as native Axle tools and over
// the external /mcp streamable HTTP endpoint.
package mcp

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"

	"github.com/hardhacker/hylo/internal/build"
	"github.com/hardhacker/hylo/internal/client"
	"github.com/hardhacker/hylo/internal/editorbus"
	"github.com/hardhacker/hylo/internal/notes"
	"github.com/hardhacker/hylo/internal/storage"
	sdk "github.com/modelcontextprotocol/go-sdk/mcp"
	axleruntime "github.com/skoowoo/axle/runtime"
	axletool "github.com/skoowoo/axle/tool"
)

const instructions = `Paths are vault-absolute and start with "/" (e.g. /journal/today.md). ` +
	`Read-style tools also accept a bare filename; if several notes share it, use the full path.`

// AxleToolPrefix namespaces Hylo's native Axle tools so they never collide with
// Axle's built-in workspace tools (read, write, edit, bash).
const AxleToolPrefix = "hylo_"

// RunMetaKey is the RunInput.Meta key carrying Hylo's run ID to shared native Axle tools.
const RunMetaKey = "hyloRunId"

// Option customizes NewHandler / NewServer / NewAxleTools.
type Option func(*options)

type options struct {
	editor *editorbus.Bus
	runID  string
}

// WithEditorBus registers the editor tools, which drive the user's live editor over bus.
func WithEditorBus(b *editorbus.Bus) Option { return func(o *options) { o.editor = b } }

// WithRunID binds an agent run id to all tool calls handled by this server or toolset.
func WithRunID(id string) Option { return func(o *options) { o.runID = id } }

type toolRegistrar struct {
	srv    *sdk.Server
	client *client.Client
	tools  []axleruntime.Tool
	runID  string
}

func registerAll(r *toolRegistrar, c *client.Client, o options) {
	registerNoteTools(r, c)
	registerSampleTool(r, c)
	registerKnowledgeTools(r, c)
	registerExtractTools(r, c)
	registerTagTools(r, c)
	registerShortTools(r, c)
	registerImageTools(r, c)
	registerBotTools(r, c)
	registerAgendaTools(r, c)
	registerAppsTools(r, c)
	registerExploreTools(r, c)
	registerCapabilitiesTool(r, c)
	if o.editor != nil {
		registerEditorTools(r, c, o.editor)
	}
}

// NewAxleTools returns Hylo's tools as native in-process Axle tools, avoiding
// MCP JSON-RPC framing and handshake overhead for the embedded agent.
// Tools read the active run ID from runtime.RunInfoFromContext(ctx), so the
// returned slice can be built once and reused across bots and turns.
func NewAxleTools(c *client.Client, opts ...Option) []axleruntime.Tool {
	var o options
	for _, opt := range opts {
		opt(&o)
	}
	reg := &toolRegistrar{client: c, runID: o.runID}
	registerAll(reg, c, o)
	return reg.tools
}

// NewServer constructs Hylo's MCP server backed by an in-process client.
func NewServer(c *client.Client, opts ...Option) *sdk.Server {
	var o options
	for _, opt := range opts {
		opt(&o)
	}
	srv := sdk.NewServer(&sdk.Implementation{
		Name:    "hylo",
		Version: build.Get().Version,
	}, &sdk.ServerOptions{Instructions: instructions})

	if o.runID != "" {
		runID := o.runID
		srv.AddReceivingMiddleware(func(next sdk.MethodHandler) sdk.MethodHandler {
			return func(ctx context.Context, method string, req sdk.Request) (sdk.Result, error) {
				if runFrom(ctx) == "" {
					ctx = context.WithValue(ctx, runKey{}, runID)
				}
				return next(ctx, method, req)
			}
		})
	}

	registerAll(&toolRegistrar{srv: srv, client: c, runID: o.runID}, c, o)
	return srv
}

// NewHandler returns the MCP endpoint handler for external clients. c talks to the vault in-process.
func NewHandler(c *client.Client, opts ...Option) http.Handler {
	srv := NewServer(c, opts...)

	// Stateless is required to serve the 2026-07-28 protocol version.
	h := sdk.NewStreamableHTTPHandler(func(*http.Request) *sdk.Server { return srv }, &sdk.StreamableHTTPOptions{
		Stateless:    true,
		JSONResponse: true,
	})
	// The spec requires rejecting foreign Origins (DNS rebinding); non-browser clients send none.
	return http.NewCrossOriginProtection().Handler(withRunHeader(h))
}

// RunParam is the endpoint query parameter naming the agent run a client belongs to.
const RunParam = "run"

const runHeader = "X-Hylo-Run"

func withRunHeader(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if run := r.URL.Query().Get(RunParam); run != "" {
			r.Header.Set(runHeader, run)
		} else if v := r.Header.Get(runHeader); strings.Contains(v, "${") {
			r.Header.Del(runHeader)
		}
		h.ServeHTTP(w, r)
	})
}

type runKey struct{}

// runFrom returns the agent run that issued the current tool call, or "".
func runFrom(ctx context.Context) string {
	if run, _ := ctx.Value(runKey{}).(string); run != "" {
		return run
	}
	if info, ok := axleruntime.RunInfoFromContext(ctx); ok {
		if id, _ := info.Meta[RunMetaKey].(string); id != "" {
			return id
		}
		if info.RunID != "" {
			return info.RunID
		}
	}
	return ""
}

// effect is what a tool does to the vault, published as MCP annotations and
// mapped to Axle's ReadOnly flag.
type effect int

const (
	readOnly effect = iota
	additive
	additiveIdempotent
	destructive
	destructiveIdempotent
)

func (e effect) annotations() *sdk.ToolAnnotations {
	if e == readOnly {
		return &sdk.ToolAnnotations{ReadOnlyHint: true}
	}
	// The spec defaults destructiveHint to true, so additive tools must say false.
	d := e == destructive || e == destructiveIdempotent
	return &sdk.ToolAnnotations{
		DestructiveHint: &d,
		IdempotentHint:  e == additiveIdempotent || e == destructiveIdempotent,
	}
}

// addTool registers a tool on either an MCP server or a native Axle tool list.
func addTool[In, Out any](r *toolRegistrar, name, desc string, eff effect, h func(ctx context.Context, in In) (Out, error)) {
	if r.srv != nil {
		t := &sdk.Tool{Name: name, Description: desc, Annotations: eff.annotations()}
		sdk.AddTool(r.srv, t, func(ctx context.Context, req *sdk.CallToolRequest, in In) (*sdk.CallToolResult, Out, error) {
			if req != nil && req.Extra != nil && req.Extra.Header != nil {
				if id := req.Extra.Header.Get(runHeader); id != "" {
					ctx = context.WithValue(ctx, runKey{}, id)
				}
			}
			out, err := h(ctx, in)
			return nil, out, err
		})
		return
	}

	runID := r.runID
	c := r.client
	var opts []axletool.FuncToolOption
	if eff == readOnly {
		opts = append(opts, axletool.FuncToolReadOnly())
	}
	// Omit FuncToolDestructive until Hylo wires an interactive Approver; ModeStandard fails closed on Ask.
	r.tools = append(r.tools, axletool.NewTypedTool[In](AxleToolPrefix+name, desc, func(ctx context.Context, in In) (axleruntime.ToolResult, error) {
		if runID != "" && runFrom(ctx) == "" {
			ctx = context.WithValue(ctx, runKey{}, runID)
		}
		out, err := h(ctx, in)
		if err != nil {
			return axleruntime.ToolResult{}, err
		}
		b, err := json.Marshal(out)
		if err != nil {
			return axleruntime.ToolResult{}, err
		}
		return axleruntime.ToolResult{
			Content:   string(b),
			Locations: toolLocations(c, name, in, out),
		}, nil
	}, opts...))
}

func toolLocations(c *client.Client, name string, in any, out any) []axleruntime.Location {
	action := noteToolAction[name]
	if action == "" {
		return nil
	}
	var p string
	switch v := out.(type) {
	case readOut:
		p = v.Path
	case writeOut:
		p = v.Path
	case pathOut:
		p = v.Path
	case moveOut:
		p = v.NewPath
	case renameOut:
		p = v.NewPath
	case editorReadOut:
		p = v.Path
	case editorTypeOut:
		p = v.Path
	case editorRewriteOut:
		p = v.Path
	case client.ShortEntry:
		if sp, err := storage.ShortPathFromID(v.ID); err == nil {
			p = sp.String()
		}
	}
	if p == "" {
		switch v := in.(type) {
		case shortDeleteReq:
			if sp, err := storage.ShortPathFromID(v.ID); err == nil {
				p = sp.String()
			}
		case extractReq:
			if c != nil {
				p, _ = notes.ResolveLatest(c, v.Path)
			}
		case sectionReq:
			if c != nil {
				p, _ = notes.ResolveLatest(c, v.Path)
			}
		case segmentReq:
			if c != nil {
				p, _ = notes.ResolveLatest(c, v.Path)
			}
		}
	}
	if p == "" {
		return nil
	}
	return []axleruntime.Location{{Path: p, Action: action}}
}
