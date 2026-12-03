import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { validate, LIMITS } from '../src/core/validate.js';

const RUNS = { numRuns: 300 };
const rec = (model, requiredKeys) => fc.record(model, { requiredKeys, noNullPrototype: true });

const arbStatus = fc.constantFrom('up', 'degraded', 'down');
const arbTime = fc
  .tuple(
    fc.integer({ min: Date.parse('2000-01-01T00:00:00Z'), max: Date.parse('2099-12-31T00:00:00Z') }),
    fc.boolean(),
  )
  .map(([ms, millis]) => {
    const iso = new Date(ms).toISOString();
    return millis ? iso : iso.replace(/\.\d{3}Z$/, 'Z');
  });
const arbText = (min, max) => fc.string({ minLength: min, maxLength: max });

const arbIncident = rec(
  {
    at: arbTime,
    status: arbStatus,
    title: arbText(1, LIMITS.incidentTitle),
    detail: arbText(0, LIMITS.detail),
  },
  ['at', 'status', 'title'],
);
const arbService = (id) =>
  rec(
    {
      id: fc.constant(id),
      name: arbText(1, LIMITS.name),
      status: arbStatus,
      description: arbText(0, LIMITS.description),
      incidents: fc.array(arbIncident, { maxLength: 6 }),
    },
    ['id', 'name', 'status'],
  );
const arbIds = fc.uniqueArray(fc.stringMatching(/^[a-z0-9-]{1,32}$/), {
  minLength: 1,
  maxLength: LIMITS.services,
});
/** A document that follows docs/status-json.md. */
const arbDoc = arbIds.chain((ids) =>
  rec(
    {
      schemaVersion: fc.constant(1),
      title: arbText(0, LIMITS.title),
      updatedAt: arbTime,
      services: fc.tuple(...ids.map(arbService)),
    },
    ['schemaVersion', 'services'],
  ),
);

const allKeys = (value) =>
  value !== null && typeof value === 'object'
    ? Object.entries(value).flatMap(([k, v]) => [k, ...allKeys(v)])
    : [];
const paths = (result) => result.errors.map((e) => e.path);

test('P9 total: never throws and returns exactly one outcome', () => {
  const arbAny = fc.oneof(
    fc.anything(),
    fc.jsonValue(),
    fc.anything({
      withBigInt: true,
      withBoxedValues: true,
      withDate: true,
      withMap: true,
      withNullPrototype: true,
      withObjectString: true,
      withSet: true,
      withSparseArray: true,
      withTypedArray: true,
    }),
    fc.constantFrom(undefined, null, NaN, 1, 'x', true),
  );
  fc.assert(
    fc.property(arbAny, (input) => {
      const result = validate(input);
      assert.equal(typeof result.ok, 'boolean');
      if (result.ok) {
        assert.equal('errors' in result, false);
      } else {
        assert.ok(Array.isArray(result.errors) && result.errors.length > 0);
        assert.ok(result.errors.length <= 20);
        for (const e of result.errors) {
          assert.equal(typeof e.path, 'string');
          assert.equal(typeof e.message, 'string');
        }
      }
    }),
    { numRuns: 1000 },
  );
});

test('P10 documents that follow the schema are accepted', () => {
  fc.assert(
    fc.property(arbDoc, (doc) => {
      const result = validate(doc);
      assert.equal(result.ok, true, JSON.stringify(result.errors));
    }),
    RUNS,
  );
});

test('P11 round trip and idempotence', () => {
  fc.assert(
    fc.property(arbDoc, (doc) => {
      const first = validate(doc);
      const viaJson = validate(JSON.parse(JSON.stringify(doc)));
      assert.ok(first.ok && viaJson.ok);
      assert.deepEqual(viaJson.data, first.data);
      const again = validate(first.data);
      assert.ok(again.ok);
      assert.deepEqual(again.data, first.data);
    }),
    RUNS,
  );
});

/** Each mutation edits a copy of the doc and returns the path that must be reported. */
const MUTATIONS = {
  'bad status': (doc) => {
    doc.services[0].status = 'haunted';
    return '$.services[0].status';
  },
  'duplicate id': (doc) => {
    doc.services.push({ ...doc.services[0], incidents: [] });
    return `$.services[${doc.services.length - 1}].id`;
  },
  'empty name': (doc) => {
    doc.services[0].name = '';
    return '$.services[0].name';
  },
  'name over limit': (doc) => {
    doc.services[0].name = 'x'.repeat(LIMITS.name + 1);
    return '$.services[0].name';
  },
  '25 services': (doc) => {
    doc.services = Array.from({ length: 25 }, (_, i) => ({
      id: `svc-${i}`,
      name: 'Ghost',
      status: 'up',
    }));
    return '$.services';
  },
  'bad timestamp': (doc, pick) => {
    doc.services[0].incidents = [
      { at: pick, status: 'down', title: 'Boo' },
    ];
    return '$.services[0].incidents[0].at';
  },
  'wrong schemaVersion': (doc, pick) => {
    doc.schemaVersion = pick;
    return '$.schemaVersion';
  },
  'services not an array': (doc, pick) => {
    doc.services = pick;
    return '$.services';
  },
};
const BAD_TIMES = [
  '2024-13-01T00:00:00Z',
  '2024-02-30T10:00:00Z',
  '2023-02-29T10:00:00Z',
  '2024-01-01',
  '2024-01-01T24:00:00Z',
  '2024-01-01T10:60:00Z',
  '2024-01-01T10:00:60Z',
  '2024-01-01T10:00:00+02:00',
  '2024-01-01T10:00:00',
  '2024-01-01T10:00:00.1234Z',
  'yesterday',
  '',
  20240101,
  null,
];
const PICKS = {
  'bad timestamp': fc.constantFrom(...BAD_TIMES),
  'wrong schemaVersion': fc.constantFrom(0, 2, '1', true, null, [1]),
  'services not an array': fc.constantFrom({}, 'ghosts', 7, null, true),
};

