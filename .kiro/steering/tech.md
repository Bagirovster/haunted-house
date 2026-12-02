---
inclusion: always
---
# Tech

## Runtime (shipped code)
- Plain HTML, CSS and JavaScript ES modules (`<script type="module">`). No build step, no bundler, no transpiler, no framework, no runtime dependencies.
- No backend. Hosted as static files on GitHub Pages. Use relative URLs only so it works under `/haunted-house/`.
- Art: inline SVG. Sound: Web Audio API oscillators and noise, **off by default**, started only after a user gesture.
- Browser support: current evergreen browsers. Layout must work at 412px wide and on desktop.

## Dev tooling (never shipped to users)
- Node.js 20+ with the built-in `node:test` runner.
- `fast-check` as the only dev dependency, for property-based tests.
- `npm test` runs `node --test tests/`. There is no other build or lint step.

## Architecture rules
- Logic modules in `src/core/` are **pure and DOM-free** (no `document`, `window`, `fetch`, `Date.now`, `Math.random`). They import and test under Node.
- Randomness comes from a seeded PRNG passed in. Time comes from a parameter.
- DOM, audio and network code lives in `src/ui/` and `src/io/` and stays thin.

## Security and privacy
- Treat all loaded JSON as untrusted. Validate first, then render. Render text only with `textContent`. Never use `innerHTML`, `eval` or `new Function` with loaded data.
- Add a strict `Content-Security-Policy` meta tag. `connect-src` allows `https:` only so the user can load a status URL. No third-party scripts, fonts or analytics.
- Reject files over 256 KiB and documents over the schema limits.
- Never log or persist loaded data. Nothing is written to storage except the sound on/off flag, if at all.

## Accessibility
- Fully keyboard operable, visible focus, logical tab order, rooms are real `<button>` elements.
- Status is never conveyed by color or art alone. Every room has a text status label and an accessible name.
- Respect `prefers-reduced-motion`: no flicker or drifting animations, show static equivalents.
- Detail panel is a dialog that traps focus, closes on Escape, and returns focus to the room.
