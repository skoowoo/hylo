package mate

import (
	"errors"
	"path/filepath"
	"testing"
	"time"
)

func pulseStore(t *testing.T) (*Store, string) {
	t.Helper()
	s, err := Open(filepath.Join(t.TempDir(), "vault"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	m := &Mate{Name: "Hylo", Main: true, Enabled: true}
	if err := s.CreateMate(m); err != nil {
		t.Fatal(err)
	}
	return s, m.ID
}

func TestAgendaDueFiresOnce(t *testing.T) {
	s, id := pulseStore(t)
	now := time.Now()
	due, err := s.AddAgenda(id, "ask how the talk went", now.Add(-time.Minute))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.AddAgenda(id, "later", now.Add(time.Hour)); err != nil {
		t.Fatal(err)
	}
	if _, err := s.AddAgenda(id, "someday", time.Time{}); err != nil {
		t.Fatal(err)
	}
	got, _ := s.DueAgenda(id, now)
	if len(got) != 1 || got[0].ID != due.ID {
		t.Fatalf("due = %+v", got)
	}
	if err := s.MarkAgendaFired([]string{due.ID}, now); err != nil {
		t.Fatal(err)
	}
	if got, _ := s.DueAgenda(id, now); len(got) != 0 {
		t.Fatalf("a fired item woke the bot again: %+v", got)
	}
	open, _ := s.OpenAgenda(id)
	if len(open) != 3 || open[0].ID != due.ID || open[2].Text != "someday" {
		t.Fatalf("open = %+v", open)
	}
	if err := s.FinishAgenda(id, due.ID); err != nil {
		t.Fatal(err)
	}
	if err := s.FinishAgenda(id, due.ID); !errors.Is(err, ErrAgendaItemNotFound) {
		t.Fatalf("finishing twice: %v", err)
	}
	if err := s.FinishAgenda("other-bot", open[1].ID); !errors.Is(err, ErrAgendaItemNotFound) {
		t.Fatalf("another bot finished it: %v", err)
	}
}

func TestPulseJournal(t *testing.T) {
	s, id := pulseStore(t)
	t0 := time.Now().Add(-time.Hour)
	p, err := s.StartPulse(id, "chance", t0)
	if err != nil {
		t.Fatal(err)
	}
	p.Decision, p.Brief, p.EndedAt, p.Wrote = PulseSpeak, "tell them", t0.Add(time.Minute), []string{"/a.md"}
	if err := s.EndPulse(p); err != nil {
		t.Fatal(err)
	}
	if err := s.SetPulseDelivery(p.ID, "sent"); err != nil {
		t.Fatal(err)
	}
	if settled, _ := s.PulseSettled(id); time.Since(settled) > time.Minute {
		t.Fatalf("settled at %v, not when the brief's chat turn ended", settled)
	}
	n, last, err := s.PulseCount(id, t0)
	if err != nil || n != 1 || !last.Equal(time.UnixMilli(t0.UnixMilli())) {
		t.Fatalf("count = %d, %v, %v", n, last, err)
	}
	ps, _ := s.ListPulses(id, 5)
	if len(ps) != 1 || ps[0].Delivery != "sent" || ps[0].Brief != "tell them" || len(ps[0].Wrote) != 1 {
		t.Fatalf("journal = %+v", ps)
	}
	acts, _ := s.ListNoteActivity(t0, time.Now())
	if len(acts) != 1 || acts[0].Actor != id || acts[0].Action != NoteAccessWrite {
		t.Fatalf("a round's write is not the bot's activity: %+v", acts)
	}
}

func TestSentWakesReplied(t *testing.T) {
	s, id := pulseStore(t)
	conv, _ := s.CreateConversation(id)
	a, _ := s.InsertMessage(Message{ConversationID: conv.ID, Role: "assistant", MateID: id, Status: "succeeded", Content: "found something", TriggerEvent: string(MateEventPulse)})
	time.Sleep(2 * time.Millisecond)
	if _, err := s.InsertMessage(Message{ConversationID: conv.ID, Role: "user", MateID: id, Content: "thanks"}); err != nil {
		t.Fatal(err)
	}
	ws, err := s.SentWakes(id, time.Now().Add(-time.Hour), time.Now())
	if err != nil || len(ws) != 1 || !ws[0].Replied || ws[0].Event != "pulse" {
		t.Fatalf("sent = %+v, %v", ws, err)
	}
	if last, _ := s.LastUserMessageAt(id); last.Before(a.CreatedAt) {
		t.Fatalf("last user message %v", last)
	}
}

func TestBotChatMarksUnread(t *testing.T) {
	s, id := pulseStore(t)
	conv, _ := s.StartConversation(id, "")
	s.InsertMessage(Message{ConversationID: conv.ID, Role: "user", MateID: id, Content: "hi"})
	hello, _ := s.InsertMessage(Message{ConversationID: conv.ID, Role: "assistant", MateID: id, Status: "succeeded", Content: "hello"})
	if _, err := s.MarkChatSeen(id, []string{hello.ID}); err != nil {
		t.Fatal(err)
	}
	time.Sleep(2 * time.Millisecond)
	s.InsertMessage(Message{ConversationID: conv.ID, Role: "wake", MateID: id, Content: "task", TriggerEvent: "scheduled"})
	s.InsertMessage(Message{ConversationID: conv.ID, Role: "assistant", MateID: id, Status: "succeeded", Content: "news", TriggerEvent: "scheduled"})
	chat, lines, more, err := s.BotChat(id, "", 10)
	if err != nil || chat != conv.ID || more || len(lines) != 3 {
		t.Fatalf("chat = %q %+v %v %v", chat, lines, more, err)
	}
	if lines[1].Unread || !lines[2].Unread || !lines[2].OnItsOwn || lines[2].Source != "Scheduled" {
		t.Fatalf("lines = %+v", lines)
	}
}

func TestSentWakesAttributionAndWindow(t *testing.T) {
	s, id := pulseStore(t)
	conv, _ := s.CreateConversation(id)
	t0 := time.Now().Add(-2 * time.Hour)
	m1, _ := s.InsertMessage(Message{ConversationID: conv.ID, Role: "assistant", MateID: id, Status: "succeeded", Content: "first", TriggerEvent: string(MateEventPulse)})
	m2, _ := s.InsertMessage(Message{ConversationID: conv.ID, Role: "assistant", MateID: id, Status: "succeeded", Content: "second", TriggerEvent: string(MateEventPulse)})
	u1, _ := s.InsertMessage(Message{ConversationID: conv.ID, Role: "user", MateID: id, Content: "tell me more"})
	// Space timestamps deterministically: m1 at t0, m2 at t0+20m, u1 at t0+25m (5m after m2).
	_, _ = s.db.Exec(`UPDATE chat_messages SET created_at = ?, updated_at = ? WHERE id = ?`, t0.UnixMilli(), t0.UnixMilli(), m1.ID)
	_, _ = s.db.Exec(`UPDATE chat_messages SET created_at = ?, updated_at = ? WHERE id = ?`, t0.Add(20*time.Minute).UnixMilli(), t0.Add(20*time.Minute).UnixMilli(), m2.ID)
	_, _ = s.db.Exec(`UPDATE chat_messages SET created_at = ?, updated_at = ? WHERE id = ?`, t0.Add(25*time.Minute).UnixMilli(), t0.Add(25*time.Minute).UnixMilli(), u1.ID)

	ws, err := s.SentWakes(id, t0.Add(-time.Minute), time.Now())
	if err != nil || len(ws) != 2 {
		t.Fatalf("ws = %+v, err = %v", ws, err)
	}
	if ws[0].Replied || !ws[0].NextUserAt.IsZero() {
		t.Fatalf("earlier ignored wake stole later reply: %+v", ws[0])
	}
	if !ws[1].Replied || ws[1].NextUserText != "tell me more" {
		t.Fatalf("second wake missed quick reply: %+v", ws[1])
	}
}

func TestPulseSentCountTopicsFocusAndFellows(t *testing.T) {
	s, id := pulseStore(t)
	now := time.Now()
	// Normal speak sent
	p1, _ := s.StartPulse(id, "You woke because 1 note changed.", now.Add(-2*time.Hour))
	p1.Decision, p1.Brief, p1.Topic, p1.EndedAt = PulseSpeak, "b1", "Topic A", now.Add(-119*time.Minute)
	_ = s.EndPulse(p1)
	_ = s.SetPulseDelivery(p1.ID, "sent")
	// Speak skipped by chat (excluded from sent count, included in recent topics)
	p2, _ := s.StartPulse(id, "Nothing in particular woke you.", now.Add(-time.Hour))
	p2.Decision, p2.Brief, p2.Topic, p2.EndedAt = PulseSpeak, "b2", "Topic B", now.Add(-59*time.Minute)
	_ = s.EndPulse(p2)
	_ = s.SetPulseDelivery(p2.ID, "silent")
	// Due agenda speak (excluded from sent cap)
	p3, _ := s.StartPulse(id, `Agenda items came due: "remind".`, now.Add(-30*time.Minute))
	p3.Decision, p3.Brief, p3.EndedAt = PulseSpeak, "b3", now.Add(-29*time.Minute)
	_ = s.EndPulse(p3)
	_ = s.SetPulseDelivery(p3.ID, "sent")

	n, last, err := s.PulseSentCount(id, now.Add(-3*time.Hour))
	if err != nil || n != 1 || last.IsZero() {
		t.Fatalf("PulseSentCount = %d, %v, %v", n, last, err)
	}
	topics, err := s.RecentTopics(id, now.Add(-24*time.Hour), 10)
	if err != nil || len(topics) != 2 || topics[0].Topic != "Topic B" || topics[0].Delivery != "silent" || topics[1].Topic != "Topic A" {
		t.Fatalf("RecentTopics = %+v, %v", topics, err)
	}

	_ = s.RecordUserVisit("/hot.md", NoteAccessWrite, now.Add(-10*time.Minute))
	_ = s.RecordUserVisit("/hot.md", NoteAccessRead, now.Add(-5*time.Minute))
	_ = s.RecordUserVisit("/_bots/ignore.md", NoteAccessWrite, now.Add(-5*time.Minute))
	focus, err := s.RecentFocusNotes(now.Add(-24*time.Hour), 5)
	if err != nil || len(focus) != 1 || focus[0].Path != "/hot.md" || focus[0].Writes != 1 || focus[0].Reads != 1 {
		t.Fatalf("RecentFocusNotes = %+v, %v", focus, err)
	}

	fellow := &Mate{Name: "News", Enabled: true}
	_ = s.CreateMate(fellow)
	conv, _ := s.StartConversation(fellow.ID, "")
	_, _ = s.InsertMessage(Message{ConversationID: conv.ID, Role: "assistant", MateID: fellow.ID, Status: "succeeded", Content: "morning roundup", TriggerEvent: "scheduled"})
	fls, err := s.FellowBotLatest(id)
	if err != nil || len(fls) != 1 || fls[0].Name != "News" || !fls[0].Unread || fls[0].Text != "morning roundup" {
		t.Fatalf("FellowBotLatest = %+v, %v", fls, err)
	}
}
