import { applyEvent } from './status.js';

/**
 * @typedef {import('./status.js').Status} Status
 * @typedef {import('./status.js').Service} Service
 * @typedef {import('./status.js').StatusEvent} StatusEvent
 * @typedef {{mode: 'demo' | 'own', title: string, services: Service[]}} House
 */

/** Story starts here. Later steps get their time from the caller. */
export const DEMO_START = '2026-10-31T18:00:00.000Z';
export const RITUAL_SUCCESS_RATE = 0.6;

/**
 * mulberry32: small, fast, and good enough for a story.
 * @param {number} seed
 * @returns {() => number} values in [0, 1)
 */
export function makePrng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Invented residents only. */
const RESIDENTS = [
  { id: 'moss-cellar-wiki', name: 'Moss Cellar Wiki', description: 'Notes on everything damp.' },
  { id: 'attic-photo-vault', name: 'Attic Photo Vault', description: 'Faded pictures, kept dry.' },
  { id: 'boiler-room-backups', name: 'Boiler Room Backups', description: 'Nightly copies, lovingly burnt.' },
  { id: 'cobweb-cache', name: 'Cobweb Cache', description: 'Keeps the hallway fast.' },
  { id: 'candle-queue', name: 'Candle Queue', description: 'Hands out wicks in order.' },
  { id: 'crypt-gateway', name: 'Crypt Gateway', description: 'The front door, mostly.' },
];

/** Chance that a ticking service is `degraded` or `down` at the very start. */
const START_ODDS = { degraded: 0.2, down: 0.1 };

const NOTES = {
  up: [
    ['Back on my feet', 'The service answers again.'],
    ['The candle is steady', 'Checks are passing.'],
    ['Peace returns to the hall', 'No errors in the last few checks.'],
  ],
  degraded: [
    ['Something creaks upstairs', 'Responses are slow.'],
    ['The candle gutters', 'Some requests are failing.'],
    ['A cold draft in the corridor', 'Latency is above normal.'],
  ],
  down: [
    ['A ghost has moved in', 'The service is not answering.'],
    ['The lights went out', 'Checks are failing.'],
    ['I hear nothing at all', 'Connections are refused.'],
  ],
};

/**
 * Chance of moving from a status to another one in a single tick, for the chosen service.
 * Each row is checked in order. Probabilities for one row sum to less than 1.
 */
const TRANSITIONS = {
  up: [['degraded', 0.12], ['down', 0.03]],
  degraded: [['up', 0.3], ['down', 0.15]],
  down: [['degraded', 0.2], ['up', 0.05]],
};

/**
 * @param {number} seed
 * @returns {House}
 */
export function demoHouse(seed) {
  const rng = makePrng(seed);
  const services = RESIDENTS.map((resident) => {
    const roll = rng();
    /** @type {Status} */
    let status = 'up';
    if (roll < START_ODDS.down) {
      status = 'down';
    } else if (roll < START_ODDS.down + START_ODDS.degraded) {
      status = 'degraded';
    }
    /** @type {Service} */
    const base = { ...resident, status: 'up', incidents: [] };
    if (status === 'up') {
      return base;
    }
    const [title, detail] = NOTES[status][Math.floor(rng() * NOTES[status].length)];
    return applyEvent(base, { status, at: DEMO_START, title, detail });
  });
  return { mode: 'demo', title: 'The Hollow Lantern House', services };
}

/**
 * Picks at most one status event for one random service.
 * @param {House} house
 * @param {() => number} rng
 * @param {string} now ISO timestamp supplied by the caller
 * @returns {{serviceId: string, event: StatusEvent} | null}
 */
export function nextEvent(house, rng, now) {
  if (house.services.length === 0) {
    return null;
  }
  const service = house.services[Math.floor(rng() * house.services.length)];
  let roll = rng();
  for (const [status, chance] of TRANSITIONS[service.status]) {
    if (roll < chance) {
      const notes = NOTES[status];
      const [title, detail] = notes[Math.floor(rng() * notes.length)];
      return { serviceId: service.id, event: { status, at: now, title, detail } };
    }
    roll -= chance;
  }
  return null;
}

/**
 * @param {House} house
 * @param {() => number} rng
 * @param {string} now
 * @returns {House}
 */
export function step(house, rng, now) {
  const next = nextEvent(house, rng, now);
  if (next === null) {
    return house;
  }
  return {
    ...house,
    services: house.services.map((s) =>
      s.id === next.serviceId ? applyEvent(s, next.event) : s,
    ),
  };
}

const STORM_NOTES = {
  degraded: ['Lightning rattles the shutters', 'A storm hit the house. The service is struggling.'],
  down: ['Lightning struck the roof', 'A storm hit the house. The service went dark.'],
};

/**
 * Demo only: a storm breaks several services at once (R12.2).
 * Picks 3 or 4 services that are not already down and makes each one worse.
 * @param {House} house
 * @param {() => number} rng
 * @param {string} now
 * @returns {House}
 */
export function storm(house, rng, now) {
  const candidates = house.services.filter((s) => s.status !== 'down').map((s) => s.id);
  // Partial Fisher-Yates shuffle so the chosen rooms depend only on the rng.
  const count = Math.min(candidates.length, 3 + Math.floor(rng() * 2));
  for (let i = 0; i < count; i += 1) {
    const j = i + Math.floor(rng() * (candidates.length - i));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const struck = new Set(candidates.slice(0, count));
  if (struck.size === 0) {
    return house;
  }
  return {
    ...house,
    services: house.services.map((s) => {
      if (!struck.has(s.id)) {
        return s;
      }
      /** @type {Status} */
      const status = s.status === 'degraded' || rng() < 0.6 ? 'down' : 'degraded';
      const [title, detail] = STORM_NOTES[status];
      return applyEvent(s, { status, at: now, title, detail });
    }),
  };
}

/**
 * @param {() => number} rng
 * @returns {boolean}
 */
export function ritualSuccess(rng) {
  return rng() < RITUAL_SUCCESS_RATE;
}
