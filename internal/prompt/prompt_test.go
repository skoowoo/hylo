package prompt

import (
	"strings"
	"testing"
)

func ids(r Run) string {
	var out []string
	for _, p := range Parts(r) {
		out = append(out, p.ID)
	}
	return strings.Join(out, ",")
}

func TestSectionsApplyByRun(t *testing.T) {
	cases := []struct {
		run  Run
		want string
	}{
		{Run{}, "global,vault,choices,embed"},
		{Run{Bot: " ", MCP: true}, "global,vault,mcp,choices,embed"},
		{Run{Bot: "be brief", MCP: true, Intro: &Intro{}}, "global,vault,bot,mcp,choices,embed,intro"},
		{Run{Kind: OneShot, MCP: true}, ""},
		{Run{Kind: OneShot, Main: true, Bot: HyloBot, MCP: true}, ""},
		{Run{Main: true, MCP: true}, "global,vault,main,mcp,choices,embed,capabilities"},
		{Run{Main: true}, "global,vault,main,choices,embed"},
		{Run{Main: true, MCP: true, Intro: &Intro{}}, "global,vault,main,mcp,choices,embed,intro"},
		{Run{Main: true, MCP: true, Apps: []App{{ID: "x"}}}, "global,vault,main,mcp,choices,embed,capabilities,apps"},
		{Run{MCP: true, Apps: []App{{ID: "x"}}}, "global,vault,mcp,choices,embed,apps"},
		{Run{Apps: []App{{ID: "x"}}}, "global,vault,choices,embed"},
		{Run{Apps: []App{{ID: "weread", Skill: "weread-skills"}}}, "global,vault,choices,embed,apps"},
		{Run{Kind: Round, Main: true, MCP: true, Agenda: true, Apps: []App{{ID: "x"}}}, "global,vault,main,mcp,agenda,apps"},
		{Run{Kind: Round, Bot: "inspect", Intro: &Intro{}}, "global,vault,bot"},
		{Run{Kind: Wake, Main: true, MCP: true, Agenda: true}, "global,vault,main,mcp,choices,embed,capabilities,agenda"},
		{Run{Kind: Wake, MCP: true, Intro: &Intro{}}, "global,vault,mcp,choices,embed"},
	}
	for _, c := range cases {
		if got := ids(c.run); got != c.want {
			t.Errorf("%+v: %s, want %s", c.run, got, c.want)
		}
	}
}

func TestMainRoleSurvivesPreferencesAndLegacyDefaults(t *testing.T) {
	legacy := []string{"", HyloBot, "Use a concise tone."}
	for text := range SupersededMain {
		legacy = append(legacy, text+"\n\n")
	}
	for _, kind := range []Kind{Chat, Round, Wake} {
		for _, text := range legacy {
			r := Run{Main: true, Kind: kind, Bot: text}
			got := System(r)
			if n := strings.Count(got, HyloBot); n != 1 {
				t.Fatalf("kind %d: main role appeared %d times", kind, n)
			}
			if text == "Use a concise tone." && !strings.Contains(got, text) {
				t.Fatal("custom preferences were lost")
			}
			if text != "" && text != "Use a concise tone." {
				for _, part := range Parts(r) {
					if part.ID == SectionBot {
						t.Fatal("stored default was included as additional preferences")
					}
				}
			}
		}
	}
	got := System(Run{Bot: "You bring the user today's news."})
	if strings.Contains(got, HyloBot) || !strings.Contains(got, "You bring the user today's news.") {
		t.Fatal("specialist bot inherited the main role or lost its own")
	}
}

func TestSkillAppDoesNotRequireMCP(t *testing.T) {
	got := System(Run{Apps: []App{
		{ID: "podwise", Name: "Podwise"},
		{ID: "weread", Name: "WeChat Reading", Skill: "weread-skills"},
	}})
	if !strings.Contains(got, "Use its skill `weread-skills`") || strings.Contains(got, "Podwise") {
		t.Fatal(got)
	}
}

