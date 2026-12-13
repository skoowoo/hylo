package mate

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
)

// MateEventPulse marks a wake a bot's own rounds started (internal/pulse).
// Not a trigger event: no trigger can be set on it.
const MateEventPulse MateEventType = "pulse"

const pulseSchemaSQL = `
-- What a bot means to do or follow up on; a due item wakes it once.
CREATE TABLE IF NOT EXISTS bot_agenda (
    id          TEXT    PRIMARY KEY,
    mate_id     TEXT    NOT NULL REFERENCES mates(id) ON DELETE CASCADE,
    text        TEXT    NOT NULL,
    due_at      INTEGER NOT NULL DEFAULT 0,
    fired_at    INTEGER NOT NULL DEFAULT 0,
    done_at     INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS bot_agenda_mate_idx ON bot_agenda(mate_id, done_at);

-- One of a bot's own rounds: why it woke, what it decided, how it ended.
CREATE TABLE IF NOT EXISTS pulse_runs (
    id          TEXT    PRIMARY KEY,
    mate_id     TEXT    NOT NULL REFERENCES mates(id) ON DELETE CASCADE,
    at          INTEGER NOT NULL,
    ended_at    INTEGER NOT NULL DEFAULT 0,
    why         TEXT    NOT NULL DEFAULT '',
    decision    TEXT    NOT NULL DEFAULT '',
    summary     TEXT    NOT NULL DEFAULT '',
    brief       TEXT    NOT NULL DEFAULT '',
    wrote       TEXT    NOT NULL DEFAULT '',
    delivery    TEXT    NOT NULL DEFAULT '',
    delivered_at INTEGER NOT NULL DEFAULT 0,
    run_id      TEXT    NOT NULL DEFAULT '',
    nudged      TEXT    NOT NULL DEFAULT '',
    topic       TEXT    NOT NULL DEFAULT '',
    mode        TEXT    NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS pulse_runs_mate_idx ON pulse_runs(mate_id, at);
`

// AgendaItem is something a bot means to do or follow up on.
type AgendaItem struct {
	ID      string    `json:"id"`
	MateID  string    `json:"mateId"`
	Text    string    `json:"text"`
	Due     time.Time `json:"due,omitzero"`
	FiredAt time.Time `json:"firedAt,omitzero"` // when a round first saw it due
	Created time.Time `json:"created"`
}

// ErrAgendaItemNotFound is a finish of an item the bot doesn't have open.
var ErrAgendaItemNotFound = errors.New("no open agenda item with that id")

// Pulse decisions.
const (
	PulseSilent = "silent" // looked, nothing worth saying
	PulseSpeak  = "speak"  // handed a brief to the chat
	PulseFailed = "failed"
)

// PulseRun is one of a bot's own rounds.
type PulseRun struct {
	ID       string    `json:"id"`
	MateID   string    `json:"mateId"`
	At       time.Time `json:"at"`
	EndedAt  time.Time `json:"endedAt,omitzero"`
	Why      string    `json:"why"`
	Decision string    `json:"decision"`
	Summary  string    `json:"summary"`
	Brief    string    `json:"brief"`
	Wrote    []string  `json:"wrote,omitempty"` // notes the round wrote, though it shouldn't
	// Nudged names the nudges its brief raises, each with the items it covered.
	Nudged map[string][]string `json:"nudged,omitempty"`
	// Topic is a short identifier for the brief's subject, used to avoid repeating it.
	Topic string `json:"topic,omitempty"`
	// Mode is the proactive stance chosen for the brief (companion, help, radar, sparring).
	Mode string `json:"mode,omitempty"`
	// Delivery is how the chat turn the brief started ended: sent, silent or failed.
	Delivery string `json:"delivery"`
	RunID    string `json:"runId"`
}

// AddAgenda adds an open item; a zero due has no time.
func (s *Store) AddAgenda(mateID, text string, due time.Time) (AgendaItem, error) {
	it := AgendaItem{ID: uuid.NewString(), MateID: mateID, Text: strings.TrimSpace(text), Due: due, Created: time.Now()}
	if it.Text == "" {
		return AgendaItem{}, errors.New("agenda item text is empty")
	}
	_, err := s.db.Exec(`INSERT INTO bot_agenda(id, mate_id, text, due_at, created_at) VALUES (?,?,?,?,?)`,
		it.ID, mateID, it.Text, unixMs(due), it.Created.UnixMilli())
	if err != nil {
		return AgendaItem{}, fmt.Errorf("mate: add agenda: %w", err)
	}
	return it, nil
}

