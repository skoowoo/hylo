package skills

import (
	"io"
	"io/fs"
	"log/slog"
	"os"
	"path/filepath"
	"slices"
	"testing"

	"github.com/hardhacker/hylo/internal/util"
	builtin "github.com/hardhacker/hylo/skills"
)

func newTestManager(t *testing.T) (*Manager, string) {
	t.Helper()
	home, vault := t.TempDir(), t.TempDir()
	m := &Manager{
		sourceDir: filepath.Join(home, "skills"),
		vaultRoot: vault,
		stateFile: filepath.Join(vault, ".hylo", "skills_state.json"),
	}
	return m, vault
}

func writeSkill(t *testing.T, dir string) {
	t.Helper()
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "SKILL.md"), []byte("---\nname: x\n---\n"), 0o644); err != nil {
		t.Fatal(err)
	}
}

func listed(t *testing.T, m *Manager) map[string]SkillInfo {
	t.Helper()
	list, err := m.List()
	if err != nil {
		t.Fatal(err)
	}
	out := map[string]SkillInfo{}
	for _, s := range list {
		out[s.Name] = s
	}
	return out
}

func enabledNames(m *Manager, dir string) []string {
	refs, _ := m.EnabledForDir(dir)
	names := make([]string, 0, len(refs))
	for _, r := range refs {
		names = append(names, r.Name)
	}
	slices.Sort(names)
	return names
}

// A skill copied or linked into the source dir by hand shows up added but off,
// and enabling it exposes it via EnabledForDir without writing symlinks into the vault.
func TestManualSkillCanBeEnabled(t *testing.T) {
	m, vault := newTestManager(t)
	writeSkill(t, filepath.Join(m.sourceDir, "copied"))
	elsewhere := filepath.Join(t.TempDir(), "linked")
	writeSkill(t, elsewhere)
	if err := os.Symlink(elsewhere, filepath.Join(m.sourceDir, "linked")); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(m.sourceDir, "not-a-skill"), 0o755); err != nil {
		t.Fatal(err)
	}

	got := listed(t, m)
	if len(got) != 2 || onAtRoot(got["copied"]) || onAtRoot(got["linked"]) {
		t.Fatalf("listed = %+v", got)
	}

	for _, name := range []string{"copied", "linked"} {
		if err := m.Enable(name, ""); err != nil {
			t.Fatal(err)
		}
	}
	if got := enabledNames(m, "/"); !slices.Equal(got, []string{"copied", "linked"}) {
		t.Fatalf("enabled at root = %v", got)
	}
	for _, hidden := range []string{".claude", ".agents"} {
		if _, err := os.Lstat(filepath.Join(vault, hidden)); !os.IsNotExist(err) {
			t.Errorf("vault should not contain %s directory", hidden)
		}
	}
	if got := listed(t, m); !onAtRoot(got["copied"]) || !onAtRoot(got["linked"]) {
		t.Fatalf("after enable = %+v", got)
	}

	if err := m.Disable("copied", ""); err != nil {
		t.Fatal(err)
	}
	if got := enabledNames(m, "/"); !slices.Equal(got, []string{"linked"}) {
		t.Fatalf("enabled after disable = %v", got)
	}
}

func TestEditorSkillIsDefault(t *testing.T) {
	m, _ := newTestManager(t)
	writeSkill(t, filepath.Join(m.sourceDir, "hylo-editor"))
	if s := listed(t, m)["hylo-editor"]; !s.Default || !onAtRoot(s) {
		t.Fatalf("hylo-editor = %+v", s)
	}
	refs, srcDir := m.EnabledForDir("/")
	if srcDir != m.sourceDir || len(refs) != 1 || refs[0].Name != "hylo-editor" {
		t.Fatalf("EnabledForDir(/) = %+v, srcDir=%q", refs, srcDir)
	}
}

func discardLogger() *slog.Logger { return slog.New(slog.NewTextHandler(io.Discard, nil)) }