func TestGlobalPromptIsTheBuiltInText(t *testing.T) {
	got := System(Run{Bot: "bot"})
	if !strings.HasPrefix(got, GlobalDefault+"\n\n---\n\n"+vaultText+"\n\n---\n\nbot\n") {
		t.Fatalf("%q", got)
	}
}

func TestInstructionsIncludeVaultAndWorkingDir(t *testing.T) {
	full := Instructions("sys", "/vault", "/")
	if !strings.HasPrefix(full, "# Instructions\n\nsys") || !strings.Contains(full, "directory: /vault (the vault root)") {
		t.Fatal(full)
	}
	if sub := Instructions("sys", "/vault/_bots/_news", "/_bots/_news"); !strings.Contains(sub, "directory: /vault/_bots/_news (vault path /_bots/_news; the vault root is /vault)") {
		t.Fatal(sub)
	}
	if got := SystemInstructions("sys"); got != "# Instructions\n\nsys" {
		t.Fatal(got)
	}
	if got := TurnContext("/vault", "/"); got != "Your working directory: /vault (the vault root)" {
		t.Fatal(got)
	}
}

// Each app says how the bot reaches it: its skill, or the apps_* tools.
func TestAppsNameHowToReachThem(t *testing.T) {
	got := System(Run{Main: true, MCP: true, Apps: []App{
		{ID: "podwise", Name: "Podwise", About: "Podcasts.", Guidance: "Act as a curator."},
		{ID: "weread", Name: "WeChat Reading", About: "Reading.", Skill: "weread-skills"},
	}})
	for _, want := range []string{"- Podwise: Podcasts. Act as a curator. Its tools run through `hylo_apps_tools` and `hylo_apps_call` with app `podwise`",
		"- WeChat Reading: Reading. Use its skill `weread-skills`"} {
		if !strings.Contains(got, want) {
			t.Fatalf("missing %q in:\n%s", want, got)
		}
	}
}

// The example has to be a block the chat turns into buttons.
func TestChoicesShowsAWorkingBlock(t *testing.T) {
	if !strings.Contains(choicesText, "```choices\n- ") || !strings.Contains(choicesText, "- [ ] option") {
		t.Fatal(choicesText)
	}
}

func TestEmbedShowsAWorkingBlock(t *testing.T) {
	if !strings.Contains(embedText, "```embed\nhttps://") {
		t.Fatal(embedText)
	}
}

func TestMCPHintFindsTheTools(t *testing.T) {
	for _, want := range []string{"hylo_", "hylo_read", "hylo_extract_*", "`read`", "`bash`"} {
		if !strings.Contains(mcpText, want) {
			t.Errorf("hint missing %q", want)
		}
	}
}

func TestIntroQuotesTheGreeting(t *testing.T) {
	p := (&Intro{Greeting: " Your Q3 plan keeps asking who it's for.\n", Overview: "- 4 notes"}).text()
	if !strings.Contains(p, `"Your Q3 plan keeps asking who it's for."`) || !strings.Contains(p, "hylo-setup") {
		t.Fatalf("prompt misses the greeting or the skill: %s", p)
	}
	if strings.Contains((&Intro{}).text(), "already opened") {
		t.Fatal("no greeting, nothing to quote")
	}
}

func TestIntroKeepsTheHelloLanguage(t *testing.T) {
	if p := (&Intro{Lang: "zh-Hans-CN"}).text(); !strings.Contains(p, "locale zh-Hans-CN") || strings.Contains(p, "language the user writes in") {
		t.Fatal(p)
	}
	if p := (&Intro{}).text(); strings.Contains(p, "language") {
		t.Fatal(p)
	}
}

