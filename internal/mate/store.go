package mate

import (
	"database/sql"
	"fmt"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite"
)

// schemaSQL creates all tables for the mate package (mates, triggers, conversations, messages).
// Uses CREATE TABLE IF NOT EXISTS so it is safe to run on every startup.
const schemaSQL = `
CREATE TABLE IF NOT EXISTS mates (
    id                     TEXT    PRIMARY KEY,
    name                   TEXT    NOT NULL DEFAULT '',
    description            TEXT    NOT NULL DEFAULT '',
    model                  TEXT    NOT NULL DEFAULT '',
    color                  TEXT    NOT NULL DEFAULT '',
    cwd                    TEXT    NOT NULL DEFAULT '',
    main                   INTEGER NOT NULL DEFAULT 0,
    system_prompt          TEXT    NOT NULL DEFAULT '',
    enabled                INTEGER NOT NULL DEFAULT 1,
    proactive              TEXT    NOT NULL DEFAULT '',
    active_conversation_id TEXT    NOT NULL DEFAULT '',
    seen_at                INTEGER NOT NULL DEFAULT 0,
    sort_order             INTEGER NOT NULL DEFAULT 0,
    created_at             INTEGER NOT NULL,
    updated_at             INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mate_triggers (
    id            TEXT    PRIMARY KEY,
    mate_id       TEXT    NOT NULL REFERENCES mates(id) ON DELETE CASCADE,
    name          TEXT    NOT NULL DEFAULT '',
    event_types   TEXT    NOT NULL DEFAULT '',
    path_prefixes TEXT    NOT NULL DEFAULT '',
    prompt        TEXT    NOT NULL DEFAULT '',
    schedule      TEXT    NOT NULL DEFAULT '',
    last_fired_at INTEGER NOT NULL DEFAULT 0,
    enabled       INTEGER NOT NULL DEFAULT 1,
    created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS conversations (
    id          TEXT    PRIMARY KEY,
    mate_id     TEXT    NOT NULL DEFAULT '',
    title       TEXT    NOT NULL DEFAULT '',
    type        TEXT    NOT NULL DEFAULT 'chat',
    session_id  TEXT    NOT NULL DEFAULT '',
    session_cwd TEXT    NOT NULL DEFAULT '',
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id              TEXT    PRIMARY KEY,
    conversation_id TEXT    NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role            TEXT    NOT NULL,
    content         TEXT    NOT NULL DEFAULT '',
    attachments     TEXT    NOT NULL DEFAULT '',
    mate_id         TEXT    NOT NULL DEFAULT '',
    model_id        TEXT    NOT NULL DEFAULT '',
    run_id          TEXT    NOT NULL DEFAULT '',
    status          TEXT    NOT NULL DEFAULT '',
    trigger_event   TEXT    NOT NULL DEFAULT '',
    trigger_id      TEXT    NOT NULL DEFAULT '',
    trace           TEXT    NOT NULL DEFAULT '',
    app             TEXT    NOT NULL DEFAULT '',
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_message_note_access (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    message_id  TEXT    NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
    path        TEXT    NOT NULL,
    action      TEXT    NOT NULL,
    tool_name   TEXT    NOT NULL DEFAULT '',
    created_at  INTEGER NOT NULL
);

-- One touch of a note. A day folds its rows; a write counts over a read.
-- Outlives the chat that caused it.
CREATE TABLE IF NOT EXISTS note_activity (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    path        TEXT    NOT NULL,
    actor       TEXT    NOT NULL,
    action      TEXT    NOT NULL,
    at          INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS mate_triggers_mate_idx  ON mate_triggers(mate_id);
CREATE UNIQUE INDEX IF NOT EXISTS mates_main_idx   ON mates(main) WHERE main = 1;
-- A bot's folder, and the skills enabled there, belong to it alone.
CREATE UNIQUE INDEX IF NOT EXISTS mates_cwd_idx    ON mates(cwd) WHERE cwd NOT IN ('', '/');
CREATE INDEX IF NOT EXISTS conversations_type_idx  ON conversations(type, updated_at);
CREATE INDEX IF NOT EXISTS conversations_mate_idx  ON conversations(mate_id, updated_at);
CREATE INDEX IF NOT EXISTS chat_messages_conv_idx  ON chat_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS chat_messages_wake_idx  ON chat_messages(mate_id, updated_at) WHERE role = 'assistant' AND trigger_event != '';
CREATE INDEX IF NOT EXISTS chat_messages_reply_idx ON chat_messages(mate_id, updated_at) WHERE role = 'assistant';
CREATE INDEX IF NOT EXISTS chat_messages_running_idx ON chat_messages(mate_id) WHERE status = 'running';
CREATE INDEX IF NOT EXISTS chat_messages_mate_idx  ON chat_messages(mate_id, role, created_at);
CREATE INDEX IF NOT EXISTS chat_message_note_access_msg_idx  ON chat_message_note_access(message_id);
CREATE INDEX IF NOT EXISTS chat_message_note_access_path_idx ON chat_message_note_access(path);
CREATE INDEX IF NOT EXISTS note_activity_at_idx    ON note_activity(at);
CREATE INDEX IF NOT EXISTS note_activity_path_idx  ON note_activity(path);

CREATE TABLE IF NOT EXISTS bot_channels (
    id            TEXT    PRIMARY KEY,
    mate_id       TEXT    NOT NULL REFERENCES mates(id) ON DELETE CASCADE,
    kind          TEXT    NOT NULL,
    token         TEXT    NOT NULL,
    owner_user_id TEXT    NOT NULL DEFAULT '',
    external_id   TEXT    NOT NULL DEFAULT '',
    display       TEXT    NOT NULL DEFAULT '',
    base_url      TEXT    NOT NULL DEFAULT '',
    created_at    INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS bot_channels_mate_kind ON bot_channels(mate_id, kind);
CREATE UNIQUE INDEX IF NOT EXISTS bot_channels_identity ON bot_channels(kind, external_id) WHERE external_id != '';
`

