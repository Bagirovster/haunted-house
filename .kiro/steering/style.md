---
inclusion: always
---
# Style

## Code
- ES2022, ES modules, `const` by default, always use semicolons.
- 2-space indent, single quotes, trailing commas in multiline literals, max line ~100.
- JSDoc `@typedef` for the data shapes (`Service`, `Incident`, `Status`). Short comments that explain why, not what.
- Pure functions return new objects. Do not mutate inputs.

## Visual design
- Dark, moody night house. Palette as CSS custom properties in `:root`:
  - `--night: #0d0b14`, `--wall: #1b1630`, `--wood: #2a2036`
  - `--candle: #ffb347`, `--candle-glow: #ffd98a`
  - `--ghost: #b9f2ff`, `--ink: #ece7f5`, `--muted: #a79fba`, `--danger: #ff6b8a`
- Text contrast at least 4.5:1 against its background.
- System font stack only. One display accent via `font-style: italic` and letter-spacing, no web fonts.
- Layout: CSS grid, 2 columns at 412px, 3 to 4 columns on desktop. No horizontal scroll at 412px.
- Touch targets at least 44x44px.

## Motion and sound
- Candle flicker and ghost drift are CSS animations that are removed under `prefers-reduced-motion: reduce`.
- Sound is off by default, with a visible toggle. Keep the volume low and short. No autoplay.

## Voice and copy
- Playful, gothic, short. English only. Always pair flavor text with plain text (for example "Ghost: service is down").
- Diary entries read like a resident's note, with a plain status line beneath.

## Git
- Small commits, imperative mood, for example `Add status validator`.
