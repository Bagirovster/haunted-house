import { isStatus, STATUSES } from './status.js';

/**
 * @typedef {import('./status.js').Service} Service
 * @typedef {{schemaVersion: 1, mode: 'own', title: string, updatedAt?: string,
 *   services: Service[]}} House
 * @typedef {{path: string, message: string}} ValidationError
 * @typedef {{ok: true, data: House} | {ok: false, errors: ValidationError[]}} ValidationResult
 */

export const LIMITS = Object.freeze({
  services: 24,
  incidents: 50,
  title: 60,
  id: 32,
  name: 40,
  description: 200,
  incidentTitle: 80,
  detail: 300,
});

export const DEFAULT_TITLE = 'The Haunted House';
const MAX_ERRORS = 20;
const ID_PATTERN = /^[a-z0-9-]{1,32}$/;
const TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

/** Counts code points so the limit matches JSON Schema `maxLength`. */
const length = (s) => {
  let n = 0;
  for (const _ of s) {
    n += 1;
  }
  return n;
};

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
// Own-property reads only, so keys like `__proto__` or inherited values are never trusted.
const has = (obj, key) => Object.hasOwn(obj, key);

/** @param {unknown} s */
function isTimestamp(s) {
  if (typeof s !== 'string') {
    return false;
  }
  const m = TIME_PATTERN.exec(s);
  if (!m) {
    return false;
  }
  const ms = Date.parse(s);
  if (!Number.isFinite(ms)) {
    return false;
  }
  // Date.parse accepts some overflow forms, so check that the calendar date survives.
  return new Date(ms).toISOString().slice(0, 10) === `${m[1]}-${m[2]}-${m[3]}`;
}

/**
 * Validates an untrusted document. Never throws.
 * @param {unknown} input
 * @returns {ValidationResult}
 */
export function validate(input) {
  /** @type {ValidationError[]} */
  const errors = [];
  const fail = (path, message) => {
    if (errors.length < MAX_ERRORS) {
      errors.push({ path, message });
    }
  };
  const full = () => errors.length >= MAX_ERRORS;

  /**
   * Reads an optional or required string field. Returns the string when valid.
   */
  const text = (obj, key, path, { min = 0, max, required = false, pattern, patternHint }) => {
    if (!has(obj, key) || obj[key] === undefined) {
      if (required) {
        fail(`${path}.${key}`, 'is required');
      }
      return undefined;
    }
    const value = obj[key];
    if (typeof value !== 'string') {
      fail(`${path}.${key}`, 'must be a string');
      return undefined;
    }
    const n = length(value);
    if (n < min || n > max) {
      const rule = min > 0 ? `${min} to ${max}` : `at most ${max}`;
      fail(`${path}.${key}`, `must be ${rule} characters`);
      return undefined;
    }
    if (pattern && !pattern.test(value)) {
      fail(`${path}.${key}`, patternHint);
      return undefined;
    }
    return value;
  };

  const time = (obj, key, path, required) => {
    if (!has(obj, key) || obj[key] === undefined) {
      if (required) {
        fail(`${path}.${key}`, 'is required');
      }
      return undefined;
    }
    if (!isTimestamp(obj[key])) {
      fail(`${path}.${key}`, 'must be a UTC timestamp like 2026-10-31T21:15:00Z');
      return undefined;
    }
    return obj[key];
  };

  const status = (obj, key, path) => {
    if (!has(obj, key) || obj[key] === undefined) {
      fail(`${path}.${key}`, 'is required');
      return undefined;
    }
    if (!isStatus(obj[key])) {
      fail(`${path}.${key}`, `must be one of ${STATUSES.join(', ')}`);
      return undefined;
    }
    return obj[key];
  };

  const incident = (raw, path) => {
    if (!isObject(raw)) {
      fail(path, 'must be an object');
      return undefined;
    }
    const at = time(raw, 'at', path, true);
    const st = status(raw, 'status', path);
    const title = text(raw, 'title', path, {
      min: 1, max: LIMITS.incidentTitle, required: true,
    });
    const detail = text(raw, 'detail', path, { max: LIMITS.detail });
    /** @type {Record<string, string>} */
    const out = { at, status: st, title };
    if (detail !== undefined) {
      out.detail = detail;
    }
    return out;
  };

  const service = (raw, path, seen) => {
    if (!isObject(raw)) {
      fail(path, 'must be an object');
      return undefined;
    }
    const id = text(raw, 'id', path, {
      min: 1,
      max: LIMITS.id,
      required: true,
      pattern: ID_PATTERN,
      patternHint: 'may only contain a-z, 0-9 and -',
    });
    if (id !== undefined) {
      if (seen.has(id)) {
        fail(`${path}.id`, 'must be unique');
      }
      seen.add(id);
    }
    const name = text(raw, 'name', path, { min: 1, max: LIMITS.name, required: true });
    const st = status(raw, 'status', path);
    const description = text(raw, 'description', path, { max: LIMITS.description });
    const incidents = [];
    if (has(raw, 'incidents') && raw.incidents !== undefined) {
      if (!Array.isArray(raw.incidents)) {
        fail(`${path}.incidents`, 'must be an array');
      } else {
        if (raw.incidents.length > LIMITS.incidents) {
          fail(`${path}.incidents`, `must have at most ${LIMITS.incidents} items`);
        }
        for (let i = 0; i < raw.incidents.length && !full(); i += 1) {
          incidents.push(incident(raw.incidents[i], `${path}.incidents[${i}]`));
        }
      }
    }
    /** @type {Record<string, unknown>} */
    const out = { id, name, status: st };
    if (description !== undefined) {
      out.description = description;
    }
    out.incidents = incidents;
    return out;
  };

  if (!isObject(input)) {
    return { ok: false, errors: [{ path: '$', message: 'must be a JSON object' }] };
  }

  if (!has(input, 'schemaVersion')) {
    fail('$.schemaVersion', 'is required');
  } else if (input.schemaVersion !== 1) {
    fail('$.schemaVersion', 'must be 1');
  }
  const title = text(input, 'title', '$', { max: LIMITS.title });
  const updatedAt = time(input, 'updatedAt', '$', false);

  const services = [];
  if (!has(input, 'services') || input.services === undefined) {
    fail('$.services', 'is required');
  } else if (!Array.isArray(input.services)) {
    fail('$.services', 'must be an array');
  } else {
    const list = input.services;
    if (list.length < 1 || list.length > LIMITS.services) {
      fail('$.services', `must have 1 to ${LIMITS.services} items`);
    }
    const seen = new Set();
    for (let i = 0; i < list.length && !full(); i += 1) {
      services.push(service(list[i], `$.services[${i}]`, seen));
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  /** @type {House} */
  const data = {
    schemaVersion: 1,
    mode: 'own',
    title: title ?? DEFAULT_TITLE,
    services,
  };
  if (updatedAt !== undefined) {
    data.updatedAt = updatedAt;
  }
  return { ok: true, data };
}
