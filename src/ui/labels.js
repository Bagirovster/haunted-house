/** @typedef {import('../core/status.js').Status} Status */

/** Flavor first, plain status second. Status is never carried by color alone. */
export const STATUS_LABELS = Object.freeze({
  up: 'Candle: service is up',
  degraded: 'Flicker: service is degraded',
  down: 'Ghost: service is down',
});

const FORMAT = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'UTC',
});

/** @param {string} iso */
export function formatTime(iso) {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? `${FORMAT.format(ms)} UTC` : iso;
}

/**
 * @param {{status: Status}[]} services
 * @returns {{up: number, degraded: number, down: number, total: number,
 *   mood: 'peace'|'uneasy'|'haunted'}}
 */
export function countStatuses(services) {
  const counts = { up: 0, degraded: 0, down: 0 };
  for (const service of services) {
    counts[service.status] += 1;
  }
  const mood = counts.down > 0 ? 'haunted' : counts.degraded > 0 ? 'uneasy' : 'peace';
  return { ...counts, total: services.length, mood };
}
