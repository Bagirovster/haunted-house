import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { makePrng, demoHouse, nextEvent, step, storm, ritualSuccess } from '../src/core/simulator.js';
import { isStatus } from '../src/core/status.js';
import { validate } from '../src/core/validate.js';

const RUNS = { numRuns: 200 };
const arbSeed = fc.integer({ min: -(2 ** 31), max: 2 ** 32 });
const tick = (i) => new Date(Date.parse('2026-10-31T19:00:00Z') + i * 4000).toISOString();

function run(seed, steps) {
  const rng = makePrng(seed);
  let house = demoHouse(seed);
  const history = [house];
  for (let i = 0; i < steps; i += 1) {
    house = step(house, rng, tick(i));
    history.push(house);
  }
  return history;
}

test('prng returns values in [0, 1) and repeats for the same seed', () => {
  fc.assert(
    fc.property(arbSeed, (seed) => {
      const a = makePrng(seed);
      const b = makePrng(seed);
      for (let i = 0; i < 50; i += 1) {
        const x = a();
        assert.ok(x >= 0 && x < 1);
        assert.equal(x, b());
      }
    }),
    RUNS,
  );
});

test('P15 determinism: same seed and steps give equal houses', () => {
  fc.assert(
    fc.property(arbSeed, fc.integer({ min: 0, max: 200 }), (seed, steps) => {
      assert.deepEqual(run(seed, steps).at(-1), run(seed, steps).at(-1));
    }),
    RUNS,
  );
});

test('P16 invariants hold under simulation', () => {
  fc.assert(
    fc.property(arbSeed, fc.integer({ min: 0, max: 300 }), (seed, steps) => {
      const history = run(seed, steps);
      const initial = history[0].services.map((s) => s.incidents.length);
      const changes = history[0].services.map(() => 0);
      for (let i = 1; i < history.length; i += 1) {
        history[i].services.forEach((s, j) => {
          assert.ok(isStatus(s.status));
          if (s.status !== history[i - 1].services[j].status) {
            changes[j] += 1;
          }
        });
      }
      history.at(-1).services.forEach((s, j) => {
        assert.equal(s.incidents.length, initial[j] + changes[j]);
        if (s.incidents.length > 0) {
          assert.equal(s.incidents.at(-1).status, s.status);
        }
      });
    }),
    RUNS,
  );
});

test('steps do not mutate the previous house and events always change a status', () => {
  fc.assert(
    fc.property(arbSeed, fc.integer({ min: 0, max: 100 }), (seed, steps) => {
      const rng = makePrng(seed);
      let house = demoHouse(seed);
      for (let i = 0; i < steps; i += 1) {
        const copy = structuredClone(house);
        const next = nextEvent(house, makePrng(seed + i), tick(i));
        if (next) {
          const target = house.services.find((s) => s.id === next.serviceId);
          assert.ok(target);
          assert.notEqual(next.event.status, target.status);
        }
        const after = step(house, rng, tick(i));
        assert.deepEqual(house, copy);
        house = after;
      }
    }),
    { numRuns: 50 },
  );
});

test('ritualSuccess succeeds about 60% of the time', () => {
  const rng = makePrng(7);
  let wins = 0;
  for (let i = 0; i < 10000; i += 1) {
    wins += ritualSuccess(rng) ? 1 : 0;
  }
  assert.ok(wins > 5700 && wins < 6300, `wins: ${wins}`);
});

test('demo data: six invented services, valid schema, no addresses', () => {
  for (const seed of [0, 1, 42, 2026, 123456789]) {
    const house = demoHouse(seed);
    assert.equal(house.mode, 'demo');
    assert.equal(house.services.length, 6);
    assert.equal(new Set(house.services.map((s) => s.id)).size, 6);
    const result = validate({ schemaVersion: 1, title: house.title, services: house.services });
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    const text = JSON.stringify(house);
    assert.doesNotMatch(text, /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/);
    assert.doesNotMatch(text, /https?:|@|\.(com|net|org|io)\b/i);
  }
  const statusSets = new Set(
    Array.from({ length: 40 }, (_, seed) => demoHouse(seed).services.map((s) => s.status).join()),
  );
  assert.ok(statusSets.size > 1, 'seeds should change the starting story');
});

test('storm makes 3 or 4 services worse, never better, and is deterministic', () => {
  const rank = { up: 0, degraded: 1, down: 2 };
  fc.assert(
    fc.property(arbSeed, fc.integer({ min: 0, max: 60 }), (seed, steps) => {
      const before = run(seed, steps).at(-1);
      const copy = structuredClone(before);
      const after = storm(before, makePrng(seed), tick(steps));
      assert.deepEqual(before, copy);
      assert.deepEqual(after, storm(copy, makePrng(seed), tick(steps)));
      const notDown = before.services.filter((s) => s.status !== 'down').length;
      let worse = 0;
      after.services.forEach((s, i) => {
        const old = before.services[i];
        assert.ok(rank[s.status] >= rank[old.status]);
        if (s.status !== old.status) {
          worse += 1;
          assert.equal(s.incidents.length, old.incidents.length + 1);
        } else {
          assert.equal(s, old);
        }
      });
      if (notDown >= 3) {
        assert.ok(worse === 3 || worse === 4, `worse: ${worse}`);
      } else {
        assert.equal(worse, notDown);
      }
    }),
    RUNS,
  );
});
