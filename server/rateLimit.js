const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_MAX_CLIENTS = 5000;

export function createRateLimiter({
  limit = 5,
  windowMs = DEFAULT_WINDOW_MS,
  maxClients = DEFAULT_MAX_CLIENTS,
  now = Date.now,
} = {}) {
  const clients = new Map();

  return function checkLimit(clientId) {
    const currentTime = now();
    let client = clients.get(clientId);

    if (client && client.resetAt <= currentTime) {
      clients.delete(clientId);
      client = undefined;
    }

    if (client) {
      if (client.count >= limit) {
        return Math.max(1, Math.ceil((client.resetAt - currentTime) / 1000));
      }

      client.count += 1;
      return null;
    }

    if (clients.size >= maxClients) {
      for (const [id, entry] of clients) {
        if (entry.resetAt <= currentTime) clients.delete(id);
      }
      if (clients.size >= maxClients) {
        return Math.max(1, Math.ceil(windowMs / 1000));
      }
    }

    clients.set(clientId, {
      count: 1,
      resetAt: currentTime + windowMs,
    });
    return null;
  };
}
