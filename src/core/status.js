/**
 * @typedef {'up'|'degraded'|'down'} Status
 * @typedef {{at: string, status: Status, title: string, detail?: string}} Incident
 * @typedef {{id: string, name: string, status: Status, description?: string,
 *   incidents: Incident[]}} Service
 * @typedef {{status: unknown, at: string, title: string, detail?: string}} StatusEvent
 */

/** Ordered from best to worst, so the index is the rank. */
export const STATUSES = Object.freeze(['up', 'degraded', 'down']);

/**
 * @param {unknown} x
 * @returns {x is Status}
 */
export function isStatus(x) {
  return typeof x === 'string' && STATUSES.includes(x);
}

/**
 * Applies a status event. Returns the same object when nothing changes.
 * @param {Service} service
 * @param {StatusEvent} event
 * @returns {Service}
 */
export function applyEvent(service, event) {
  if (!isStatus(event.status) || event.status === service.status) {
    return service;
  }
  /** @type {Incident} */
  const incident = { at: event.at, status: event.status, title: event.title };
  if (event.detail !== undefined) {
    incident.detail = event.detail;
  }
  return {
    ...service,
    status: event.status,
    incidents: [...service.incidents, incident],
  };
}

/**
 * One step toward `up`.
 * @param {Status} status
 * @returns {Status}
 */
export function improve(status) {
  const rank = STATUSES.indexOf(status);
  return STATUSES[Math.max(0, rank - 1)];
}

const RITUAL_TITLES = {
  degraded: 'The ritual calmed the house. The service is shaky but back.',
  up: 'The ritual worked. The candle burns steadily again.',
};

/**
 * @param {Service} service
 * @param {{success: boolean, at: string}} options
 * @returns {Service}
 */
export function ritual(service, { success, at }) {
  if (!success) {
    return service;
  }
  const next = improve(service.status);
  return applyEvent(service, { status: next, at, title: RITUAL_TITLES[next] });
}
