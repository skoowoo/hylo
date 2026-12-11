package theme

import (
	"encoding/json"
	"os"
	"reflect"
	"regexp"
	"strings"
	"testing"
)

func cloneTheme(t *testing.T, mode string) Definition {
	t.Helper()
	for _, definition := range definitions {
		if definition.Mode != mode {
			continue
		}
		raw, _ := json.Marshal(definition)
		var copy Definition
		if err := json.Unmarshal(raw, &copy); err != nil {
			t.Fatal(err)
		}
		return copy
	}
	t.Fatal("missing theme")
	return Definition{}
}

func TestDefaultThemesAreIndependentAndComplete(t *testing.T) {
	for _, mode := range []string{"light", "dark"} {
		definition := cloneTheme(t, mode)
		if err := Validate(definition); err != nil {
			t.Fatal(err)
		}
		definition.ID = "standalone-" + mode
		if err := Validate(definition); err != nil {
			t.Fatal("an independent theme must not need a paired variant:", err)
		}
	}
	if !strings.Contains(CSS(), `data-skin="default-light"`) || !strings.Contains(CSS(), `data-skin="default-dark"`) {
		t.Fatal("theme CSS missing")
	}
}

func TestThemeValidationRejectsBrokenContracts(t *testing.T) {
	for name, mutate := range map[string]func(*Definition){
		"version":            func(d *Definition) { d.Version = 2 },
		"internal role":      func(d *Definition) { d.Tokens["--bg"] = "red" },
		"internal reference": func(d *Definition) { d.Tokens["content-background"] = "var(--bg)" },
		"fixed reference":    func(d *Definition) { d.Tokens["content-background"] = "var(--space-sm)" },
		"missing":            func(d *Definition) { delete(d.Tokens, "content-background") },
		"unknown":            func(d *Definition) { d.Tokens["surprise"] = "red" },
		"layout":             func(d *Definition) { d.Tokens["space-small"] = "48px" },
		"css injection":      func(d *Definition) { d.Tokens["content-background"] = "red;} body {display:none" },
		"url":                func(d *Definition) { d.Tokens["content-background"] = "url(https://example.com)" },
		"spaced reference":   func(d *Definition) { d.Tokens["content-background"] = "var( --missing )" },
		"fallback reference": func(d *Definition) { d.Tokens["content-background"] = "var( --text-primary, var(\t--missing ))" },
		"spaced cycle": func(d *Definition) {
			d.Tokens["content-background"] = "var( --text-primary )"
			d.Tokens["text-primary"] = "var(\t--content-background )"
		},
		"reference": func(d *Definition) { d.Tokens["content-background"] = "var(--missing)" },
		"cycle": func(d *Definition) {
			d.Tokens["content-background"] = "var(--text-primary)"
			d.Tokens["text-primary"] = "var(--content-background)"
		},
	} {
		t.Run(name, func(t *testing.T) {
			definition := cloneTheme(t, "light")
			mutate(&definition)
			if Validate(definition) == nil {
				t.Fatal("invalid theme accepted")
			}
		})
	}
}

func TestGeneratedThemeReferencesMatchContract(t *testing.T) {
	for path, want := range map[string][]byte{"schema.json": Schema(), "../../../docs/theme-tokens.md": Reference()} {
		got, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		if string(got) != string(want) {
			t.Fatalf("%s is stale; run go generate ./internal/ui/theme", path)
		}
	}
}

func TestThemeValidationAcceptsFormattedReferences(t *testing.T) {
	definition := cloneTheme(t, "light")
	definition.Tokens["content-background"] = "var( --surface-bright-background )"
	definition.Tokens["content-foreground"] = "var(\t--text-primary, var( --text-secondary ))"
	if err := Validate(definition); err != nil {
		t.Fatal(err)
	}
}

func resolvedTokens(tokens map[string]string) map[string]string {
	out := map[string]string{}
	var resolve func(string) string
	resolve = func(key string) string {
		if value, ok := out[key]; ok {
			return value
		}
		value := regexp.MustCompile(`var\(\s*(--[\w-]+)\s*\)`).ReplaceAllStringFunc(tokens[key], func(ref string) string {
			match := reference.FindStringSubmatch(ref)
			return resolve(match[1])
		})
		out[key] = value
		return value
	}
	for key := range tokens {
		resolve(key)
	}
	return out
}

