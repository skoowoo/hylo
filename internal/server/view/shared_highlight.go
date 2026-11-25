package view

// highlightPreset is one selectable background color for ==highlighted== text.
type highlightPreset struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Swatch string `json:"s"`
	Light  string `json:"l"`
	Dark   string `json:"d"`
}

// highlightDefaultID must stay in sync with --highlight-bg-light/--highlight-bg-dark
// in shared_content_tokens.go: the default preset is applied by CSS alone.
const highlightDefaultID = "yellow"

var highlightPresets = []highlightPreset{
	{"yellow", "Yellow", "#facc15", "rgba(250,204,21,0.34)", "rgba(250,204,21,0.24)"},
	{"green", "Green", "#4ade80", "rgba(74,222,128,0.28)", "rgba(74,222,128,0.22)"},
	{"blue", "Blue", "#60a5fa", "rgba(96,165,250,0.26)", "rgba(96,165,250,0.24)"},
	{"pink", "Pink", "#f472b6", "rgba(244,114,182,0.26)", "rgba(244,114,182,0.24)"},
	{"purple", "Purple", "#c084fc", "rgba(192,132,252,0.26)", "rgba(192,132,252,0.24)"},
	{"orange", "Orange", "#fb923c", "rgba(251,146,60,0.28)", "rgba(251,146,60,0.24)"},
}
