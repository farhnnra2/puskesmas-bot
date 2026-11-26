const sessions = new Map();
const MAX_HISTORY = 10;
const TTL_MS = 30 * 60 * 1000;

export function getHistory(userId) {
  const session = sessions.get(userId);
  if (!session) return [];

  if (Date.now() - session.lastActive > TTL_MS) {
    sessions.delete(userId);
    return [];
  }

  return session.messages;
}

export function addMessage(userId, role, text) {
  const history = getHistory(userId);
  history.push({ role, content: text });

  if (history.length > MAX_HISTORY) {
    history.splice(0, history.length - MAX_HISTORY);
  }

  sessions.set(userId, {
    lastActive: Date.now(),
    messages: history,
  });
}