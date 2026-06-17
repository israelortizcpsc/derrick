# How I built a config-driven inspection-form engine using Claude + Cursor

I gave myself a small but real brief: build a form renderer that treats the
form itself as data. Feed it a JSON schema describing an inspection — fields,
validation, conditional logic — and it renders a clean, validated, mobile-first
form at runtime. Add a new inspection type by writing a new JSON file, not new
code. The test case was an OSHA/ASME daily crane inspection, with a second,
unrelated form (an equipment-rental return) to prove the engine wasn't secretly
hard-coded to one domain.

This is the honest write-up of how I built it with Claude (via Claude Code) and
Cursor — what actually helped, what I had to push back on, and what I'd do
differently.

![The crane inspection on mobile, with the conditional defect section revealed](docs/screenshot-mobile.png)

## The setup

I worked mostly in Claude Code, with Cursor as the editor for the times I wanted
to scrub through a file by hand. The single most useful thing I did up front cost
almost nothing: I dropped the **entire brief into a `CLAUDE.md`** at the repo
root, including the starter JSON schema. That file gets pulled into context on
every turn, so I never re-explained requirements and the assistant never drifted
from "required + range + pattern validation, conditional reveal, second form,
zero code changes." If you take one thing from this post: pin your spec where the
tool can always see it.

## How I actually structured the work

I didn't ask for "build me the app." I decided the architecture first and had the
AI fill it in module by module:

- `validation.js` — pure field validators (required, number range, regex pattern,
  maxLength). No DOM.
- `conditional.js` — the `showWhen` evaluator (`anyOf` / `allOf` / inline) plus
  "which fields are currently active."
- `renderer.js` — schema → accessible DOM. Rendering only, no logic.
- `app.js` — the controller that wires state, conditional re-rendering, validation
  and the builder together.

Splitting it this way mattered more than it looks. The pure modules became things
I could actually test without a browser, and keeping logic out of the renderer is
what made the whole thing explainable later. Left to its own defaults, the AI
wanted to put everything in one big file with rendering and validation tangled
together — that's the kind of thing you have to steer.

## What worked

**Boilerplate at speed.** The accessible markup — real `<label>`s,
`<fieldset>`/`<legend>` for radio groups, `aria-describedby` tying error text to
inputs, `aria-invalid`, focus management — is tedious to hand-write and easy to do
80% right. The AI did it fast and mostly correct, and the accessibility details
are exactly the kind juniors skip.

**Catching my own gaps.** When I described the design system, Claude suggested a
print stylesheet for a paper inspection record and `prefers-reduced-motion`
handling. Both belonged; neither was on my list.

**Verification, not vibes.** I didn't trust "looks done." I ran the pure logic
under Node and drove the *real* UI with a headless browser at 375px width,
asserting the behaviors that actually matter: the defect section reveals and
hides, an empty submit is blocked, the bad asset-ID shows its custom pattern
message, numbers get coerced in the payload, hidden conditional fields are
excluded from the saved JSON, the second schema swaps in with zero code changes,
and the builder re-renders on a live edit. 16 browser assertions, all green, zero
console errors. The test tooling was dev-only and isn't shipped.

![The two-pane builder: JSON schema on the left, live-rendered form on the right](docs/screenshot-builder.png)

## What didn't work (or needed pushback)

- **It over-built when unwatched.** First drafts reached for extra abstraction —
  generic "field factories," speculative config options nothing used. I cut those.
  Restraint is a human call; the model doesn't feel the cost of a clever
  abstraction you have to maintain.
- **A real environment bug it couldn't have known.** My home folder turned out to
  be a Git repo, so the project was silently being tracked as part of my entire
  user profile. The fix — a dedicated repo scoped to the project — was a judgment
  call about *my* setup, not something a code assistant infers. Worth flagging
  because it's the kind of thing that quietly bites you at push time.
- **GIF tooling on Windows.** Generating the demo GIF, the first encoder pulled in
  a native `canvas` dependency that wouldn't compile without build tools. I
  switched to a pure-JS encoder (`omggif` + `pngjs`) and wrote my own small color
  quantizer. The AI proposed the heavy path first; the lighter one was the right
  call.
- **Credentials, not code.** After `gh` auth, plain `git push` still failed —
  git wasn't using the CLI's credentials until I ran `gh auth setup-git`. A small
  thing, but a reminder that "it compiles" and "it ships" are different problems.

## What I'd do next

- A JSON meta-schema so a malformed form config fails loudly in the builder with
  field-level pointers, not just "needs a sections array."
- Cross-field rules (e.g. "Hour-In ≥ Hour-Out") and date ranges.
- Real submit + offline draft saving — crews lose signal on site.
- The Puppeteer checks I ran by hand, wired into CI so regressions can't ship.

## The takeaway

The AI was a fast, tireless pair-programmer that was genuinely good at accessible
boilerplate and at catching details I'd have missed. It was not a substitute for
deciding the architecture, knowing when to delete code, or telling "it runs" from
"it's correct." I drove; it typed quickly and noticed things. The result is a
config-driven engine I can explain or edit live — which was the entire point.

**Code:** https://github.com/israelortizcpsc/derrick ·
**Live demo:** https://israelortizcpsc.github.io/derrick/
