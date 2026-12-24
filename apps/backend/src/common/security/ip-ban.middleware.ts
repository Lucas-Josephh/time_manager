import type { IncomingMessage, ServerResponse } from 'node:http';

export interface IpBanOptions {
  /** Requests from one IP within `windowMs` that trigger a ban. */
  maxRequests?: number;
  windowMs?: number;
  /** How long a banned IP stays blocked. */
  banMs?: number;
  /** Clock override, used by tests. */
  now?: () => number;
}

const SWEEP_INTERVAL_MS = 60_000;

/**
 * Address of the caller. Behind a proxy (Nginx, Next.js rewrite) the last
 * `X-Forwarded-For` entry is the one added by the closest proxy, so it cannot
 * be forged by the client the way the first one can.
 */
export function getClientIp(request: IncomingMessage): string {
  const forwarded = request.headers['x-forwarded-for'];
  const last = (Array.isArray(forwarded) ? forwarded.join(',') : forwarded)
    ?.split(',')
    .at(-1)
    ?.trim();

  return last || request.socket.remoteAddress || 'unknown';
}

/**
 * The only request limit of the API: an IP that sends `maxRequests` requests
 * within `windowMs` (15 in one second by default) is banned for `banMs`.
 * State lives in memory, so each backend instance counts on its own.
 */
export function createIpBanMiddleware({
  maxRequests = 15,
  windowMs = 1_000,
  banMs = 10 * 60_000,
  now = Date.now,
}: IpBanOptions = {}) {
  const hits = new Map<string, number[]>();
  const bans = new Map<string, number>();
  let lastSweep = now();

  const sweep = (time: number) => {
    lastSweep = time;
    for (const [ip, until] of bans) if (until <= time) bans.delete(ip);
    for (const [ip, times] of hits) {
      if (times.every((hit) => hit <= time - windowMs)) hits.delete(ip);
    }
  };

  const reject = (response: ServerResponse, remainingMs: number) => {
    response.statusCode = 429;
    response.setHeader('Retry-After', Math.ceil(remainingMs / 1000));
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(
      JSON.stringify({ success: false, message: 'ip_banned', data: null }),
    );
  };

  return (
    request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
  ): void => {
    const time = now();
    if (time - lastSweep >= SWEEP_INTERVAL_MS) sweep(time);

    const ip = getClientIp(request);
    const bannedUntil = bans.get(ip);
    if (bannedUntil !== undefined) {
      if (bannedUntil > time) return reject(response, bannedUntil - time);
      bans.delete(ip);
    }

    const recent = (hits.get(ip) ?? []).filter((hit) => hit > time - windowMs);
    recent.push(time);

    if (recent.length >= maxRequests) {
      hits.delete(ip);
      bans.set(ip, time + banMs);
      return reject(response, banMs);
    }

    hits.set(ip, recent);
    next();
  };
}
