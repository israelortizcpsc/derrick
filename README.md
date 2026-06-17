# Derrick — a JSON-schema-driven inspection form renderer

> Feed it a JSON schema, get a clean, validated, mobile-first inspection form. Change the JSON, the form changes. **No code edits — that's the whole point.**

![Derrick in action: filling the crane inspection, triggering the conditional defect section, then live-editing the schema in the builder](docs/demo.gif)

**[▶ Live demo](https://israelortizcpsc.github.io/derrick/)**

> *Above: filling the inspection, flagging a defect to reveal the escalation section, then switching to the builder and re-rendering the form from edited JSON.*

---

## Why this exists

Field crews fill out the same kinds of inspections every shift — crane pre-checks, rental returns, job-site reports — and every one is a slightly different form with its own fields, rules, and escalation logic. Hard-coding each one is slow and brittle.

**Derrick treats the form itself as data.** A single rendering engine reads a JSON schema and produces an accessible, validated HTML form at runtime. Adding a brand-new inspection type means writing a new JSON file — not touching a line of rendering, validation, or styling code. The two forms in this repo (an OSHA/ASME daily crane inspection and an equipment-rental return) are rendered by the *exact same engine*; the only difference between them is the schema.

This mirrors how a config-driven forms product actually has to work: the engine is the product, the schemas are the content.

## What it does

- **Schema-driven rendering** — sections, field types (`text`, `number`, `date`, `select`, `radio`, `checkbox`, `textarea`, `file`), labels, and hints all come from JSON.
- **Real validation** — required fields, numeric `min`/`max` ranges, regex `pattern` matching (with custom messages), and `maxLength` — all inline, specific, and non-punitive ("Use the asset format like CRN-1042," not "Error in field 3").
- **Conditional logic** — a section with a `showWhen` rule appears only when its condition is met. In the crane form, finding *any* defect reveals the **Defect & Escalation** section (severity, remove-from-service, notes, photo) and blocks submit until it's answered. Hidden fields are never validated and never appear in the saved payload.
- **Clean JSON payload on submit** — exactly what would be persisted, with numbers coerced, hidden conditional fields excluded, and a timestamp. Or hit **Print record** for a paper-friendly inspection sheet.
- **Live two-pane builder** — edit the schema JSON on the left, watch the form re-render on the right, with live JSON validation feedback.

![Two-pane builder: JSON schema on the left, live-rendered form on the right](docs/screenshot-builder.png)

## Build standards I held myself to

- **Mobile-first.** Designed and tested at 375–390px. 48px tap targets, big radio cards — usable with gloves-on thumbs.
- **Accessible.** Real `<label>`s and `<fieldset>/<legend>` for choice groups, `aria-required`, error text tied to inputs via `aria-describedby`, `aria-invalid` on failing controls, visible focus rings, a skip link, and `role="alert"` on errors so screen readers announce them.
- **A small, deliberate design system.** One accent color, a 4px spacing scale, one type family, restrained shadows. CSS custom properties so the whole theme is a handful of tokens.
- **No dependencies, no build step.** Plain ES modules. It runs by opening a static server — which is also why it deploys anywhere in two minutes.

## How I built this with Claude + Cursor

> 📝 Full write-up: [**How I built a config-driven inspection-form engine using Claude + Cursor**](https://github.com/israelortizcpsc/derrick/wiki/How-I-built-this-with-Claude-and-Cursor) (also in [WRITEUP.md](WRITEUP.md)) — what worked, what didn't, and what I'd do next.

I drove this with **Claude Code** as a pair-programmer. The workflow:

1. **Pinned the spec.** I put the full brief — including the starter OSHA schema — into a `CLAUDE.md` so the assistant had the requirements in context for every turn, instead of re-explaining.
2. **Designed the architecture deliberately.** I split the engine into focused modules — `validation.js` (pure validators), `conditional.js` (the `showWhen` evaluator), `renderer.js` (schema → accessible DOM), and `app.js` (state + wiring). Keeping logic out of the renderer is what made the whole thing testable and explainable.
3. **Verified instead of assuming.** Rather than eyeballing it, I ran the pure logic modules under Node and drove the real UI with a headless browser (Puppeteer) at 375px — asserting that the defect section reveals/hides, empty submits are blocked, the pattern error shows its custom message, numbers get coerced, hidden fields are excluded from the payload, the second schema swaps in with zero code change, and the live builder re-renders. All green, zero console errors. The test tooling was dev-only and isn't shipped.
4. **Kept the commit history honest.** Small, scoped commits that tell the story: design system → schemas → engine modules → renderer → app → docs.

Claude accelerated the boilerplate and caught accessibility details; the architecture decisions, the schema design, and the verification strategy were mine — and I can explain or edit any line of it live.

## Run it locally

No install required — it's static files.

```bash
# any static server works; this repo ships one convenience script
npm start          # serves at http://localhost:8123
# or
npx http-server -c-1
# or even
python -m http.server 8123
```

Then open `http://localhost:8123`.

## Deploy it

Because it's static, deploying is trivial:

- **Vercel / Netlify** — drag the folder in, or connect the repo. No build command, output directory is the repo root.
- **GitHub Pages** — push to `main`, enable Pages on the root.

A `vercel.json` is included so it serves correctly with clean caching.

## Project structure

```
index.html              # app shell: header, schema picker, view toggle, mounts
css/styles.css          # the design system + all component styles
js/
  validation.js         # pure, schema-driven field validators
  conditional.js        # showWhen evaluator + active-field resolution
  renderer.js           # schema -> accessible DOM (no logic, just rendering)
  app.js                # controller: state, conditional sync, submit, builder
schemas/
  crane-inspection.json # the OSHA/ASME daily pre-shift inspection
  rental-return.json    # a totally different domain — same engine, JSON only
docs/                   # screenshots
```

## Honest "what I'd do next"

- **Schema validation with a JSON Schema (meta-schema)** so a malformed form config fails loudly in the builder with field-level pointers, not just "needs a sections array."
- **More field types & rules** — multi-select with min/max selections, cross-field rules (e.g. "Hour-In must be ≥ Hour-Out"), and date ranges.
- **Persistence & real submit** — wire the payload to an API, plus offline draft saving (crews lose signal on site) via `localStorage`/IndexedDB.
- **Real photo upload** rather than client-side preview only, with compression.
- **Drag-to-reorder builder** and a field palette, so non-developers can author schemas without hand-writing JSON.
- **A small automated test suite in CI** (the Puppeteer checks I ran manually) so regressions can't ship.

---

*Built as a work sample: a config-driven forms engine, because that's the architecture the product actually needs.*
