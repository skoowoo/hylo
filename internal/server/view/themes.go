package view

import (
	"github.com/hardhacker/hylo/internal/ui/theme"
	"net/http"
)

func (vh *ViewHandler) ThemeSpecimen(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	if err := views.ExecuteTemplate(w, "themes_specimen.html", theme.Catalog()); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
	}
}