test('P12 a single mutation is rejected at the mutated path', () => {
  for (const [name, mutate] of Object.entries(MUTATIONS)) {
    fc.assert(
      fc.property(arbDoc, PICKS[name] ?? fc.constant(undefined), (doc, pick) => {
        const copy = structuredClone(doc);
        const expected = mutate(copy, pick);
        const result = validate(copy);
        assert.equal(result.ok, false, name);
        assert.ok(paths(result).includes(expected), `${name}: ${paths(result)} lacks ${expected}`);
      }),
      { numRuns: 100 },
    );
  }
});

test('P13 unknown keys are ignored and dropped', () => {
  const arbExtra = fc.dictionary(fc.string({ maxLength: 8 }).map((k) => `x-${k}`), fc.jsonValue(), {
    maxKeys: 3,
  });
  fc.assert(
    fc.property(arbDoc, arbExtra, (doc, extra) => {
      const decorate = (obj) => ({ ...obj, ...structuredClone(extra) });
      const noisy = decorate(doc);
      noisy.services = doc.services.map((s) => ({
        ...decorate(s),
        incidents: s.incidents?.map(decorate),
      }));
      if (doc.services.some((s) => s.incidents === undefined)) {
        noisy.services.forEach((s, i) => {
          if (doc.services[i].incidents === undefined) {
            delete s.incidents;
          }
        });
      }
      const clean = validate(doc);
      const result = validate(noisy);
      assert.equal(result.ok, true);
      assert.deepEqual(result.data, clean.data);
      assert.deepEqual(allKeys(result.data).filter((k) => k.startsWith('x-')), []);
    }),
    RUNS,
  );
});

test('P14 prototype-pollution keys are harmless', () => {
  const before = Object.getOwnPropertyNames(Object.prototype).sort();
  const payloads = [
    '{"__proto__":{"polluted":true}}',
    '{"constructor":{"prototype":{"polluted":true}},"prototype":{"polluted":true}}',
  ];
  const arbPayload = fc.constantFrom(...payloads);
  fc.assert(
    fc.property(arbDoc, arbPayload, fc.constantFrom('doc', 'service', 'incident'), (doc, payload, where) => {
      const json = JSON.parse(JSON.stringify(doc));
      const poison = JSON.parse(payload);
      const target =
        where === 'doc' ? json : where === 'service' ? json.services[0] : json.services[0].incidents?.[0];
      if (target) {
        // JSON.parse makes `__proto__` an own key, which is how real input would arrive.
        for (const key of Object.keys(poison)) {
          Object.defineProperty(target, key, { value: poison[key], enumerable: true });
        }
      }
      const result = validate(json);
      assert.equal(typeof result.ok, 'boolean');
      assert.equal(({}).polluted, undefined);
      assert.deepEqual(Object.getOwnPropertyNames(Object.prototype).sort(), before);
      if (result.ok) {
        assert.equal(Object.hasOwn(result.data, '__proto__'), false);
        assert.equal(Object.getPrototypeOf(result.data), Object.prototype);
      }
    }),
    RUNS,
  );
  // Also as raw text, the way a loaded file arrives.
  const raw = validate(JSON.parse('{"__proto__":{"polluted":1},"schemaVersion":1,"services":[]}'));
  assert.equal(raw.ok, false);
  assert.equal(({}).polluted, undefined);
});

test('example file is valid', () => {
  const doc = JSON.parse(readFileSync(new URL('../examples/status.example.json', import.meta.url), 'utf8'));
  const result = validate(doc);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.data.mode, 'own');
});

test('limits count code points and stop at 20 errors', () => {
  const base = { schemaVersion: 1, services: [{ id: 'a', name: '👻'.repeat(40), status: 'up' }] };
  assert.equal(validate(base).ok, true);
  base.services[0].name = '👻'.repeat(41);
  assert.equal(validate(base).ok, false);
  const many = {
    schemaVersion: 1,
    services: Array.from({ length: 24 }, () => ({ id: 'BAD', name: '', status: 'x' })),
  };
  assert.equal(validate(many).errors.length, 20);
});
