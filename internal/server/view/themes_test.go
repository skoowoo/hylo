package view

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestThemeSpecimenUsesTheSharedCatalogAndRuntime(t *testing.T) {
	recorder := httptest.NewRecorder()
	(&ViewHandler{}).ThemeSpecimen(recorder, httptest.NewRequest("GET", "/dev/themes", nil))
	body := recorder.Body.String()
	for _, expected := range []string{"Default Light", "Default Dark", "Nord", "Catppuccin Latte", "Catppuccin Mocha", "Rosé Pine Dawn", "Tokyo Night Moon", "Ayu Light", "Ayu Mirage", "Horizon Peach", "window.__hyloThemeCatalog", "appearance:changed", "hyloAppearance.preview"} {
		if !strings.Contains(body, expected) {
			t.Fatalf("theme preview missing %q", expected)
		}
	}
	if recorder.Code != 200 || strings.Contains(body, "ZgotmplZ") {
		t.Fatal("theme preview failed to render")
	}
}
