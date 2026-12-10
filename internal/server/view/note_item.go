package view

import (
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode"

	"github.com/hardhacker/hylo/internal/storage"
)

var memoryMetaRe = regexp.MustCompile(`\b(?:last:\S+|seen:\d+|pinned|Active|Fading)\b`)

func memoryDisplayTitle(name string) string {
	s := strings.TrimLeft(name, "_")
	if s == "" {
		return name
	}
	s = strings.NewReplacer("_", " ", "-", " ").Replace(s)
	words := strings.Fields(s)
	for i, w := range words {
		r := []rune(w)
		r[0] = unicode.ToUpper(r[0])
		words[i] = string(r)
	}
	return strings.Join(words, " ")
}

func cleanMemoryPreview(text string) string {
	cleaned := memoryMetaRe.ReplaceAllString(text, " ")
	return strings.Join(strings.Fields(cleaned), " ")
}

// noteItem is the shared per-note view model rendered by home's note list,
// folder view, and Knowledge sidebar group.
type noteItem struct {
	Name        string
	Title       string // LLM-generated title; non-empty for distill notes
	Dir         string
	Preview     string // short content excerpt (storage.Note.Preview.Text); empty when not yet computed
	Path        string
	UpdatedAt   string
	URL         string     // full view page URL
	FragmentURL string     // content-pane fragment URL
	CursorNs    int64      // Unix nanoseconds for pagination cursor
	IsKnowledge bool       // true for knowledge notes; drives data-knowledge on the read button
	IsIndex     bool       // true for index notes (origin = "plugin:index")
	IsShort     bool       // true for a short daily aggregation note
	IsMemory    bool       // true for a note stored by the memory subsystem
	Pinned      bool       // true when the note is pinned by the user
	CanCompile  bool       // true when this note is eligible to be compiled (raw, compile_count==0)
	IsCompiled  bool       // true when raw note has been compiled at least once (compile_count>0, not knowledge/index)
	DepCount    int        // number of knowledge deps; set on index cards
	Cover       string     // image filename only; empty = no cover
	TodoTotal   int        // GFM task-list checkboxes anywhere in the note; 0 = no checklist
	TodoDone    int        // how many of TodoTotal are checked
	Touch       *noteTouch // Activity's day list: who touched it that day, and when
}

// noteToItem converts a storage.Note to a noteItem for template rendering.
func noteToItem(n storage.Note) noteItem {
	isKnowledge := n.Kind == storage.KindKnowledge
	isIndex := n.Kind == storage.KindIndex
	isShort := n.Kind == storage.KindShort
	isMemory := n.Dir == storage.MemoryDir || strings.HasPrefix(n.Dir, storage.MemoryDir+"/")
	name := strings.TrimSuffix(n.Name, ".md")
	title := n.Title
	preview := n.Preview.Text
	if isMemory {
		if title == "" && strings.HasPrefix(name, "_") {
			title = memoryDisplayTitle(name)
		}
		preview = cleanMemoryPreview(preview)
	}
	q := url.Values{}
	q.Set("path", n.PathString())
	return noteItem{
		Name:        name,
		Title:       title,
		Dir:         n.Dir,
		Preview:     preview,
		TodoTotal:   n.Preview.TodoTotal,
		TodoDone:    n.Preview.TodoDone,
		Path:        n.PathString(),
		UpdatedAt:   formatRelativeTime(n.UpdatedAt),
		Pinned:      n.Pinned,
		IsKnowledge: isKnowledge,
		IsIndex:     isIndex,
		IsShort:     isShort,
		IsMemory:    isMemory,
		CanCompile:  !isKnowledge && !isIndex && n.CompileCount == 0,
		IsCompiled:  !isKnowledge && !isIndex && n.CompileCount > 0,
		URL:         "/notes?" + q.Encode(),
		FragmentURL: "/notes/fragment?" + q.Encode(),
		CursorNs:    n.UpdatedAt.UnixNano(),
	}
}

// listIndexItems returns all index notes, newest first, with DepCount filled
// in. Used by home.go's Knowledge sidebar group.
func (vh *ViewHandler) listIndexItems() []noteItem {
	notes, err := vh.vault.ListAllNotes(storage.ListOptions{
		OnlyKinds:  []storage.Kind{storage.KindIndex},
		SortByTime: true,
	})
	if err != nil {
		return nil
	}
	depCounts, _ := vh.vault.GetAllIndexDepCounts()
	items := make([]noteItem, 0, len(notes))
	for _, n := range notes {
		item := noteToItem(n)
		if depCounts != nil {
			item.DepCount = depCounts[n.PathString()]
		}
		items = append(items, item)
	}
	attachCovers(vh.vault, items)
	return items
}

// listDirNoteItems returns notes in dir, newest first, paginated by beforeNs.
// Used by home.go's folder view.
func (vh *ViewHandler) listDirNoteItems(dir string, beforeNs int64, limit int) ([]noteItem, int64) {
	opts := storage.ListOptions{
		SortByTime: true,
		Limit:      limit + 1,
	}
	if beforeNs > 0 {
		opts.Before = time.Unix(0, beforeNs)
	}

	notes, err := vh.vault.ListDirNotes(dir, opts)
	if err != nil {
		return nil, 0
	}

	hasMore := len(notes) > limit
	if hasMore {
		notes = notes[:limit]
	}

	items := make([]noteItem, 0, len(notes))
	for _, n := range notes {
		items = append(items, noteToItem(n))
	}
	attachCovers(vh.vault, items)

	var nextNs int64
	if hasMore && len(items) > 0 {
		nextNs = items[len(items)-1].CursorNs
	}
	return items, nextNs
}

// listAllNoteItems returns all non-system user notes across folders, newest first,
// paginated by beforeNs.
func (vh *ViewHandler) listAllNoteItems(beforeNs int64, limit int) ([]noteItem, int64) {
	var collected []storage.Note
	cursor := beforeNs
	batchSize := (limit + 1) * 2
	for len(collected) < limit+1 {
		opts := storage.ListOptions{
			OnlyKinds:  []storage.Kind{""},
			SortByTime: true,
			Limit:      batchSize,
		}
		if cursor > 0 {
			opts.Before = time.Unix(0, cursor)
		}
		batch, err := vh.vault.ListAllNotes(opts)
		if err != nil || len(batch) == 0 {
			break
		}
		for _, n := range batch {
			if strings.HasPrefix(n.Dir, "/_") {
				continue
			}
			collected = append(collected, n)
			if len(collected) >= limit+1 {
				break
			}
		}
		if len(batch) < batchSize {
			break
		}
		cursor = batch[len(batch)-1].UpdatedAt.UnixNano()
	}

	hasMore := len(collected) > limit
	if hasMore {
		collected = collected[:limit]
	}

	items := make([]noteItem, 0, len(collected))
	for _, n := range collected {
		items = append(items, noteToItem(n))
	}
	attachCovers(vh.vault, items)

	var nextNs int64
	if hasMore && len(items) > 0 {
		nextNs = items[len(items)-1].CursorNs
	}
	return items, nextNs
}

func attachCovers(vault *storage.Vault, items []noteItem) {
	if vault == nil || len(items) == 0 {
		return
	}
	paths := make([]storage.Path, 0, len(items))
	for _, it := range items {
		if p, ok := storage.ParsePath(it.Path); ok {
			paths = append(paths, p)
		}
	}
	covers, err := vault.NoteAssetFilenames(paths, storage.AssetKindCover)
	if err != nil {
		return
	}
	for i := range items {
		items[i].Cover = covers[items[i].Path]
	}
}
