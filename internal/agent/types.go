// Package agent runs Hylo's embedded Axle agent SDK and manages active runs.
package agent

import axleruntime "github.com/skoowoo/axle/runtime"

// RunEnv carries the run id into tool subprocesses (e.g. the hylo CLI).
const RunEnv = "HYLO_RUN_ID"

// DefaultReasoning is Hylo's fixed default reasoning effort when a run does not override it.
const DefaultReasoning = axleruntime.ReasoningLow

// DefaultModelOption represents inheriting the global default model.
var DefaultModelOption = ModelOption{ID: "default", Label: "Default"}

// ModelOption is one selectable model returned by GET /api/models.
type ModelOption struct {
	ID       string `json:"id"`
	Label    string `json:"label"`
	Provider string `json:"provider,omitempty"`
}

// ProviderStatus reports whether one built-in LLM provider is configured.
type ProviderStatus struct {
	ID         string `json:"id"`
	Label      string `json:"label"`
	Configured bool   `json:"configured"`
}

// ModelsState describes the embedded Axle engine's configured providers and available models.
type ModelsState struct {
	Available    bool             `json:"available"`
	DefaultModel string           `json:"defaultModel,omitempty"`
	Version      string           `json:"version,omitempty"`
	Providers    []ProviderStatus `json:"providers"`
	Models       []ModelOption    `json:"models"`
}
