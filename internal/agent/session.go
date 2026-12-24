package agent

import "github.com/google/uuid"

// AgentEventSession is the event type emitted when a run reports its session id.
const AgentEventSession = "session"

// NewSessionID returns a new conversation session identifier (UUID).
func NewSessionID() string {
	return uuid.NewString()
}

func sessionAgentEvent(sessionID string) map[string]any {
	return map[string]any{"type": AgentEventSession, "sessionId": sessionID}
}