func TestCatalogMarksAddedSkills(t *testing.T) {
	m, _ := newTestManager(t)
	find := func() CatalogEntry {
		for _, e := range m.Catalog() {
			if e.Name == "hackernews" {
				return e
			}
		}
		t.Fatal("hackernews not in the catalog")
		return CatalogEntry{}
	}
	if e := find(); e.Repo == "" || e.Category != "news" || e.Description == "" || e.Added {
		t.Fatalf("hackernews = %+v", e)
	}
	writeSkill(t, filepath.Join(m.sourceDir, "hackernews"))
	if !find().Added {
		t.Fatal("added skill not marked")
	}
}

// Adding and turning on are separate steps, so nothing turns on or is replaced by surprise.
func TestAddAndEnableAreSeparate(t *testing.T) {
	m, _ := newTestManager(t)
	if err := m.Enable("missing", ""); err == nil {
		t.Error("enabled a skill that was never added")
	}
	if err := m.Remove("missing"); err == nil {
		t.Error("removed a skill that was never added")
	}
	writeSkill(t, filepath.Join(m.sourceDir, "mine"))
	if _, err := m.Add("owner/mine", "", false); err == nil {
		t.Error("replaced an added skill without force")
	}
	if _, err := m.Add("owner/repo", "hylo-notes", true); err == nil {
		t.Error("replaced a built-in skill")
	}
	if _, err := m.Add("owner/repo", "../escape", true); err == nil {
		t.Error("accepted a name outside the skills dir")
	}
}

func TestManagerReportsSkillChanges(t *testing.T) {
	m, _ := newTestManager(t)
	writeSkill(t, filepath.Join(m.sourceDir, "mine"))
	n := 0
	m.SetOnChange(func() { n++ })
	if err := m.Enable("mine", ""); err != nil {
		t.Fatal(err)
	}
	if err := m.Disable("mine", ""); err != nil {
		t.Fatal(err)
	}
	if err := m.Remove("mine"); err != nil {
		t.Fatal(err)
	}
	if n != 3 {
		t.Fatalf("%d changes reported, want 3", n)
	}
}

// A skill can be on in a vault folder, for agents started there, apart from the root.
func TestEnableInVaultDir(t *testing.T) {
	m, vault := newTestManager(t)
	if err := m.Disable("never-on", "/_news"); err != nil {
		t.Fatalf("disable with nothing on: %v", err)
	}
	writeSkill(t, filepath.Join(m.sourceDir, "news"))
	writeSkill(t, filepath.Join(m.sourceDir, "hylo-notes"))
	for _, name := range []string{"news", "hylo-notes"} {
		if err := m.Enable(name, "/_news/"); err != nil {
			t.Fatal(err)
		}
	}
	if got := enabledNames(m, "/_news"); !slices.Equal(got, []string{"hylo-notes", "news"}) {
		t.Fatalf("enabled in /_news = %v", got)
	}
	if got := enabledNames(m, "/"); !slices.Equal(got, []string{"hylo-notes"}) {
		t.Fatalf("enabled at root = %v", got)
	}
	got := listed(t, m)
	if n := got["news"]; onAtRoot(n) || len(n.Dirs) != 1 || n.Dirs[0] != "/_news" {
		t.Fatalf("news = %+v", n)
	}
	if h := got["hylo-notes"]; !onAtRoot(h) || len(h.Dirs) != 2 {
		t.Fatalf("hylo-notes = %+v", h)
	}

	// Reopening loads the saved state for every directory.
	reopened := &Manager{sourceDir: m.sourceDir, vaultRoot: vault, stateFile: m.stateFile}
	if err := reopened.loadState(); err != nil {
		t.Fatal(err)
	}
	if got := enabledNames(reopened, "/_news"); !slices.Equal(got, []string{"hylo-notes", "news"}) {
		t.Fatalf("reopened enabled in /_news = %v", got)
	}

	if err := m.Disable("news", "/_news"); err != nil {
		t.Fatal(err)
	}
	if got := enabledNames(m, "/_news"); !slices.Equal(got, []string{"hylo-notes"}) {
		t.Fatalf("after disable news = %v", got)
	}
	if err := m.Disable("hylo-notes", "/"); err == nil {
		t.Error("turned a built-in off at the root")
	}
	if err := m.DisableDir("/_news"); err != nil {
		t.Fatal(err)
	}
	if got := enabledNames(m, "/_news"); len(got) != 0 {
		t.Fatalf("a deleted bot's folder kept its skills: %v", got)
	}
	if h := listed(t, m)["hylo-notes"]; len(h.Dirs) != 1 || h.Dirs[0] != "/" {
		t.Fatalf("hylo-notes after DisableDir = %+v", h)
	}
	if err := m.Remove("news"); err != nil || len(listed(t, m)["news"].Dirs) != 0 {
		t.Fatalf("remove: %v", err)
	}
}

