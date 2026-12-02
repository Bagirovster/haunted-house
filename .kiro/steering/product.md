---
inclusion: always
---
# Product: Haunted House

Hackathon: Kiroween 2026, category "Costume Contest". The whole project is in English.

## What it is
A spooky, polished status board for small self-hosters who run a few services and find ordinary dashboards boring. Each service is a resident of a house at night.

| Status     | What the user sees          |
|------------|-----------------------------|
| `up`       | A candle burns steadily.    |
| `degraded` | The candle flickers.        |
| `down`     | A ghost appears in the room.|

Clicking a room opens its **death diary** (the incident log) and a **ritual button**.

## Data modes
1. **Demo**: a seeded simulator with invented services. Same seed, same story.
2. **Your own data**: the user loads a `status.json` from a file or a URL. It is validated against a documented schema and never sent anywhere. A URL load is a single GET to the address the user typed. Nothing is uploaded.

## The ritual button
- Demo mode: it nudges the simulated service toward recovery (a game mechanic).
- Own-data mode: it is cosmetic only (animation and optional sound). The app cannot and must not restart real services.

## Non-goals
No backend, accounts, telemetry, real monitoring or probing, alerting, or persistence of loaded data. Scope must stay small enough to finish in one day.

## Content rules
- No real names, IP addresses, domains, tokens or secrets anywhere (code, docs, fixtures, screenshots). Use invented names and reserved example values (`example.invalid`, `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`).
- No copyrighted art or music. All art is hand-written inline SVG. All sound is synthesized in code.
