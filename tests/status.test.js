import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { STATUSES, isStatus, applyEvent, improve, ritual } from '../src/core/status.js';

const RUNS = { numRuns: 300 };
const rank = (s) => STATUSES.indexOf(s);

const arbStatus = fc.constantFrom(...STATUSES);
// Integer milliseconds avoid the invalid dates that fc.date() can produce by default.
const arbTime = fc
  .integer({ min: Date.parse('2020-01-01T00:00:00Z'), max: Date.parse('2035-01-01T00:00:00Z') })
  .map((ms) => new Date(ms).toISOString());
// Null-prototype records would not survive structuredClone, which breaks strict deepEqual.
const arbIncident = fc.record(
  { at: arbTime, status: arbStatus, title: fc.string({ minLength: 1, maxLength: 80 }) },
  { requiredKeys: ['at', 'status', 'title'], noNullPrototype: true },
);
const arbService = fc.record(
  {
    id: fc.stringMatching(/^[a-z0-9-]{1,32}$/),
    name: fc.string({ minLength: 1, maxLength: 40 }),
    status: arbStatus,
    description: fc.string({ maxLength: 200 }),
    incidents: fc.array(arbIncident, { maxLength: 10 }),
  },
  { requiredKeys: ['id', 'name', 'status', 'incidents'], noNullPrototype: true },
);
const arbEvent = (statusArb) =>
  fc.record(
    {
      status: statusArb,
      at: arbTime,
      title: fc.string({ minLength: 1, maxLength: 80 }),
      detail: fc.string({ maxLength: 300 }),
    },
    { requiredKeys: ['status', 'at', 'title'], noNullPrototype: true },
  );
const arbAnyStatus = fc.oneof(arbStatus, fc.string(), fc.constant(undefined), fc.constant(null));

test('P1 closed set: resulting status is always valid', () => {
  fc.assert(
    fc.property(arbService, arbEvent(arbAnyStatus), (service, event) => {
      assert.ok(isStatus(applyEvent(service, event).status));
    }),
    RUNS,
  );
});

test('P2 no-op identity: same or unknown status leaves the service unchanged', () => {
  fc.assert(
    fc.property(
      arbService,
      arbEvent(fc.oneof(fc.string(), fc.constant(undefined), fc.constant(null))),
      (service, event) => {
        fc.pre(!isStatus(event.status));
        const copy = structuredClone(service);
        assert.deepEqual(applyEvent(service, event), copy);
      },
    ),
    RUNS,
  );
  fc.assert(
    fc.property(arbService, arbEvent(arbStatus), (service, event) => {
      const copy = structuredClone(service);
      assert.deepEqual(applyEvent(service, { ...event, status: service.status }), copy);
    }),
    RUNS,
  );
});

test('P3 log grows by one on change and records status and time', () => {
  fc.assert(
    fc.property(arbService, arbEvent(arbStatus), (service, event) => {
      fc.pre(event.status !== service.status);
      const next = applyEvent(service, event);
      assert.equal(next.incidents.length, service.incidents.length + 1);
      const last = next.incidents.at(-1);
      assert.equal(last.status, event.status);
      assert.equal(last.at, event.at);
    }),
    RUNS,
  );
});

test('P4 append-only: old incidents are a prefix of the new ones', () => {
  fc.assert(
    fc.property(arbService, arbEvent(arbAnyStatus), (service, event) => {
      const next = applyEvent(service, event);
      assert.deepEqual(next.incidents.slice(0, service.incidents.length), service.incidents);
    }),
    RUNS,
  );
});

test('P5 purity: the input is not mutated', () => {
  fc.assert(
    fc.property(arbService, arbEvent(arbAnyStatus), fc.boolean(), (service, event, success) => {
      const copy = structuredClone(service);
      applyEvent(service, event);
      ritual(service, { success, at: event.at });
      assert.deepEqual(service, copy);
    }),
    RUNS,
  );
});

test('P6 replay: final status and log size match the effective events', () => {
  fc.assert(
    fc.property(arbService, fc.array(arbEvent(arbAnyStatus), { maxLength: 30 }), (service, events) => {
      let current = service;
      let status = service.status;
      let changes = 0;
      for (const event of events) {
        if (isStatus(event.status) && event.status !== status) {
          status = event.status;
          changes += 1;
        }
        current = applyEvent(current, event);
      }
      assert.equal(current.status, status);
      assert.equal(current.incidents.length, service.incidents.length + changes);
    }),
    RUNS,
  );
});

test('P7 improve is monotone and reaches up in at most three steps', () => {
  fc.assert(
    fc.property(arbStatus, (s) => {
      assert.ok(rank(improve(s)) <= rank(s));
      assert.equal(improve(improve(improve(s))), 'up');
    }),
    RUNS,
  );
});

test('P8 ritual safety: never worsens, no-op on failure or on up', () => {
  fc.assert(
    fc.property(arbService, arbTime, fc.boolean(), (service, at, success) => {
      const next = ritual(service, { success, at });
      assert.ok(rank(next.status) <= rank(service.status));
      if (!success || service.status === 'up') {
        assert.deepEqual(next, service);
      }
    }),
    RUNS,
  );
});
