package theme

import (
	"bytes"
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"regexp"
	"sort"
	"strings"
)

//go:generate go run ./cmd/generate
//go:embed contract.json foundation.css schema.json themes/*.json runtime.js
var files embed.FS

type Definition struct {
	Version int               `json:"version"`
	Schema  string            `json:"$schema,omitempty"`
	ID      string            `json:"id"`
	Name    string            `json:"name"`
	Mode    string            `json:"mode"`
	Tokens  map[string]string `json:"tokens"`
}

type Item struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Mode string `json:"mode"`
}

var identifier = regexp.MustCompile(`^[a-z][a-z0-9-]{0,63}$`)
var reference = regexp.MustCompile(`var\([ \t\f]*(--[\w-]+)`)
var foundation map[string]string
var definitions []Definition

func readJSON(name string, target any) error {
	raw, err := files.ReadFile(name)
	if err != nil {
		return err
	}
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(target); err != nil {
		return fmt.Errorf("%s: %w", name, err)
	}
	if err := decoder.Decode(new(any)); err != io.EOF {
		return fmt.Errorf("%s: trailing JSON", name)
	}
	return nil
}

func init() {
	if err := readJSON("contract.json", &contract); err != nil {
		panic(err)
	}
	if err := validateContract(); err != nil {
		panic(err)
	}
	foundation = map[string]string{}
	for css, value := range contract.Fixed {
		foundation[css] = value
	}
	for _, spec := range contract.Tokens {
		for _, alias := range spec.Aliases {
			foundation[alias] = "var(" + spec.CSS + ")"
		}
		if spec.Default != "" {
			foundation[spec.CSS] = spec.Default
		}
	}
	entries, err := files.ReadDir("themes")
	if err != nil {
		panic(err)
	}
	seen := map[string]bool{}
	for _, entry := range entries {
		var definition Definition
		if err := readJSON("themes/"+entry.Name(), &definition); err != nil {
			panic(err)
		}
		if err := Validate(definition); err != nil {
			panic(err)
		}
		if seen[definition.ID] {
			panic("duplicate theme: " + definition.ID)
		}
		seen[definition.ID] = true
		definitions = append(definitions, definition)
	}
	for _, mode := range []string{"light", "dark"} {
		found := false
		for _, definition := range definitions {
			found = found || definition.ID == "default-"+mode && definition.Mode == mode
		}
		if !found {
			panic("missing default theme: " + mode)
		}
	}
}

func Validate(definition Definition) error {
	fail := func(message string) error { return fmt.Errorf("theme %q: %s", definition.ID, message) }
	if !identifier.MatchString(definition.ID) || strings.TrimSpace(definition.Name) == "" {
		return fail("invalid identity")
	}
	if definition.Mode != "light" && definition.Mode != "dark" {
		return fail("invalid mode")
	}
	if definition.Version != contract.Version {
		return fail("unsupported theme version")
	}
	tokens, err := compile(definition)
	if err != nil {
		return fail(err.Error())
	}
	resolved := map[string]string{}
	for key, value := range foundation {
		resolved[key] = value
	}
	for key, value := range tokens {
		resolved[key] = value
	}
	for name, value := range definition.Tokens {
		lower := strings.ToLower(value)
		if strings.TrimSpace(value) == "" || strings.ContainsAny(value, ";{}<>\n\r\\") || strings.Contains(lower, "url(") || strings.Contains(lower, "expression(") || strings.Contains(lower, "/*") {
			return fail("invalid value for " + name)
		}
	}
	visited := map[string]int{}
	var visit func(string) error
	visit = func(key string) error {
		if visited[key] == 1 {
			return fail("cyclic token " + key)
		}
		if visited[key] == 2 {
			return nil
		}
		visited[key] = 1
		for _, match := range reference.FindAllStringSubmatch(resolved[key], -1) {
			if _, ok := resolved[match[1]]; !ok {
				return fail("unknown reference " + match[1])
			}
			if err := visit(match[1]); err != nil {
				return err
			}
		}
		visited[key] = 2
		return nil
	}
	for key := range resolved {
		if err := visit(key); err != nil {
			return err
		}
	}
	return nil
}

func Catalog() []Item {
	items := make([]Item, 0, len(definitions))
	for _, definition := range definitions {
		items = append(items, Item{ID: definition.ID, Name: definition.Name, Mode: definition.Mode})
	}
	return items
}

func declarations(tokens map[string]string) string {
	keys := make([]string, 0, len(tokens))
	for key := range tokens {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	var out strings.Builder
	for _, key := range keys {
		fmt.Fprintf(&out, "  %s:%s;\n", key, tokens[key])
	}
	return out.String()
}

func CSS() string {
	var out strings.Builder
	out.WriteString(":root, [data-theme-preview] {\n" + declarations(foundation) + "}\n")
	for _, definition := range definitions {
		tokens, _ := compile(definition)
		body := "color-scheme:" + definition.Mode + ";\n" + declarations(tokens)
		fmt.Fprintf(&out, ":root[data-skin=%q], [data-theme-preview=%q] {\n%s}\n", definition.ID, definition.ID, body)
		if definition.ID == "default-dark" {
			out.WriteString(":root:not([data-skin]) {\n" + body + "}\n")
		}
		if definition.ID == "default-light" {
			out.WriteString("@media (prefers-color-scheme:light) { :root:not([data-skin]) {\n" + body + "} }\n")
		}
	}
	behavior, _ := files.ReadFile("foundation.css")
	out.Write(behavior)
	out.WriteString("\n:root[data-appearance-pending] { visibility:hidden; }\n")
	return out.String()
}

func Bootstrap() string {
	catalog, _ := json.Marshal(Catalog())
	runtime, _ := files.ReadFile("runtime.js")
	return "window.__hyloThemeCatalog=" + string(catalog) + ";\n" + string(runtime)
}
