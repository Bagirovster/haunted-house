# Haunted House

A spooky status board for small self-hosters. Each service is a resident of a house at night:

| Status     | In the house                  |
|------------|-------------------------------|
| `up`       | A candle burns steadily.      |
| `degraded` | The candle flickers.          |
| `down`     | A ghost appears in the room.  |

Click a room to open its **death diary** (the incident log) and try the **ritual button**.

Built for Kiroween 2026, category **Costume Contest**.

**Live:** https://bagirovster.github.io/haunted-house/

![The demo house on desktop: six rooms, five lit candles and one ghost](docs/screenshots/demo-desktop.png)

## Who it is for

People who run a few services at home or on a small server and find ordinary dashboards
boring. It is a status *display*, not a monitor. It never probes, pings or restarts anything.

## What you can do

- **Watch the demo.** The page opens with six invented residents and a seeded simulator.
  The same seed always tells the same story. Every 4 seconds a resident may change. You can
  pause and resume the night.
- **Summon a storm.** In the demo, a storm breaks 3 or 4 services at once, with lightning.
- **Perform the ritual.** In the demo, the ritual brings a resident one step back toward
  peace, with a 60% chance. When every service is up, the summary reads "All residents are
  at peace."
- **Bring your own residents.** Load a `status.json` from a file or an `https://` URL.
  It is validated in your browser and never uploaded or stored. With your own data the
  ritual is cosmetic only: it cannot touch a real service.
- **Sound** is off by default. When you turn it on, it plays synthesized tones: a low note
  when a service goes down, a chime for the ritual and thunder for the storm.

<p>
  <img src="docs/screenshots/demo-412.png" alt="The demo house at 412px wide, two rooms per row"
    width="300">
  <img src="docs/screenshots/diary-412.png" alt="The death diary of a down service at 412px wide"
    width="300">
</p>

![The demo house on desktop after a storm: four ghosts and two flickering candles](docs/screenshots/storm-desktop.png)

## Run it locally

There is no build step. The page uses ES modules, which browsers do not load from `file://`,
so serve the folder with any static server:

```sh
git clone https://github.com/Bagirovster/haunted-house.git
cd haunted-house
python3 -m http.server 8000
# open http://localhost:8000/
```

Tests need Node.js 20 or newer:

```sh
npm install
npm test
```

`npm test` runs `node --test` with property-based tests written with
[fast-check](https://github.com/dubzzz/fast-check). It is the only dev dependency. The
shipped page has no runtime dependencies.

## The status.json format

The full format is documented in [docs/status-json.md](docs/status-json.md). A JSON Schema is
in [docs/status.schema.json](docs/status.schema.json) and a sample is in
[examples/status.example.json](examples/status.example.json).

```json
{
  "schemaVersion": 1,
  "title": "The Lantern Lane house",
  "services": [
    {
      "id": "cobweb-cache",
      "name": "Cobweb Cache",
      "status": "degraded",
      "incidents": [
        {
          "at": "2026-10-31T21:15:00Z",
          "status": "degraded",
          "title": "Something is rattling in the pantry"
        }
      ]
    }
  ]
}
```

In short:

- `schemaVersion` must be `1`, and `services` holds 1 to 24 services.
- Each service has a unique `id`, a `name` and a `status`.
- `status` is `up`, `degraded` or `down`. Incidents are optional.
- Unknown keys are ignored. Files over 256 KiB are rejected.
- If validation fails, the page keeps the current view and lists each error with its JSON path.

URL loads are a single GET with no cookies and no referrer. The server must allow
cross-origin requests (CORS) for the browser to read the response.

## Architecture

The page is plain HTML, CSS and JavaScript modules, hosted as static files. All art is
inline SVG written by hand, and all sound is generated with the Web Audio API.

```
index.html
src/main.js            wires state, timer, loading and UI together
  ├─ ui/house.js       room grid, labels, summary line
  ├─ ui/diary.js       death diary <dialog> and ritual button
  ├─ ui/art.js         SVG: house, rooms, candle, ghost
  ├─ ui/sound.js       Web Audio synth, off by default
  ├─ io/load.js        file and https URL loading, size limit
  │    └─ core/validate.js
  └─ core/simulator.js seeded PRNG, demo house, step, storm
       └─ core/status.js  status state machine and ritual
styles/main.css        palette, layout, components
styles/motion.css      animations, only under prefers-reduced-motion: no-preference
```

- `src/core/` is pure and has no DOM access. It never calls `Date.now`, `Math.random` or
  `fetch`. Randomness comes from a seeded PRNG passed in, and time is a parameter. That is
  why the core can be tested in Node.
- The state is one immutable object. Changing a status returns a new service with one diary
  entry appended. Existing entries are never changed.
- Loaded data is treated as untrusted. It is validated first and rendered only with
  `textContent`.
- A strict Content-Security-Policy allows scripts and styles from this site only.
  `connect-src` allows `https:`, so that you can load a status URL.
- Rooms are real buttons with an accessible name such as "Candle Queue: Ghost: service is
  down". Status is never shown by color or art alone. Keyboard use, visible focus, 44px
  targets, reduced motion and a 412px layout were checked in a browser.

## How Kiro was used

Kiro built this project from a spec. Only the steps below happened.

- **Steering.** Four files in [`.kiro/steering/`](.kiro/steering) set the rules for every
  session:
  - `product.md`: what the app is, its non-goals and the content rules (no real names or addresses).
  - `tech.md`: no build step, a pure core and the security rules.
  - `structure.md`: the file layout.
  - `style.md`: code style, the palette, motion and copy.
- **Spec.** [`.kiro/specs/haunted-house/`](.kiro/specs/haunted-house) holds three files:
  - `requirements.md`: requirements in EARS format, R1 to R12.
  - `design.md`: modules, data flow and 16 correctness properties.
  - `tasks.md`: 12 ordered tasks.

  Kiro worked through the tasks in order, with one commit per task and a checkpoint after
  the core logic (task 5) for review before UI work. When the build differed from the spec,
  Kiro updated the spec: the test command became `node --test`, the validator output gained
  `schemaVersion`, and R12 (intro line, storm, peace state) was added.
- **Hooks.** Two agent hooks are committed and configured in [`.kiro/hooks/`](.kiro/hooks),
  both triggered on file save:
  - One is set to run `npm test` when a `.js` file under `src/` is saved.
  - One is set to ask the agent to scan changed files for real IP addresses, tokens and
    personal data.

  Neither hook was observed running while this project was built. Tests were run by hand
  after each task, and the final sensitive-data scan was done by hand before release.
- **Property tests.** The design's properties P1 to P16 are `fast-check` tests in
  [`tests/`](tests). They cover the state machine, the validator (including prototype
  pollution and a mutation table) and the simulator's determinism. One more property covers
  the storm.
- **Notes.** [docs/kiro-notes.md](docs/kiro-notes.md) records what went wrong. The property
  tests found no bugs in the shipped code, but four bugs in the tests themselves, each listed
  with its failing case and fix. Scripted browser checks in the polish pass found four UI
  problems. One of them was chimney smoke that made the page 455px wider than the screen at
  412px.

## Credits

The idea and the prompts given to Kiro were prepared with help from another AI assistant,
Claude, which also reviewed and merged the pull requests.

All service names in the demo and the examples are invented. The demo and examples use only
reserved example values such as `example.invalid` and `198.51.100.0/24`.

## License

[MIT](LICENSE)