func TestOldStateMigratesToRoot(t *testing.T) {
	m, _ := newTestManager(t)
	if err := os.MkdirAll(filepath.Dir(m.stateFile), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(m.stateFile, []byte(`{"enabled_extra":["old"]}`), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := m.loadState(); err != nil {
		t.Fatal(err)
	}
	if d := m.st.Enabled["old"]; len(d) != 1 || d[0] != "/" || m.st.EnabledExtra != nil {
		t.Fatalf("state = %+v", m.st)
	}
}

func onAtRoot(s SkillInfo) bool { return slices.Contains(s.Dirs, "/") }

// Built-ins track the binary: edits, extra files and older copies are replaced,
// while hand-linked built-ins and other skills are left alone.
func TestSyncBuiltins(t *testing.T) {
	m, _ := newTestManager(t)
	notes := filepath.Join(m.sourceDir, "hylo-notes")
	writeSkill(t, notes)
	if err := os.WriteFile(filepath.Join(notes, "stale.md"), []byte("old"), 0o644); err != nil {
		t.Fatal(err)
	}
	dev := filepath.Join(t.TempDir(), "checkout")
	writeSkill(t, dev)
	if err := os.Symlink(dev, filepath.Join(m.sourceDir, "hylo-editor")); err != nil {
		t.Fatal(err)
	}
	writeSkill(t, filepath.Join(m.sourceDir, "own"))

	m.SyncBuiltins(slog.New(slog.NewTextHandler(io.Discard, nil)))

	for _, name := range DefaultSkills {
		if name == "hylo-editor" {
			continue
		}
		want, _ := treeHash(builtin.FS, name)
		if got, err := treeHash(os.DirFS(m.sourceDir), name); err != nil || got != want {
			t.Errorf("%s not in sync: %v", name, err)
		}
	}
	if target, _ := os.Readlink(filepath.Join(m.sourceDir, "hylo-editor")); target != dev {
		t.Errorf("hand-linked built-in replaced: %q", target)
	}
	if !isSkillDir(filepath.Join(m.sourceDir, "own")) {
		t.Error("non-built-in skill touched")
	}
	if entries, _ := os.ReadDir(m.sourceDir); len(entries) != len(DefaultSkills)+1 {
		t.Errorf("leftovers in source dir: %v", entries)
	}
}

// A retired built-in is deleted and wherever it was on, its replacement is.
func TestSyncBuiltinsRetires(t *testing.T) {
	m, vault := newTestManager(t)
	writeSkill(t, filepath.Join(m.sourceDir, "hylo-recap"))
	m.st.Enabled = map[string][]string{"hylo-recap": {"/_bots/_digest"}}

	m.SyncBuiltins(slog.New(slog.NewTextHandler(io.Discard, nil)))

	if _, err := os.Lstat(filepath.Join(m.sourceDir, "hylo-recap")); !os.IsNotExist(err) {
		t.Error("retired skill still in source dir")
	}
	if got := enabledNames(m, "/_bots/_digest"); !slices.Contains(got, "hylo-recall") || slices.Contains(got, "hylo-recap") {
		t.Errorf("enabled in /_bots/_digest = %v, want hylo-recall", got)
	}
	reloaded := &Manager{stateFile: filepath.Join(vault, ".hylo", "skills_state.json")}
	if err := reloaded.loadState(); err != nil {
		t.Fatal(err)
	}
	if _, ok := reloaded.st.Enabled["hylo-recap"]; ok || !slices.Contains(reloaded.st.Enabled["hylo-recall"], "/_bots/_digest") {
		t.Errorf("state not moved: %v", reloaded.st.Enabled)
	}
}

// Main-only built-ins can't be turned on for another bot, and an older state
// that did is cleared on sync.
func TestMainOnlySkillsStayAtRoot(t *testing.T) {
	m, _ := newTestManager(t)
	for _, name := range MainOnly {
		if !isDefault(name) {
			t.Errorf("%s is main-only but not built in", name)
		}
	}
	writeSkill(t, filepath.Join(m.sourceDir, "hylo-memory"))
	if err := m.Enable("hylo-memory", "/_bots/_x"); err == nil {
		t.Error("main-only skill turned on for another bot")
	}
	if !listed(t, m)["hylo-memory"].MainOnly {
		t.Error("main-only not reported")
	}

	m.st.Enabled = map[string][]string{"hylo-memory": {"/_bots/_x"}}
	m.SyncBuiltins(slog.New(slog.NewTextHandler(io.Discard, nil)))
	if _, ok := m.st.Enabled["hylo-memory"]; ok {
		t.Errorf("state kept: %v", m.st.Enabled)
	}
	if got := enabledNames(m, "/_bots/_x"); slices.Contains(got, "hylo-memory") {
		t.Errorf("main-only skill enabled in bot dir: %v", got)
	}
}

// Agents find a skill by its SKILL.md name, so each built-in must match its directory.
func TestBuiltinNamesMatchDirs(t *testing.T) {
	for _, name := range DefaultSkills {
		src, err := fs.ReadFile(builtin.FS, name+"/SKILL.md")
		if err != nil {
			t.Fatal(err)
		}
		fm, _ := util.ParseFrontmatter(src)
		var got string
		for _, e := range fm.All {
			if e.Key == "name" {
				got = e.Value
			}
		}
		if got != name {
			t.Errorf("%s/SKILL.md is named %q", name, got)
		}
		if _, ok := Retired[name]; ok {
			t.Errorf("%s is both shipped and retired", name)
		}
	}
}

// Apps keep their skills in a root of their own (internal/apps): the user's
// list never shows them, both link into the same bot folders, and the user's
// can't take an app's name, which would link to the same place.
func TestAppSkillsLiveApart(t *testing.T) {
	home, vault := t.TempDir(), t.TempDir()
	user := OpenAt(filepath.Join(home, "skills"), vault, filepath.Join(vault, ".hylo", "skills_state.json"))
	apps := OpenAt(filepath.Join(home, "apps", "skills"), vault, filepath.Join(vault, ".hylo", "app_skills.json"))
	writeSkill(t, filepath.Join(home, "skills", "humanizer"))
	writeSkill(t, filepath.Join(home, "apps", "skills", "weread-skills"))

	if _, ok := listed(t, user)["weread-skills"]; ok || !user.Has("humanizer") || user.Has("weread-skills") {
		t.Fatal("the user's skills show an app's")
	}
	if err := apps.Enable("weread-skills", "/_bots/_reader"); err != nil {
		t.Fatal(err)
	}
	if got := enabledNames(apps, "/_bots/_reader"); !slices.Equal(got, []string{"weread-skills"}) {
		t.Fatalf("enabled app skills = %v", got)
	}
	if got := apps.EnabledDirs("weread-skills"); !slices.Equal(got, []string{"/_bots/_reader"}) {
		t.Fatalf("enabled dirs = %v", got)
	}

	user.SetReserved(func(name string) string {
		if name == "weread-skills" {
			return "WeChat Reading"
		}
		return ""
	})
	if _, err := user.Add("someone/weread-skills", "", false); err == nil {
		t.Fatal("the user's skills took an app's name")
	}

	if err := apps.Remove("weread-skills"); err != nil {
		t.Fatal(err)
	}
	if got := enabledNames(apps, "/_bots/_reader"); len(got) != 0 || apps.Has("weread-skills") {
		t.Fatal("removing the app's skill left it behind")
	}
}
