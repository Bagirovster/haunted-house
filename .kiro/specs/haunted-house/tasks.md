# Tasks: Haunted House

Each task is small and ends with something that can be checked. Order matters.

- [x] 1. Project skeleton
  - Create `package.json` (`"type":"module"`, `fast-check` dev dependency, `"test":"node --test"`), `index.html` shell with CSP meta tag, empty `src/` and `styles/` files per `structure.md`, and keep the existing `.gitignore` (only `node_modules/`).
  - Check: `npm test` runs (zero tests is fine). `.kiro` is not ignored.
  - _Requirements: R11.1, R8.2_

- [x] 2. Status state machine
  - [x] 2.1 Implement `src/core/status.js` (`STATUSES`, `isStatus`, `applyEvent`, `improve`, `ritual`).
    - _Requirements: R3, R4.1, R4.2_
  - [x] 2.2 Property tests P1 to P8 in `tests/status.test.js`.
    - _Requirements: R3, R4_

- [x] 3. Schema and validator
  - [x] 3.1 Write `docs/status-json.md`, `docs/status.schema.json` and `examples/status.example.json` (invented services only).
    - _Requirements: R7_
  - [x] 3.2 Implement `src/core/validate.js`.
    - _Requirements: R6.4, R6.5, R7, R8_
  - [x] 3.3 Property tests P9 to P14 in `tests/validate.test.js`, including a schema-following arbitrary and a mutation table.
    - _Requirements: R7, R8_

- [x] 4. Simulator
  - [x] 4.1 Implement `src/core/simulator.js` (PRNG, `demoHouse`, `nextEvent`, `step`, `ritualSuccess`).
    - _Requirements: R5_
  - [x] 4.2 Tests P15 and P16 in `tests/simulator.test.js`, plus a demo data check.
    - _Requirements: R5.2, R5.5_

- [x] 5. Checkpoint: run `npm test`, all green. Ask the user to review before UI work.

- [x] 6. Art and house rendering
  - [x] 6.1 `src/ui/art.js`: SVG for candle (steady and flicker classes), ghost, room.
    - _Requirements: R1.2 to R1.4_
  - [x] 6.2 `src/ui/house.js` and `styles/main.css`: room grid, text labels, summary line, 412px and desktop layout.
    - _Requirements: R1.1, R1.5, R1.6, R9.2, R9.4, R9.5_
  - [x] 6.3 `styles/motion.css`: flicker and drift inside `prefers-reduced-motion: no-preference`.
    - _Requirements: R9.3_

- [x] 7. Diary dialog and ritual
  - `src/ui/diary.js` with native `<dialog>`, newest first, "all quiet" state, ritual button wired to `ritual`, focus return.
  - _Requirements: R2, R4_

- [x] 8. Demo mode wiring
  - `src/main.js`: start with `demoHouse`, timer with pause and resume, re-render on step.
  - Intro line, Storm button (`storm` in `src/core/simulator.js`, with a property test) and the "all residents are at peace" state.
  - _Requirements: R5.1, R5.3, R5.4, R12_

- [x] 9. Loading your own data
  - [x] 9.1 `src/io/load.js`: file and URL loaders with size limit and `https:` only.
    - _Requirements: R6.1 to R6.3, R6.6_
  - [x] 9.2 UI: file input, URL field, error list in a polite live region, "back to demo" button, switch to own mode.
    - _Requirements: R6.5, R6.7, R6.8, R6.9, R8.1_

- [ ] 10. Sound
  - `src/ui/sound.js` with off-by-default toggle, down tone, ritual chime.
  - _Requirements: R10_

- [ ] 11. Accessibility and polish pass
  - Manual checks: keyboard-only run through, focus visibility, 412px and desktop, reduced motion on and off, contrast.
  - _Requirements: R9_

- [ ] 12. Release
  - README (live link, screenshots, schema link, how Kiro was used), enable GitHub Pages, final scan for real IPs, tokens and personal data.
  - _Requirements: R11.2, R5.5_