func TestExistingThemesPreserveEveryVisualToken(t *testing.T) {
	raw, err := os.ReadFile("testdata/appearance-baseline.json")
	if err != nil {
		t.Fatal(err)
	}
	var baseline map[string]map[string]string
	if err := json.Unmarshal(raw, &baseline); err != nil {
		t.Fatal(err)
	}
	seen := map[string]bool{}
	for _, definition := range definitions {
		expected, ok := baseline[definition.ID]
		if !ok {
			continue
		}
		seen[definition.ID] = true
		compiled, err := compile(definition)
		if err != nil {
			t.Fatal(err)
		}
		tokens := map[string]string{}
		for key, value := range foundation {
			tokens[key] = value
		}
		for key, value := range compiled {
			tokens[key] = value
		}
		got := resolvedTokens(tokens)
		for key, want := range expected {
			// Removed authoring knobs and an unused search alias have no visual consumer.
			if key == "--accent-h" || key == "--shell-c" || key == "--shell-tint" || key == "--sr-ic" {
				continue
			}
			normalize := func(value string) string {
				return regexp.MustCompile(`calc\(([0-9.]+) \* 1\)`).ReplaceAllString(value, `$1`)
			}
			if normalize(got[key]) != normalize(want) {
				t.Errorf("%s %s: got %q, want %q", definition.ID, key, got[key], want)
			}
		}
	}
	if len(seen) != len(baseline) {
		t.Fatal("an existing theme is missing from the appearance comparison")
	}
}

func TestPrimitiveColorsDeriveChannelsAndRejectInvalidInput(t *testing.T) {
	d := cloneTheme(t, "light")
	d.Tokens["accent-color"] = "#abc"
	compiled, err := compile(d)
	if err != nil {
		t.Fatal(err)
	}
	if compiled["--accent-rgb"] != "170,187,204" {
		t.Fatal("accent channels were not derived")
	}
	for key, value := range map[string]string{"accent-color": "rgb(1,2,3)", "ink-color": "0.3 0.01 69", "neutral-hue": "NaN"} {
		copy := cloneTheme(t, "light")
		copy.Tokens[key] = value
		if Validate(copy) == nil {
			t.Errorf("invalid %s accepted", key)
		}
	}
}

func TestMinimalThemeDefaultsAreIndependent(t *testing.T) {
	for _, mode := range []string{"light", "dark"} {
		d := cloneTheme(t, mode)
		for name, spec := range contract.Tokens {
			if !spec.Required {
				delete(d.Tokens, name)
			}
		}
		d.ID = "standalone-" + mode
		if err := Validate(d); err != nil {
			t.Fatal(err)
		}
		first, err := compile(d)
		if err != nil {
			t.Fatal(err)
		}
		d.ID = "another-" + mode
		second, _ := compile(d)
		if !reflect.DeepEqual(first, second) {
			t.Fatal("defaults depend on a registered theme identity")
		}
	}
}

func TestPublicReferencesAndSurfaceOverridesCompileToRendererRoles(t *testing.T) {
	d := cloneTheme(t, "light")
	d.Tokens["content-background"] = "var( --accent-color )"
	d.Tokens["search-foreground"] = "#123456"
	d.Tokens["search-preview-content"] = "var(--content-foreground)"
	d.Tokens["scrollbar-thumb"] = "oklch(from var(--ink-color) l c h / 0.12)"
	if err := Validate(d); err != nil {
		t.Fatal(err)
	}
	compiled, err := compile(d)
	if err != nil {
		t.Fatal(err)
	}
	for key, want := range map[string]string{
		"--bg": "var(--accent )", "--srch-fg": "#123456", "--srch-preview-content": "var(--prose-body)", "--scrollbar-thumb": "oklch(var(--ink) / 0.12)",
	} {
		if compiled[key] != want {
			t.Errorf("%s: got %q, want %q", key, compiled[key], want)
		}
	}
}

func TestThemeSchemaDoesNotExposeNativeMaterial(t *testing.T) {
	if strings.Contains(string(Schema()), `"shell"`) {
		t.Fatal("native material belongs to the desktop component, not the theme")
	}
}
