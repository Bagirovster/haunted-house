# Kiro notes

Things worth remembering from building Haunted House with Kiro. The property tests found no
bugs in the shipped code in tasks 1 to 4. Every failure was in the tests themselves.

## Test-side problems

1. **Invalid dates from `fc.date()`** (`tests/status.test.js`).
   - Failing case: `RangeError: Invalid time value` from `toISOString()` while generating data.
   - Fix: build timestamps from `fc.integer` milliseconds instead.
2. **Null-prototype records** (`tests/status.test.js`, properties P2 and P5).
   - Failing case: service `{__proto__:null, id:'a', name:' ', status:'up', incidents:[]}`.
     `structuredClone` gives it a normal prototype, so strict `deepEqual` reported a difference.
   - Fix: `fc.record(..., { noNullPrototype: true })`.
3. **Syntax error in the seed arbitrary** (`tests/simulator.test.js`).
   - Failing case: `min: -2 ** 31` is a `SyntaxError` in JavaScript. The whole file failed to load.
   - Fix: `min: -(2 ** 31)`.
4. **P13 matched values as well as keys** (`tests/validate.test.js`).
   - Failing case: a generated service id `x-0` contains the text `"x-`, which the test took for
     a leaked extra key.
   - Fix: walk the output and check object keys only.

## Spec change

- The validator's `data` now includes `schemaVersion: 1` (and `updatedAt` when present), so
  the output validates again as a document. This makes the idempotence half of P11 literally
  true. `design.md` was updated to match.

## UI checks (task 11)

These were found by scripted browser checks at 412px and desktop, not by property tests.

1. **Chimney smoke widened the page.**
   - Failing case: at 412px, `scrollWidth - clientWidth` was 455px. The smoke puffs used
     `transform: scale()` with the default SVG transform origin (the top left of the drawing),
     so they flew far to the right.
   - Fix: `transform-box: fill-box; transform-origin: 50% 50%` on the puffs and bubbles, and
     `overflow: hidden` on the art. Sampled over a full animation cycle: 0px overflow.
2. **Tab could leave the diary dialog.** Chrome's `showModal()` lets Tab move focus to the
   browser UI. Fix: wrap Tab and Shift+Tab inside the dialog (R2.5).
3. **Inline links were 22px tall.** Fix: moved them into a row of links that are at least 44px tall (R9.5).
4. **Toggle buttons.** The pause and sound buttons changed their label and also used
   `aria-pressed`. Fix: pause changes its label only; sound keeps the name "Sound" and uses
   `aria-pressed`.