// Store is the single data access point for both mate config and chat history.
// All data lives in <vaultRoot>/.hylo/mate.db.
type Store struct {
	db       *sql.DB
	onChange func()
	onChat   func(ids []string)
}

// SetOnChange registers fn to run after any change to bots or their triggers.
// Set it before the store is in use.
func (s *Store) SetOnChange(fn func()) { s.onChange = fn }

// SetOnChat registers fn to run after the transcript changes, with the ids of
// the messages written or deleted, or none when a chat was opened or removed.
// Bot config goes through SetOnChange. Set it before the store is in use. fn
// runs inline and must not call back into the store.
func (s *Store) SetOnChat(fn func(ids []string)) { s.onChat = fn }

// changed passes err through, telling the hook first when the change went in.
func (s *Store) changed(err error) error {
	if err == nil && s.onChange != nil {
		s.onChange()
	}
	return err
}

func (s *Store) chatChanged(ids ...string) {
	if s.onChat != nil {
		s.onChat(ids)
	}
}

// Open opens (or creates) the combined database at <vaultRoot>/.hylo/mate.db.
func Open(vaultRoot string) (*Store, error) {
	dir := filepath.Join(vaultRoot, ".hylo")
	if err := os.MkdirAll(dir, 0755); err != nil {
		return nil, fmt.Errorf("mate: create dir: %w", err)
	}
	db, err := sql.Open("sqlite", filepath.Join(dir, "mate.db"))
	if err != nil {
		return nil, fmt.Errorf("mate: open db: %w", err)
	}
	db.SetMaxOpenConns(1)
	if _, err := db.Exec("PRAGMA journal_mode=WAL"); err != nil {
		db.Close()
		return nil, fmt.Errorf("mate: WAL: %w", err)
	}
	if _, err := db.Exec("PRAGMA foreign_keys=ON"); err != nil {
		db.Close()
		return nil, fmt.Errorf("mate: foreign keys: %w", err)
	}
	if _, err := db.Exec(schemaSQL + pulseSchemaSQL + desktopSchemaSQL); err != nil {
		db.Close()
		return nil, fmt.Errorf("mate: schema: %w", err)
	}
	if err := migrateLegacyAgentSchema(db); err != nil {
		db.Close()
		return nil, fmt.Errorf("mate: migrate schema: %w", err)
	}
	return &Store{db: db}, nil
}

// migrateLegacyAgentSchema upgrades pre-Axle-only mate.db files in place so
// existing vaults work without deleting their database.
func migrateLegacyAgentSchema(db *sql.DB) error {
	hasCol := func(table, col string) (bool, error) {
		var n int
		err := db.QueryRow(`SELECT COUNT(*) FROM pragma_table_info('`+table+`') WHERE name = ?`, col).Scan(&n)
		return n > 0, err
	}

	hasSessionID, err := hasCol("conversations", "session_id")
	if err != nil {
		return err
	}
	if !hasSessionID {
		hasOld, err := hasCol("conversations", "agent_session_id")
		if err != nil {
			return err
		}
		if hasOld {
			if _, err := db.Exec(`ALTER TABLE conversations RENAME COLUMN agent_session_id TO session_id`); err != nil {
				return err
			}
		} else {
			if _, err := db.Exec(`ALTER TABLE conversations ADD COLUMN session_id TEXT NOT NULL DEFAULT ''`); err != nil {
				return err
			}
		}
	}

	hasSessionCwd, err := hasCol("conversations", "session_cwd")
	if err != nil {
		return err
	}
	if !hasSessionCwd {
		hasOld, err := hasCol("conversations", "agent_session_cwd")
		if err != nil {
			return err
		}
		if hasOld {
			if _, err := db.Exec(`ALTER TABLE conversations RENAME COLUMN agent_session_cwd TO session_cwd`); err != nil {
				return err
			}
		} else {
			if _, err := db.Exec(`ALTER TABLE conversations ADD COLUMN session_cwd TEXT NOT NULL DEFAULT ''`); err != nil {
				return err
			}
		}
	}

	hasOldAgentCol, err := hasCol("conversations", "agent_session_agent_id")
	if err != nil {
		return err
	}
	if hasOldAgentCol {
		// External CLI session IDs cannot be resumed by Axle.
		if _, err := db.Exec(`UPDATE conversations SET session_id = '', session_cwd = '' WHERE agent_session_agent_id != '' AND agent_session_agent_id != 'axle'`); err != nil {
			return err
		}
		if _, err := db.Exec(`ALTER TABLE conversations DROP COLUMN agent_session_agent_id`); err != nil {
			return err
		}
	}

	for _, table := range []string{"mates", "chat_messages"} {
		hasAgentID, err := hasCol(table, "agent_id")
		if err != nil {
			return err
		}
		if hasAgentID {
			if _, err := db.Exec(`ALTER TABLE ` + table + ` DROP COLUMN agent_id`); err != nil {
				return err
			}
		}
	}
	return nil
}

// DB exposes the underlying connection for read-only diagnostic use.
func (s *Store) DB() *sql.DB { return s.db }

// Close closes the underlying database connection.
func (s *Store) Close() error { return s.db.Close() }

// ── shared helpers ────────────────────────────────────────────────────────────

func boolToInt(b bool) int {
	if b {
		return 1
	}
	return 0
}
