package view

import (
	"strings"
	"testing"
)

func TestHighlightDefaultTokens(t *testing.T) {
	for _, p := range highlightPresets {
		if p.ID != highlightDefaultID {
			continue
		}
		if !strings.Contains(contentTokensShared, "--highlight-bg-light:"+p.Light+";") {
			t.Fatalf("shared_content_tokens.go --highlight-bg-light must be %s", p.Light)
		}
		if !strings.Contains(contentTokensShared, "--highlight-bg-dark:"+p.Dark+";") {
			t.Fatalf("shared_content_tokens.go --highlight-bg-dark must be %s", p.Dark)
		}
		return
	}
	t.Fatalf("highlightDefaultID %q not found in highlightPresets", highlightDefaultID)
}