// OpenAgenda lists a bot's open items, timed ones first by due time.
func (s *Store) OpenAgenda(mateID string) ([]AgendaItem, error) {
	return s.queryAgenda(`WHERE mate_id = ? AND done_at = 0 ORDER BY due_at = 0, due_at, created_at`, mateID)
}

// DueAgenda lists open items due by now that no round has seen yet.
func (s *Store) DueAgenda(mateID string, now time.Time) ([]AgendaItem, error) {
	return s.queryAgenda(`WHERE mate_id = ? AND done_at = 0 AND fired_at = 0 AND due_at > 0 AND due_at <= ? ORDER BY due_at`, mateID, now.UnixMilli())
}

func (s *Store) queryAgenda(where string, args ...any) ([]AgendaItem, error) {
	rows, err := s.db.Query(`SELECT id, mate_id, text, due_at, fired_at, created_at FROM bot_agenda `+where, args...)
	if err != nil {
		return nil, fmt.Errorf("mate: list agenda: %w", err)
	}
	defer rows.Close()
	var out []AgendaItem
	for rows.Next() {
		var it AgendaItem
		var due, fired, created int64
		if err := rows.Scan(&it.ID, &it.MateID, &it.Text, &due, &fired, &created); err != nil {
			return nil, err
		}
		it.Due, it.FiredAt, it.Created = fromMs(due), fromMs(fired), fromMs(created)
		out = append(out, it)
	}
	return out, rows.Err()
}

// MarkAgendaFired records that a round woke for these items, so each wakes the bot once.
func (s *Store) MarkAgendaFired(ids []string, at time.Time) error {
	for _, id := range ids {
		if _, err := s.db.Exec(`UPDATE bot_agenda SET fired_at = ? WHERE id = ? AND fired_at = 0`, at.UnixMilli(), id); err != nil {
			return fmt.Errorf("mate: fire agenda: %w", err)
		}
	}
	return nil
}

// FinishAgenda closes one of the bot's open items.
func (s *Store) FinishAgenda(mateID, id string) error {
	res, err := s.db.Exec(`UPDATE bot_agenda SET done_at = ? WHERE id = ? AND mate_id = ? AND done_at = 0`,
		time.Now().UnixMilli(), id, mateID)
	if err != nil {
		return fmt.Errorf("mate: finish agenda: %w", err)
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrAgendaItemNotFound
	}
	return nil
}

// StartPulse records a round as it begins.
func (s *Store) StartPulse(mateID, why string, at time.Time) (PulseRun, error) {
	p := PulseRun{ID: uuid.NewString(), MateID: mateID, At: at, Why: why}
	if _, err := s.db.Exec(`INSERT INTO pulse_runs(id, mate_id, at, why) VALUES (?,?,?,?)`, p.ID, mateID, at.UnixMilli(), why); err != nil {
		return PulseRun{}, fmt.Errorf("mate: start pulse: %w", err)
	}
	return p, nil
}

// EndPulse records how a round ended. Notes it wrote count as the bot's writes.
func (s *Store) EndPulse(p PulseRun) error {
	wrote := ""
	if len(p.Wrote) > 0 {
		b, _ := json.Marshal(p.Wrote)
		wrote = string(b)
	}
	nudged := ""
	if len(p.Nudged) > 0 {
		b, _ := json.Marshal(p.Nudged)
		nudged = string(b)
	}
	tx, err := s.db.Begin()
	if err != nil {
		return fmt.Errorf("mate: end pulse tx: %w", err)
	}
	defer tx.Rollback() //nolint:errcheck
	if _, err := tx.Exec(`UPDATE pulse_runs SET ended_at = ?, decision = ?, summary = ?, brief = ?, wrote = ?, run_id = ?, nudged = ?, topic = ?, mode = ? WHERE id = ?`,
		unixMs(p.EndedAt), p.Decision, p.Summary, p.Brief, wrote, p.RunID, nudged, p.Topic, p.Mode, p.ID); err != nil {
		return fmt.Errorf("mate: end pulse: %w", err)
	}
	for _, path := range p.Wrote {
		if _, err := tx.Exec(`INSERT INTO note_activity(path, actor, action, at) VALUES (?,?,?,?)`,
			path, p.MateID, NoteAccessWrite, unixMs(p.EndedAt)); err != nil {
			return fmt.Errorf("mate: pulse note activity: %w", err)
		}
	}
	return tx.Commit()
}

