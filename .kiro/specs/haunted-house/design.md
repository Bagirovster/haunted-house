# Design: Haunted House

## Architecture
Static page. Pure core modules (testable in Node) plus thin DOM modules.

```
main.js ──> ui/house, ui/diary, ui/sound
   │
   ├──> io/load ──> core/validate
   └──> core/simulator ──> core/status
```

Application state is one immutable object:

```js
/** @typedef {'up'|'degraded'|'down'} Status */
/** @typedef {{at:string,status:Status,title:string,detail?:string}} Incident */
/** @typedef {{id:string,name:string,status:Status,description?:string,incidents:Incident[]}} Service */
/** @typedef {{schemaVersion?:1, mode:'demo'|'own', title:string, updatedAt?:string, services:Service[]}} House */
```

## Modules and interfaces

### `core/status.js`
- `STATUSES = ['up','degraded','down']`
- `isStatus(x): boolean`
- `applyEvent(service, {status, at, title, detail?}): Service`. Returns the same object when the status is unknown or unchanged. Otherwise returns a copy with the new status and one appended incident.
- `improve(status): Status`. One step toward `up`. `up` stays `up`.
- `ritual(service, {success:boolean, at}): Service`. Applies `improve` through `applyEvent` when `success` is true.

All six distinct status pairs are allowed, so the machine is a complete graph on three states. Its value is in the invariants (log growth, immutability), not in forbidding moves.

### `core/validate.js`
`validate(input: unknown): {ok:true, data:House} | {ok:false, errors:{path:string, message:string}[]}`
- Never throws, for any input including `null`, primitives and arbitrary JSON values.
- Collects all errors, up to 20, then stops.
- On success, returns a normalized copy (with `schemaVersion: 1` and `mode: 'own'`, so the output validates again): unknown keys dropped, `incidents` defaulted to `[]`. Sorting is left to the UI.
- Timestamp check: regex `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$` plus `Date.parse` is finite and round-trips the calendar date.

### `core/simulator.js`
- `makePrng(seed:number): () => number`, mulberry32, values in `[0,1)`.
- `demoHouse(seed): House`. Six invented services (for example "Moss Cellar Wiki", "Attic Photo Vault", "Boiler Room Backups"), no real names or addresses.
- `nextEvent(house, rng, now): {serviceId, event} | null`. Weighted: `up` mostly stays, sometimes degrades; `degraded` recovers or fails; `down` recovers slowly.
- `step(house, rng, now): House`. Applies `nextEvent` with `applyEvent`.
- `ritualSuccess(rng): boolean`, probability 0.6.
- `storm(house, rng, now): House`. Demo only. Makes 3 or 4 services that are not `down` worse, one incident each (R12.2).

### `io/load.js`
- `loadFile(file): Promise<Result>`, `loadUrl(url): Promise<Result>`. Both check size (256 KiB), parse JSON in try/catch, then call `validate`. `loadUrl` accepts `https:` only, uses `fetch(url, {method:'GET', credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'})`.

### UI
- `ui/house.js`: renders a CSS grid of `<button class="room">`. Each has `aria-label="<name>: <status label>"`. The art is `aria-hidden`; the text label is visible.
- `ui/diary.js`: native `<dialog>` with `showModal()`, which gives focus trapping and Escape. Focus returns to the opener on `close`.
- `ui/sound.js`: lazily creates `AudioContext` on first enable. `playDown()`, `playRitual()`. No-ops when off.
- Reduced motion handled in `styles/motion.css` by wrapping animations in `@media (prefers-reduced-motion: no-preference)`.

## Data flow
1. Start: `demoHouse(seed)`, timer calls `step` every 4 s, then re-render changed rooms.
2. Load: `load*` → `validate` → on ok replace state with `mode:'own'`, clear timer. On error show an error list in an `aria-live` region.
3. Click room: open dialog for that service id.

## Error handling
All failures produce a user-visible message in a polite live region. The current view is never cleared by a failed load.

## Correctness properties
Each is checked by a property-based test with `fast-check` (min 200 runs).

**State machine** (`tests/status.test.js`)
- **P1 Closed set.** For any service, event and status string, the resulting status is in `STATUSES`. *(R3.1, R3.5)*
- **P2 No-op identity.** If the event status equals the current status or is not a valid status, the result deep-equals the input. *(R3.2, R3.5)*
- **P3 Log grows by one on change.** If the status changes, the incident count increases by exactly 1 and the last incident has the new status and the event time. *(R3.3)*
- **P4 Append-only.** The old incidents are a prefix of the new incidents. *(R3.4)*
- **P5 Purity.** The input object is not mutated (compared with a deep copy taken before). *(R3.4)*
- **P6 Replay.** For any event sequence, the final status equals the status of the last effective event, and the incident count equals the number of status changes. *(R3.3)*
- **P7 Improve is monotone.** `rank(improve(s)) <= rank(s)` with `up` as 0, and `improve(improve(improve(s)))` is `up`. *(R4.1, R4.2)*
- **P8 Ritual safety.** A ritual never makes a status worse; with `success:false` it returns an identical service; on `up` it returns an identical service. *(R4.1, R4.2)*

**Validator** (`tests/validate.test.js`)
- **P9 Total.** For any JSON-like value (`fc.anything()`), `validate` returns without throwing and yields exactly one of `ok:true` or `ok:false` with a non-empty error array. *(R6.4, R6.5)*
- **P10 Generated valid docs accepted.** For any document built by an arbitrary that follows the schema, `validate` returns `ok:true`. *(R7)*
- **P11 Round trip.** `validate(JSON.parse(JSON.stringify(doc)))` is ok and its `data` equals `validate(doc).data`. Validating the output `data` again gives the same result (idempotent). *(R7)*
- **P12 Single mutation rejected.** Take a valid doc and apply one mutation (bad status, duplicate id, empty name, name over limit, 25 services, bad timestamp, wrong `schemaVersion`, `services` not an array). `validate` returns `ok:false` and an error whose `path` points at the mutated location. *(R7.1 to R7.4, R6.5)*
- **P13 Unknown keys ignored.** Adding arbitrary extra keys to any object in a valid doc keeps it valid and the extra keys are absent from `data`. *(R7.6)*
- **P14 No prototype pollution.** For docs containing `__proto__`, `constructor` or `prototype` keys, `validate` does not throw and `Object.prototype` is unchanged. *(R8)*

**Simulator** (`tests/simulator.test.js`)
- **P15 Determinism.** Same seed and same number of steps give deep-equal houses. *(R5.2)*
- **P16 Invariants hold under simulation.** After N random steps, every service status is valid and every incident count equals the number of status changes plus the initial incidents. *(R5.3, R3)*

## Testing approach
Property tests carry the weight. A few example tests cover the demo data (6 services, no digits resembling IPs) and one fixture file `examples/status.example.json`. No DOM tests; UI is checked manually against R9 at 412px and desktop, with the reduced-motion setting on and off.

## Risks and cuts
- If time is short, cut sound first, then the house SVG detail (use simple rooms), never validation or accessibility.
- Cross-origin URL loads depend on the user's server sending CORS headers. The error message says so.
