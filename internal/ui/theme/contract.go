package theme

import (
	"encoding/json"
	"fmt"
	"math"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

type TokenSpec struct {
	Aliases     []string          `json:"aliases,omitempty"`
	CSS         string            `json:"css"`
	Type        string            `json:"type"`
	Group       string            `json:"group"`
	Description string            `json:"description"`
	Required    bool              `json:"required,omitempty"`
	Default     string            `json:"default,omitempty"`
	Modes       map[string]string `json:"modes,omitempty"`
}
type Contract struct {
	Version int                  `json:"version"`
	Fixed   map[string]string    `json:"fixed"`
	Tokens  map[string]TokenSpec `json:"tokens"`
}

var contract Contract
var relativeInkAlpha = regexp.MustCompile(`oklch\(from var\(--theme-ink-color\) l c h / ([^)]+)\)`)
var hexColor = regexp.MustCompile(`^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$`)
var inkColor = regexp.MustCompile(`^oklch\(\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+|var\(--[\w-]+\))\s*\)$`)

func compileValue(name, value string) (string, error) {
	spec, ok := contract.Tokens[name]
	if !ok {
		return "", fmt.Errorf("unknown theme role %q", name)
	}
	if spec.Type == "accent-color" && !hexColor.MatchString(value) {
		return "", fmt.Errorf("%s requires #RGB or #RRGGBB", name)
	}
	if spec.Type == "number" {
		n, err := strconv.ParseFloat(value, 64)
		if err != nil || math.IsNaN(n) || math.IsInf(n, 0) || n < 0 || n > 360 {
			return "", fmt.Errorf("%s requires a hue from 0 to 360", name)
		}
	}
	if spec.Type == "ink-color" {
		match := inkColor.FindStringSubmatch(value)
		if match == nil {
			return "", fmt.Errorf("%s requires an opaque oklch(L C H) color", name)
		}
		l, e1 := strconv.ParseFloat(match[1], 64)
		c, e2 := strconv.ParseFloat(match[2], 64)
		if e1 != nil || e2 != nil || l < 0 || l > 1 || c < 0 || c > 0.5 {
			return "", fmt.Errorf("%s has invalid lightness or chroma", name)
		}
		if strings.HasPrefix(match[3], "var(") {
			role := strings.TrimSuffix(strings.TrimPrefix(match[3], "var(--"), ")")
			if contract.Tokens[role].Type != "number" {
				return "", fmt.Errorf("%s hue must reference a numeric role", name)
			}
		}
		if !strings.HasPrefix(match[3], "var(") {
			h, err := strconv.ParseFloat(match[3], 64)
			if err != nil || h < 0 || h > 360 {
				return "", fmt.Errorf("%s has invalid hue", name)
			}
		}
	}
	var unknown string
	value = reference.ReplaceAllStringFunc(value, func(ref string) string {
		match := reference.FindStringSubmatch(ref)
		target, ok := contract.Tokens[strings.TrimPrefix(match[1], "--")]
		if !ok {
			unknown = match[1]
			return ref
		}
		return "var(" + target.CSS
	})
	if unknown != "" {
		return "", fmt.Errorf("%s references unknown role %s", name, unknown)
	}
	value = relativeInkAlpha.ReplaceAllString(value, `oklch(var(--ink) / $1)`)
	return value, nil
}

func compile(definition Definition) (map[string]string, error) {
	tokens := map[string]string{}
	for name, spec := range contract.Tokens {
		if value := spec.Modes[definition.Mode]; value != "" {
			tokens[spec.CSS] = value
		}
		if spec.Required && strings.TrimSpace(definition.Tokens[name]) == "" {
			return nil, fmt.Errorf("missing role %s", name)
		}
	}
	for name, value := range definition.Tokens {
		compiled, err := compileValue(name, value)
		if err != nil {
			return nil, err
		}
		tokens[contract.Tokens[name].CSS] = compiled
	}
	tokens["--ink"] = strings.TrimSuffix(strings.TrimPrefix(tokens["--theme-ink-color"], "oklch("), ")")
	accent := definition.Tokens["accent-color"]
	if len(accent) == 4 {
		accent = "#" + strings.Repeat(accent[1:2], 2) + strings.Repeat(accent[2:3], 2) + strings.Repeat(accent[3:4], 2)
	}
	channels := []string{}
	for _, offset := range []int{1, 3, 5} {
		n, err := strconv.ParseUint(accent[offset:offset+2], 16, 8)
		if err != nil {
			return nil, err
		}
		channels = append(channels, strconv.FormatUint(n, 10))
	}
	tokens["--accent-rgb"] = strings.Join(channels, ",")
	return tokens, nil
}

func tokenNames() []string {
	names := make([]string, 0, len(contract.Tokens))
	for name := range contract.Tokens {
		names = append(names, name)
	}
	sort.Strings(names)
	return names
}

// Generated files share the compiler's contract, not a second handwritten token list.
func Schema() []byte {
	properties := map[string]any{}
	required := []string{}
	for _, name := range tokenNames() {
		spec := contract.Tokens[name]
		description := spec.Description
		if !spec.Required {
			description += " 可选。默认来源：" + defaultSource(spec) + "。"
		}
		field := map[string]any{"type": "string", "minLength": 1, "description": description}
		if spec.Type == "color" {
			field["examples"] = []string{"#426B60", "var(--text-primary)", "color-mix(in srgb, var(--accent-color) 12%, transparent)"}
		}
		switch spec.Type {
		case "accent-color":
			field["pattern"] = hexColor.String()
		case "ink-color":
			field["pattern"] = inkColor.String()
		case "number":
			field["pattern"] = `^[0-9]+(?:\.[0-9]+)?$`
		}
		properties[name] = field
		if spec.Required {
			required = append(required, name)
		}
	}
	schema := map[string]any{
		"$schema": "https://json-schema.org/draft/2020-12/schema", "title": "Hylo built-in theme", "type": "object", "additionalProperties": false,
		"required": []string{"version", "id", "name", "mode", "tokens"},
		"properties": map[string]any{
			"$schema": map[string]any{"type": "string"}, "version": map[string]any{"const": contract.Version},
			"id": map[string]any{"type": "string", "pattern": identifier.String()}, "name": map[string]any{"type": "string", "minLength": 1},
			"mode":   map[string]any{"enum": []string{"light", "dark"}},
			"tokens": map[string]any{"type": "object", "additionalProperties": false, "required": required, "properties": properties},
		},
	}
	out, _ := json.MarshalIndent(schema, "", "  ")
	return append(out, '\n')
}

func defaultSource(spec TokenSpec) string {
	if spec.Required {
		return "主题定义"
	}
	reverse := map[string]string{"--ink": "ink-color", "--accent-rgb": "accent-color"}
	for name, target := range contract.Tokens {
		reverse[target.CSS] = name
	}
	dependencies := map[string]bool{}
	values := []string{spec.Default, spec.Modes["light"], spec.Modes["dark"]}
	for _, value := range values {
		for _, ref := range reference.FindAllStringSubmatch(value, -1) {
			if name := reverse[ref[1]]; name != "" {
				dependencies[name] = true
			}
		}
	}
	names := []string{}
	for name := range dependencies {
		names = append(names, name)
	}
	sort.Strings(names)
	if len(names) > 0 {
		return "继承或派生自 " + strings.Join(names, "、")
	}
	if len(spec.Modes) > 0 {
		return "当前明暗模式的内置值"
	}
	return "公共内置值"
}

func Reference() []byte {
	var out strings.Builder
	out.WriteString("# Hylo 主题变量参考\n\n由 `contract.json` 生成；运行 `go generate ./internal/ui/theme` 更新。\n\nJSON 使用语义名称，不填写内部 CSS 变量。引用其他角色使用 `var(--角色名)`。所有主题属于独立的 light 或 dark；可选值来自同模式的公共默认规则，不继承任何已注册主题。\n\n")
	groups := map[string][]string{}
	for _, name := range tokenNames() {
		groups[contract.Tokens[name].Group] = append(groups[contract.Tokens[name].Group], name)
	}
	names := []string{}
	for group := range groups {
		names = append(names, group)
	}
	sort.Strings(names)
	for _, group := range names {
		fmt.Fprintf(&out, "## %s\n\n| 变量 | 类型 | 必填 | 用途 | 默认来源 |\n| --- | --- | --- | --- | --- |\n", group)
		for _, name := range groups[group] {
			spec := contract.Tokens[name]
			need := "否"
			source := defaultSource(spec)
			if spec.Required {
				need = "是"
				source = "主题定义"
			}
			fmt.Fprintf(&out, "| `%s` | %s | %s | %s | %s |\n", name, spec.Type, need, spec.Description, source)
		}
		out.WriteByte('\n')
	}
	return []byte(out.String())
}

func validateContract() error {
	if contract.Version != 1 {
		return fmt.Errorf("unsupported token contract version")
	}
	used := map[string]bool{}
	for key := range contract.Fixed {
		used[key] = true
	}
	used["--ink"] = true
	used["--accent-rgb"] = true
	for _, name := range tokenNames() {
		spec := contract.Tokens[name]
		if !identifier.MatchString(name) || spec.Description == "" || spec.Group == "" {
			return fmt.Errorf("incomplete contract for %s", name)
		}
		switch spec.Type {
		case "color", "accent-color", "ink-color", "number", "shadow", "filter":
		default:
			return fmt.Errorf("unknown token type for %s", name)
		}
		keys := append([]string{spec.CSS}, spec.Aliases...)
		for _, key := range keys {
			if !strings.HasPrefix(key, "--") || used[key] {
				return fmt.Errorf("duplicate or invalid CSS target %s", key)
			}
			used[key] = true
		}
		for mode := range spec.Modes {
			if mode != "light" && mode != "dark" {
				return fmt.Errorf("invalid default mode for %s", name)
			}
		}
		if !spec.Required && spec.Default == "" && (spec.Modes["light"] == "" || spec.Modes["dark"] == "") {
			return fmt.Errorf("optional role %s needs defaults for both modes", name)
		}
	}
	return nil
}