func TestHelloSceneFollowsTheUser(t *testing.T) {
	obsidian := []HelloVault{{Name: "Work", LastOpened: "opened yesterday"}}
	for _, c := range []struct {
		h    Hello
		want string
	}{
		{Hello{Notes: 3, OtherVaults: obsidian}, HelloSeen},
		{Hello{OtherVaults: obsidian, NoteApps: []string{"Bear"}}, HelloObsidian},
		{Hello{NoteApps: []string{"Bear"}}, HelloOtherApp},
		{Hello{}, HelloFresh},
	} {
		if got := c.h.Scene(); got != c.want {
			t.Errorf("%+v: scene %q, want %q", c.h, got, c.want)
		}
	}
}

func TestHelloMatchesTheVault(t *testing.T) {
	empty := HelloMessage(Hello{Vault: "Hylo Vault", Lang: "zh-CN", Now: "Monday 21:40"})
	if !strings.Contains(empty, "brand new and empty") || !strings.Contains(empty, "first note that fits their time of day") || !strings.Contains(empty, "zh-CN") {
		t.Fatal(empty)
	}
	full := HelloMessage(Hello{Vault: "Notes", Notes: 12, Obsidian: true, Folders: []string{"Work"},
		Recent:      []HelloNote{{Title: "Q3 plan", Excerpt: "Who is the first user?", Age: "today"}},
		Older:       []HelloNote{{Title: "Pricing", Age: "5 months ago"}},
		WritingTime: "late at night"})
	for _, want := range []string{`holds 12 notes; it is also their Obsidian vault, mostly in "Work"`, `"Q3 plan", today: "Who is the first user?"`, `"Pricing", 5 months ago`, "mostly write late at night", "only a reader of these notes", "note titles are mostly written in"} {
		if !strings.Contains(full, want) {
			t.Fatalf("missing %q in:\n%s", want, full)
		}
	}
	if p := HelloMessage(Hello{Vault: "Notes", Notes: 3}); strings.Contains(p, "Most recently edited") || strings.Contains(p, "older notes") {
		t.Fatal(p)
	}
	vault := HelloMessage(Hello{Vault: "Hylo Vault", OtherVaults: []HelloVault{{Name: "Work", LastOpened: "opened yesterday"}, {Name: "Old"}}})
	if !strings.Contains(vault, `didn't give Hylo: "Work" (opened yesterday), "Old".`) || !strings.Contains(vault, "Obsidian keeps working on it") || !strings.Contains(vault, "locale English") {
		t.Fatal(vault)
	}
	app := HelloMessage(Hello{Vault: "Hylo Vault", NoteApps: []string{"Bear", "Notion"}})
	if !strings.Contains(app, "installed on this computer: Bear, Notion.") || !strings.Contains(app, "export to Markdown") {
		t.Fatal(app)
	}
}

func TestFillIsSinglePass(t *testing.T) {
	got := Fill("{Name}: {Content} {Missing}", map[string]string{"Name": "a", "Content": "says {Name}"})
	if got != "a: says {Name} {Missing}" {
		t.Fatal(got)
	}
}

func TestSilentReply(t *testing.T) {
	if !strings.Contains(WakeRequest("Your trigger", "task"), "`"+SilentReply+"`") {
		t.Error("a wake doesn't offer the silent reply")
	}
	for reply, want := range map[string]bool{
		"[silent]":                            true,
		"Searching your notes…\n\n[silent]\n": true,
		"":                                    false,
		"# Recall\n\nNothing [silent] here.":  false,
	} {
		if got := IsSilent(reply); got != want {
			t.Errorf("IsSilent(%q) = %v", reply, got)
		}
	}
}

func TestSupersededPromptsMoveForward(t *testing.T) {
	current := map[string]bool{TriggerCompile: true, TriggerCurate: true, TriggerMemory: true, TriggerRecallShort: true, TriggerRecallWeekly: true, TriggerRecallRandom: true}
	for old, repl := range Superseded {
		if current[old] {
			t.Errorf("a current prompt is marked superseded: %q", old)
		}
		if !current[repl] {
			t.Errorf("superseded prompt moves to a non-built-in text: %q", repl)
		}
	}
}
