package handler

import (
	"github.com/hardhacker/hylo/internal/config"
)

// SchemaField describes one editable configuration key for GET /api/config/schema.
type SchemaField struct {
	Key         string         `json:"key"`
	Type        string         `json:"type"` // string | int | bool | duration | string_list
	Section     string         `json:"section"`
	Label       string         `json:"label"`
	Description string         `json:"description"`
	Default     any            `json:"default,omitempty"`
	Sensitive   bool           `json:"sensitive,omitempty"`
	Multiline   bool           `json:"multiline,omitempty"`
	Enum        []string       `json:"enum,omitempty"`
	Constraints map[string]int `json:"constraints,omitempty"` // min / max where applicable (e.g. port)
	Vault       bool           `json:"vault,omitempty"`       // saved in the open vault's .hylo/config.toml
}

func buildConfigSchema() []SchemaField {
	return []SchemaField{
		{Key: "server.host", Type: "string", Section: "server", Label: "Bind host",
			Description: "TCP listener address (IPv4 literal or hostname)."},
		{Key: "server.port", Type: "int", Section: "server", Label: "Port",
			Description: "TCP port; use 0 to disable the HTTP listener entirely.",
			Default:     54321, Constraints: map[string]int{"min": 0, "max": 65535}},
		{Key: "server.cert_file", Type: "string", Section: "server", Label: "TLS certificate",
			Description: "Path to PEM certificate file; enable HTTPS together with key_file.",
			Default:     ""},
		{Key: "server.key_file", Type: "string", Section: "server", Label: "TLS key",
			Description: "Path to PEM private key; enable HTTPS together with cert_file.",
			Default:     ""},
		{Key: "server.api_key", Type: "string", Section: "server", Label: "API key",
			Description: "If set, every request needs this key (X-Hylo-API-Key header, or browser login). Generated automatically on first start; see `hylo auth show`.",
			Sensitive:   true, Default: ""},
		{Key: "server.read_timeout", Type: "int", Section: "server", Label: "Read timeout (s)",
			Description: "HTTP server read deadline in seconds.",
			Default:     60, Constraints: map[string]int{"min": 0}},
		{Key: "server.write_timeout", Type: "int", Section: "server", Label: "Write timeout (s)",
			Description: "HTTP server write deadline in seconds.",
			Default:     60, Constraints: map[string]int{"min": 0}},
		{Key: "server.proxy", Type: "string", Section: "proxy", Label: "Proxy",
			Description: "HTTP or HTTPS proxy for Discord, Telegram, link previews, remote images, WeChat, and git. Example: http://127.0.0.1:7890. Leave empty to connect directly. Restart to apply.",
			Default:     ""},

		{Key: "vault.path", Type: "string", Section: "vault", Label: "Vault root",
			Description: "Filesystem root directory for markdown notes (~ allowed).",
			Default:     config.DefaultVaultPath},

		{Key: "log.level", Type: "string", Section: "log", Label: "Log level",
			Description: "Minimum log verbosity.",
			Default:     "info",
			Enum:        []string{"debug", "info", "warn", "error"}},
		{Key: "log.format", Type: "string", Section: "log", Label: "Log format",
			Description: "Structured JSON or human-readable text.",
			Default:     "text",
			Enum:        []string{"text", "json"}},

		{Key: "plugins.search.use_jieba", Type: "bool", Section: "plugins.search", Label: "Use jieba",
			Description: "Enable Chinese tokenisation for search (~50 MB + ~1s startup).",
			Default:     false},
		{Key: "plugins.search.exclude_prefixes", Type: "string_list", Section: "plugins.search", Label: "Exclude prefixes",
			Description: "Vault-absolute path prefixes skipped by the search index.", Default: []string{}},

		{Key: "plugins.git_sync.enabled", Type: "bool", Section: "plugins.git_sync", Label: "Git sync enabled",
			Description: "When true, changes commit and optionally push to remote.", Default: false},
		{Key: "plugins.git_sync.remote", Type: "string", Section: "plugins.git_sync", Label: "Remote URL",
			Description: "HTTPS remote URL Hylo pushes to and pulls from, as its own remote; the repository's origin is left alone. Empty keeps commits local.", Default: ""},
		{Key: "plugins.git_sync.branch", Type: "string", Section: "plugins.git_sync", Label: "Branch",
			Description: "Branch Hylo commits to, and pushes and pulls when a remote is set. Required when git sync is enabled.", Default: ""},
		{Key: "plugins.git_sync.auth_token", Type: "string", Section: "plugins.git_sync", Label: "HTTPS token",
			Description: "Personal access token (PAT) used as the HTTPS password.",
			Sensitive:   true, Default: ""},
		{Key: "plugins.git_sync.auto_commit", Type: "bool", Section: "plugins.git_sync", Label: "Auto commit",
			Description: "Batch commits after edits inside the debounce window.", Default: true},
		{Key: "plugins.git_sync.debounce", Type: "duration", Section: "plugins.git_sync", Label: "Debounce",
			Description: "Quiet period before flushing a batch commit (Go duration format).",
			Default:     "5m"},
		{Key: "plugins.git_sync.sync_interval", Type: "duration", Section: "plugins.git_sync", Label: "Sync interval",
			Description: "Pull/push interval; empty or 0 disables periodic remote sync.", Default: "24h"},

		{Key: "axle.default_model", Type: "string", Section: "axle", Label: "Default model",
			Description: "Model used when a bot selects Default (provider/model, e.g. deepseek/deepseek-flash, anthropic/claude-sonnet-4-5).",
			Default:     ""},
		{Key: "axle.deepseek.api_key", Type: "string", Section: "axle", Label: "DeepSeek API key",
			Description: "API key for DeepSeek models (or set DEEPSEEK_API_KEY).",
			Sensitive:   true, Default: ""},
		{Key: "axle.deepseek.base_url", Type: "string", Section: "axle", Label: "DeepSeek base URL",
			Description: "Optional custom endpoint for DeepSeek.", Default: ""},
		{Key: "axle.anthropic.api_key", Type: "string", Section: "axle", Label: "Anthropic API key",
			Description: "API key for Claude models (or set ANTHROPIC_API_KEY).",
			Sensitive:   true, Default: ""},
		{Key: "axle.anthropic.base_url", Type: "string", Section: "axle", Label: "Anthropic base URL",
			Description: "Optional custom endpoint for Anthropic.", Default: ""},
		{Key: "axle.openai.api_key", Type: "string", Section: "axle", Label: "OpenAI API key",
			Description: "API key for OpenAI models (or set OPENAI_API_KEY).",
			Sensitive:   true, Default: ""},
		{Key: "axle.openai.base_url", Type: "string", Section: "axle", Label: "OpenAI base URL",
			Description: "Optional custom endpoint for OpenAI.", Default: ""},
		{Key: "axle.google.api_key", Type: "string", Section: "axle", Label: "Google Gemini API key",
			Description: "API key for Gemini models (or set GEMINI_API_KEY).",
			Sensitive:   true, Default: ""},
		{Key: "axle.google.base_url", Type: "string", Section: "axle", Label: "Google Gemini base URL",
			Description: "Optional custom endpoint for Gemini.", Default: ""},
		{Key: "axle.compat.base_url", Type: "string", Section: "axle", Label: "OpenAI-compatible base URL",
			Description: "Base URL for Ollama, OpenRouter, or any OpenAI-compatible gateway (e.g. http://127.0.0.1:11434/v1).",
			Default:     ""},
		{Key: "axle.compat.api_key", Type: "string", Section: "axle", Label: "OpenAI-compatible API key",
			Description: "Optional API key for the OpenAI-compatible endpoint.",
			Sensitive:   true, Default: ""},
		{Key: "axle.compat.model", Type: "string", Section: "axle", Label: "OpenAI-compatible model",
			Description: "Default model name for the OpenAI-compatible endpoint.", Default: ""},
	}
}

var staticConfigSchemaFields = func() []SchemaField {
	fields := buildConfigSchema()
	for i := range fields {
		fields[i].Vault = config.IsVaultKey(fields[i].Key)
	}
	return fields
}()
