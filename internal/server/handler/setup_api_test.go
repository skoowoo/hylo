package handler

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/hardhacker/hylo/internal/mate"
	"github.com/hardhacker/hylo/internal/prompt"
	"github.com/hardhacker/hylo/internal/skills"
	builtin "github.com/hardhacker/hylo/skills"
)

func TestSetupBotOnlyForAnEmptyVault(t *testing.T) {
	store, err := mate.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	api := &AgentAPI{logger: slog.Default(), store: store}
	post := func() (int, string) {
		w := httptest.NewRecorder()
		body := `{"model":"deepseek/deepseek-flash","greeting":"Your notes keep circling one question."}`
		api.SetupBotPOST(w, httptest.NewRequest(http.MethodPost, "/api/setup/bot", strings.NewReader(body)))
		var out struct{ MateID string }
		_ = json.Unmarshal(w.Body.Bytes(), &out)
		return w.Code, out.MateID
	}

	code, id := post()
	if code != http.StatusCreated || id == "" {
		t.Fatalf("first setup: %d %q", code, id)
	}
	if bot, _ := store.GetMate(id); bot.Model != "deepseek/deepseek-flash" || !bot.Main || bot.Cwd != "/" || bot.SystemPrompt != "" {
		t.Fatalf("bot %+v", bot)
	}
	triggers, _ := store.ListTriggers(id)
	var names []string
	for _, tr := range triggers {
		names = append(names, tr.Name)
	}
	if got := strings.Join(names, ","); got != "Compiler,Compiler,Memory,Knowledge Curation" {
		t.Fatalf("trigger names in order: %s", got)
	}
	memory := triggers[2]
	if !memory.Enabled || memory.Schedule != "daily 01:05" || memory.Prompt != prompt.TriggerMemory ||
		!slices.Equal(memory.EventTypes, []string{string(mate.MateEventScheduled)}) {
		t.Fatalf("daily memory trigger: %+v", memory)
	}
	curation := triggers[3]
	if !curation.Enabled || curation.Schedule != "weekly sun 01:15" || curation.Prompt != prompt.TriggerCurate ||
		!slices.Equal(curation.EventTypes, []string{string(mate.MateEventScheduled)}) {
		t.Fatalf("weekly curation trigger: %+v", curation)
	}
	convs, _ := store.ListConversations(id)
	msgs, _ := store.ListMessages(convs[0].ID)
	if len(msgs) != 1 || msgs[0].Role != "assistant" || msgs[0].MateID != id {
		t.Fatalf("greeting: %+v", msgs)
	}

	if code, id := post(); code != http.StatusOK || id != "" {
		t.Fatalf("second setup: %d %q", code, id)
	}
}

func TestHyloBotTriggersAreValid(t *testing.T) {
	bot, triggers := hyloBot("")
	if err := mate.ValidateTriggers(triggers); err != nil {
		t.Fatal(err)
	}
	// Prompts call skills by name; a renamed built-in would leave them pointing nowhere.
	texts := []string{prompt.HyloBot, bot.SystemPrompt}
	for _, tr := range triggers {
		texts = append(texts, tr.Prompt)
	}
	for _, name := range regexp.MustCompile(`hylo-[a-z-]*[a-z]`).FindAllString(strings.Join(texts, "\n"), -1) {
		if !slices.Contains(skills.DefaultSkills, name) {
			t.Errorf("prompt names %s, which is not a built-in skill", name)
		}
	}
}

func TestRecallBotStepQuotesTriggerPrompts(t *testing.T) {
	b, err := builtin.FS.ReadFile("hylo-setup/steps/recall-bot.md")
	if err != nil {
		t.Fatal(err)
	}
	// The step quotes them indented under a list item.
	step := regexp.MustCompile(`(?m)^ +`).ReplaceAllString(string(b), "")
	for _, p := range []string{prompt.TriggerRecallWeekly, prompt.TriggerRecallRandom} {
		if !strings.Contains(step, p) {
			t.Errorf("recall-bot step doesn't quote %q", p)
		}
	}
}
