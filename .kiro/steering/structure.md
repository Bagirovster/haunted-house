---
inclusion: always
---
# Repository structure

```
index.html              entry page, links css and the module entry
src/
  main.js               wires everything together
  core/                 pure logic, no DOM
    status.js           status state machine (transition, ritual, diary entries)
    validate.js         status.json validator (returns {ok, data} or {ok:false, errors})
    simulator.js        seeded demo simulator and PRNG
  io/
    load.js             read a File or fetch a URL, size limit, then validate
  ui/
    house.js            renders rooms and the house SVG
    diary.js            death diary dialog
    sound.js            Web Audio synth, off by default
    art.js              SVG snippets (candle, ghost, rooms)
styles/
  main.css              tokens, layout, components
  motion.css            animations and reduced-motion overrides
docs/
  status-json.md        documented schema with examples
  status.schema.json    JSON Schema describing the same format
examples/
  status.example.json   valid sample using invented services
tests/
  status.test.js        property tests for the state machine
  validate.test.js      property tests for the validator
  simulator.test.js     determinism tests
.kiro/                  steering, specs, hooks (committed, never gitignored)
```

## Conventions
- One responsibility per file. Files in `src/core/` never import from `ui/` or `io/`.
- File names are lowercase kebab or single words. Use named exports, no default exports.
- Every new behavior maps to a requirement ID in `.kiro/specs/haunted-house/requirements.md`.
