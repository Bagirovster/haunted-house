# Requirements: Haunted House

Format: EARS. "The system" is the Haunted House web app.

## Glossary
- **Service**: one monitored thing, shown as a room.
- **Status**: one of `up`, `degraded`, `down`.
- **Diary**: the incident log of one service.
- **Ritual**: the button in a room's diary view.

## R1. House and rooms
1. The system shall render one room per service in a house layout.
2. While a service status is `up`, the system shall show a steady candle in its room.
3. While a service status is `degraded`, the system shall show a flickering candle in its room.
4. While a service status is `down`, the system shall show a ghost in its room.
5. The system shall show the service name and a plain text status label in every room.
6. The system shall show an overall summary line counting services per status.

## R2. Death diary
1. When the user activates a room, the system shall open a dialog with that service's diary, newest entry first.
2. The system shall show for each diary entry its time, status, title and optional detail.
3. If a service has no incidents, then the system shall show an "all quiet" message.
4. When the user presses Escape or the close button, the system shall close the dialog and return focus to the room.
5. While the dialog is open, the system shall keep keyboard focus inside it.

## R3. Status state machine
1. The system shall allow only these transitions: `up`→`degraded`, `up`→`down`, `degraded`→`up`, `degraded`→`down`, `down`→`degraded`, `down`→`up`.
2. When an event does not change the status, the system shall leave the service and its diary unchanged.
3. When a status changes, the system shall append exactly one diary entry recording the new status and the time.
4. The system shall never alter or remove existing diary entries.
5. If an event carries an unknown status, then the system shall ignore it and return the state unchanged.

## R4. Ritual
1. When the user presses the ritual button in demo mode, the system shall improve the service status by one step (`down`→`degraded`, `degraded`→`up`) with a probability set by the simulator, and add a diary entry if the status changes.
2. When the user presses the ritual button on an `up` service, the system shall change nothing.
3. While in own-data mode, the system shall make the ritual cosmetic only and shall not change any status or diary.
4. When the user presses the ritual button, the system shall play a short animation and, if sound is on, a short sound.

## R5. Demo mode
1. When the app starts, the system shall load demo mode with a seeded simulator and 6 invented services.
2. The simulator shall produce the same event sequence for the same seed.
3. While in demo mode, the system shall apply simulator events at a fixed interval and update rooms.
4. The user shall be able to pause and resume the simulation.
5. The demo data shall not contain real names, IP addresses, domains or secrets.

## R6. Loading status.json
1. When the user chooses a file, the system shall read it locally in the browser.
2. When the user enters an `https://` URL, the system shall fetch it with a single GET request and send no user data.
3. If a file or response exceeds 256 KiB, then the system shall reject it with a message.
4. When a document is loaded, the system shall validate it against the schema in `docs/status-json.md` before showing anything.
5. If validation fails, then the system shall keep the current view and show a list of errors, each with a JSON path and a reason.
6. If a fetch fails (network, CORS, non-2xx status), then the system shall show a plain message and keep the current view.
7. When validation succeeds, the system shall switch to own-data mode and stop the simulator.
8. The system shall provide a way to return to demo mode.
9. The system shall not store or transmit loaded data.

## R7. Schema (summary; full definition in docs/status-json.md)
1. The document shall be an object with `schemaVersion` equal to `1` and a `services` array of 1 to 24 items.
2. Each service shall have `id` (1 to 32 chars of `a-z0-9-`, unique), `name` (1 to 40 chars) and `status`.
3. Each service may have `description` (up to 200 chars) and `incidents` (up to 50 items).
4. Each incident shall have `at` (ISO 8601 UTC timestamp), `status` and `title` (1 to 80 chars), and may have `detail` (up to 300 chars).
5. The document may have `title` (up to 60 chars) and `updatedAt` (ISO 8601 UTC timestamp).
6. If the document contains unknown keys, then the system shall ignore them and report no error.

## R8. Safety of rendering
1. The system shall render all loaded text as plain text and never as HTML.
2. The system shall ship with a Content-Security-Policy that blocks inline scripts and third-party origins.

## R9. Accessibility and responsiveness
1. The system shall be fully operable with the keyboard alone, with visible focus.
2. The system shall not convey status by color or art alone.
3. Where `prefers-reduced-motion: reduce` is set, the system shall not run flicker or drift animations.
4. The system shall lay out without horizontal scroll at 412px width and use the space on desktop.
5. Interactive targets shall be at least 44x44px.

## R10. Sound
1. The system shall have sound off at start.
2. When the user turns sound on, the system shall synthesize sounds with the Web Audio API and use no audio files.
3. When a service becomes `down` while sound is on, the system shall play a short low tone.

## R11. Hosting
1. The system shall run as static files with no build step and with relative URLs, on GitHub Pages.
2. The repository shall contain a README with a live link placeholder, screenshots, the schema link and an explanation of how Kiro was used.

## R12. Demo extras
1. The system shall show a short intro line that explains the candle, flicker and ghost metaphor in plain words.
2. While in demo mode, when the user presses the Storm button, the system shall make 3 or 4 services that are not already `down` worse by one or two steps at once, with one diary entry each.
3. When every service is `up`, the system shall show an "all residents are at peace" state in the summary and the house art.
4. The Storm button shall not exist in own-data mode.