// SetPulseDelivery records how the chat turn of round id's brief ended.
func (s *Store) SetPulseDelivery(id, delivery string) error {
	_, err := s.db.Exec(`UPDATE pulse_runs SET delivery = ?, delivered_at = ? WHERE id = ? AND delivery = ''`,
		delivery, time.Now().UnixMilli(), id)
	if err != nil {
		return fmt.Errorf("mate: pulse delivery: %w", err)
	}
	return nil
}

// ListPulses returns a bot's latest rounds, newest first.
func (s *Store) ListPulses(mateID string, limit int) ([]PulseRun, error) {
	rows, err := s.db.Query(`SELECT id, mate_id, at, ended_at, why, decision, summary, brief, wrote, delivery, run_id, nudged, topic, mode
		FROM pulse_runs WHERE mate_id = ? ORDER BY at DESC LIMIT ?`, mateID, limit)
	if err != nil {
		return nil, fmt.Errorf("mate: list pulses: %w", err)
	}
	defer rows.Close()
	var out []PulseRun
	for rows.Next() {
		var p PulseRun
		var at, ended int64
		var wrote, nudged string
		if err := rows.Scan(&p.ID, &p.MateID, &at, &ended, &p.Why, &p.Decision, &p.Summary, &p.Brief, &wrote, &p.Delivery, &p.RunID, &nudged, &p.Topic, &p.Mode); err != nil {
			return nil, err
		}
		p.At, p.EndedAt = fromMs(at), fromMs(ended)
		if wrote != "" {
			_ = json.Unmarshal([]byte(wrote), &p.Wrote)
		}
		if nudged != "" {
			_ = json.Unmarshal([]byte(nudged), &p.Nudged)
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// PulseCount counts a bot's rounds since t, and returns when the last one began.
func (s *Store) PulseCount(mateID string, since time.Time) (n int, last time.Time, err error) {
	var lastMs sql.NullInt64
	err = s.db.QueryRow(`SELECT (SELECT COUNT(*) FROM pulse_runs WHERE mate_id = ?1 AND at >= ?2),
		(SELECT MAX(at) FROM pulse_runs WHERE mate_id = ?1)`, mateID, since.UnixMilli()).Scan(&n, &lastMs)
	if err != nil {
		return 0, time.Time{}, fmt.Errorf("mate: count pulses: %w", err)
	}
	return n, fromMs(lastMs.Int64), nil
}

// PulseSettled is when the bot's latest round, and the chat turn its brief
// started, were over: what changed since then is news to it, not its own doing.
func (s *Store) PulseSettled(mateID string) (time.Time, error) {
	var at, ended, delivered int64
	err := s.db.QueryRow(`SELECT at, ended_at, delivered_at FROM pulse_runs WHERE mate_id = ? ORDER BY at DESC LIMIT 1`, mateID).
		Scan(&at, &ended, &delivered)
	if errors.Is(err, sql.ErrNoRows) {
		return time.Time{}, nil
	}
	if err != nil {
		return time.Time{}, fmt.Errorf("mate: pulse settled: %w", err)
	}
	return fromMs(max(at, ended, delivered)), nil
}

// LastUserMessageAt is when the user last wrote to the bot, from any app.
func (s *Store) LastUserMessageAt(mateID string) (time.Time, error) {
	var ms sql.NullInt64
	if err := s.db.QueryRow(`SELECT MAX(created_at) FROM chat_messages WHERE mate_id = ? AND role = 'user'`, mateID).Scan(&ms); err != nil {
		return time.Time{}, fmt.Errorf("mate: last user message: %w", err)
	}
	return fromMs(ms.Int64), nil
}

// LastAppMessage is the user's latest message to the bot from a connected
// app, like Telegram: a sign they have their phone in hand.
func (s *Store) LastAppMessage(mateID string) (app string, at time.Time, err error) {
	var ms int64
	err = s.db.QueryRow(`SELECT app, created_at FROM chat_messages WHERE mate_id = ? AND role = 'user' AND app != ''
		ORDER BY created_at DESC LIMIT 1`, mateID).Scan(&app, &ms)
	if errors.Is(err, sql.ErrNoRows) {
		return "", time.Time{}, nil
	}
	if err != nil {
		return "", time.Time{}, fmt.Errorf("mate: last app message: %w", err)
	}
	return app, fromMs(ms), nil
}

// SentWake is a reply a bot sent on its own.
type SentWake struct {
	At           time.Time
	Event        string
	TriggerName  string
	Text         string
	NextUserAt   time.Time // first user message in the same chat before any later wake
	NextUserText string
	Replied      bool // the user wrote in that chat within quickReplyWindow after it
	ReplyPending bool // still inside quickReplyWindow with no later user message yet
}

const quickReplyWindow = 30 * time.Minute

// SentWakes lists the bot's own replies since t, oldest first. Each reply is
// paired only with the first user message that followed it before any later
// autonomous reply in the same chat, so a burst of ignored wakes isn't credited
// with one later unrelated message.
func (s *Store) SentWakes(mateID string, since, now time.Time) ([]SentWake, error) {
	rows, err := s.db.Query(`SELECT a.conversation_id, a.updated_at, a.trigger_event, COALESCE(t.name, ''), a.content
		FROM chat_messages a LEFT JOIN mate_triggers t ON t.id = a.trigger_id
		WHERE a.mate_id = ? AND a.role = 'assistant' AND a.trigger_event != '' AND a.status = 'succeeded' AND a.updated_at >= ?
		ORDER BY a.updated_at`, mateID, since.UnixMilli())
	if err != nil {
		return nil, fmt.Errorf("mate: sent wakes: %w", err)
	}
	defer rows.Close()
	type row struct {
		convID string
		atMs   int64
		w      SentWake
	}
	var list []row
	for rows.Next() {
		var r row
		if err := rows.Scan(&r.convID, &r.atMs, &r.w.Event, &r.w.TriggerName, &r.w.Text); err != nil {
			return nil, err
		}
		r.w.At = fromMs(r.atMs)
		list = append(list, r)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	out := make([]SentWake, len(list))
	for i, r := range list {
		var nextWakeMs int64
		for j := i + 1; j < len(list); j++ {
			if list[j].convID == r.convID {
				nextWakeMs = list[j].atMs
				break
			}
		}
		var uAtMs int64
		var uText string
		var qErr error
		if nextWakeMs > 0 {
			qErr = s.db.QueryRow(`SELECT created_at, content FROM chat_messages
				WHERE conversation_id = ? AND role = 'user' AND created_at > ? AND created_at < ?
				ORDER BY created_at ASC LIMIT 1`, r.convID, r.atMs, nextWakeMs).Scan(&uAtMs, &uText)
		} else {
			qErr = s.db.QueryRow(`SELECT created_at, content FROM chat_messages
				WHERE conversation_id = ? AND role = 'user' AND created_at > ?
				ORDER BY created_at ASC LIMIT 1`, r.convID, r.atMs).Scan(&uAtMs, &uText)
		}
		if qErr == nil {
			r.w.NextUserAt = fromMs(uAtMs)
			r.w.NextUserText = uText
			r.w.Replied = r.w.NextUserAt.Sub(r.w.At) <= quickReplyWindow
		} else if !errors.Is(qErr, sql.ErrNoRows) {
			return nil, fmt.Errorf("mate: sent wakes reply: %w", qErr)
		}
		r.w.ReplyPending = !r.w.Replied && r.w.NextUserAt.IsZero() && now.Sub(r.w.At) < quickReplyWindow
		out[i] = r.w
	}
	return out, nil
}

// PulseSentCount counts non-agenda autonomous messages sent (or in flight) since
// t, and returns when the latest one landed (or ended if still in flight).
func (s *Store) PulseSentCount(mateID string, since time.Time) (n int, last time.Time, err error) {
	var lastMs sql.NullInt64
	err = s.db.QueryRow(`SELECT
		(SELECT COUNT(*) FROM pulse_runs WHERE mate_id = ?1 AND at >= ?2
			AND decision = 'speak' AND delivery IN ('', 'sent') AND why NOT LIKE 'Agenda items came due:%'),
		(SELECT MAX(CASE WHEN delivered_at > 0 THEN delivered_at WHEN ended_at > 0 THEN ended_at ELSE at END)
			FROM pulse_runs WHERE mate_id = ?1
			AND decision = 'speak' AND delivery IN ('', 'sent') AND why NOT LIKE 'Agenda items came due:%')`,
		mateID, since.UnixMilli()).Scan(&n, &lastMs)
	if err != nil {
		return 0, time.Time{}, fmt.Errorf("mate: count sent pulses: %w", err)
	}
	return n, fromMs(lastMs.Int64), nil
}

// PulseTopic is a subject a recent round proposed, whether sent or dropped by chat.
type PulseTopic struct {
	At       time.Time
	Topic    string
	Mode     string
	Delivery string
}

// RecentTopics lists recent speak rounds that carried a topic tag, newest first.
func (s *Store) RecentTopics(mateID string, since time.Time, limit int) ([]PulseTopic, error) {
	rows, err := s.db.Query(`SELECT at, topic, mode, delivery FROM pulse_runs
		WHERE mate_id = ? AND at >= ? AND decision = 'speak' AND topic != ''
		ORDER BY at DESC LIMIT ?`, mateID, since.UnixMilli(), limit)
	if err != nil {
		return nil, fmt.Errorf("mate: recent topics: %w", err)
	}
	defer rows.Close()
	var out []PulseTopic
	for rows.Next() {
		var pt PulseTopic
		var atMs int64
		if err := rows.Scan(&atMs, &pt.Topic, &pt.Mode, &pt.Delivery); err != nil {
			return nil, err
		}
		pt.At = fromMs(atMs)
		out = append(out, pt)
	}
	return out, rows.Err()
}

// FocusNote is a note the user actively touched recently.
type FocusNote struct {
	Path   string
	Writes int
	Reads  int
	LastAt time.Time
}

// RecentFocusNotes returns the notes the user interacted with most since t.
func (s *Store) RecentFocusNotes(since time.Time, limit int) ([]FocusNote, error) {
	rows, err := s.db.Query(`SELECT path,
		SUM(CASE WHEN action = 'write' THEN 1 ELSE 0 END) AS writes,
		SUM(CASE WHEN action = 'read' THEN 1 ELSE 0 END) AS reads,
		MAX(at) AS last_at
		FROM note_activity
		WHERE actor = 'user' AND at >= ? AND `+ownFolders+`
		GROUP BY path
		ORDER BY (writes * 3 + reads) DESC, last_at DESC
		LIMIT ?`, since.UnixMilli(), limit)
	if err != nil {
		return nil, fmt.Errorf("mate: recent focus notes: %w", err)
	}
	defer rows.Close()
	var out []FocusNote
	for rows.Next() {
		var fn FocusNote
		var lastMs int64
		if err := rows.Scan(&fn.Path, &fn.Writes, &fn.Reads, &lastMs); err != nil {
			return nil, err
		}
		fn.LastAt = fromMs(lastMs)
		out = append(out, fn)
	}
	return out, rows.Err()
}

// FellowLatest is another enabled bot's latest finished reply.
type FellowLatest struct {
	MateID   string
	Name     string
	At       time.Time
	Text     string
	Unread   bool
	OnItsOwn bool
}

// FellowBotLatest returns the latest finished assistant message for each enabled
// bot other than selfID.
func (s *Store) FellowBotLatest(selfID string) ([]FellowLatest, error) {
	rows, err := s.db.Query(`SELECT m.id, m.name, m.seen_at, c.updated_at, c.content, c.trigger_event, c.app
		FROM mates m
		JOIN chat_messages c ON c.id = (
			SELECT cm.id FROM chat_messages cm
			WHERE cm.mate_id = m.id AND cm.role = 'assistant' AND cm.status = 'succeeded' AND cm.content != ''
			ORDER BY cm.updated_at DESC LIMIT 1
		)
		WHERE m.id != ? AND m.enabled = 1
		ORDER BY c.updated_at DESC`, selfID)
	if err != nil {
		return nil, fmt.Errorf("mate: fellow bot latest: %w", err)
	}
	defer rows.Close()
	var out []FellowLatest
	for rows.Next() {
		var fl FellowLatest
		var seenMs, atMs int64
		var trig, app string
		if err := rows.Scan(&fl.MateID, &fl.Name, &seenMs, &atMs, &fl.Text, &trig, &app); err != nil {
			return nil, err
		}
		fl.At = fromMs(atMs)
		fl.OnItsOwn = trig != ""
		fl.Unread = app == "" && atMs > seenMs
		out = append(out, fl)
	}
	return out, rows.Err()
}

func unixMs(t time.Time) int64 {
	if t.IsZero() {
		return 0
	}
	return t.UnixMilli()
}

func fromMs(ms int64) time.Time {
	if ms == 0 {
		return time.Time{}
	}
	return time.UnixMilli(ms)
}
