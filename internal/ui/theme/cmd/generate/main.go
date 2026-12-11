package main

import (
	"github.com/hardhacker/hylo/internal/ui/theme"
	"os"
)

func main() {
	for path, data := range map[string][]byte{"schema.json": theme.Schema(), "../../../docs/theme-tokens.md": theme.Reference()} {
		if err := os.WriteFile(path, data, 0644); err != nil {
			panic(err)
		}
	}
}
