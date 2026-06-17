
You will build a working, deployed, JSON-schema-driven form renderer themed to the company "Ribbiot's" exact domain.

Here are the specs:

1.1) What to build:

A small web app called "Derrick" that:

Reads a JSON schema describing a form (fields, types, validation rules, conditional logic, sections).
Renders that schema into a clean, mobile-first HTML/CSS form at runtime.
Validates input per the schema (required fields, number ranges, patterns), shows inline errors, and handles conditional logic (e.g., "if Defect found = yes → reveal Severity + Action taken + photo upload, and block submit until Removed from service? is answered").
On submit, produces a clean JSON payload (what would get saved) and/or a printable inspection record.
A two-pane "builder" where you edit the JSON on the left and the form re-renders live on the right. 

1.2) Why this project wins:
It mirrors their product so closely it functions as a work sample, not a portfolio toy.
It proves all three required skills (JSON/HTML/CSS) and the implied one (turning fuzzy requirements into working, validated, styled forms).
The domain (OSHA crane inspection) proves you researched their customers, not just the company.

1.3) The concrete starter schema:

Build your renderer to consume something like this. This is a realistic OSHA/ASME pre-shift crane inspection — domain-authentic, includes conditional logic, and is genuinely useful:

{

  "formId": "daily-crane-inspection",

  "title": "Daily / Pre-Shift Crane Inspection",

  "reference": "OSHA 29 CFR 1926.1412(d) · ASME B30.5",

  "sections": [

    {

      "id": "header",

      "title": "Job & Equipment",

      "fields": [

        { "id": "date", "label": "Inspection Date", "type": "date", "required": true },

        { "id": "operator", "label": "Operator Name", "type": "text", "required": true },

        { "id": "craneType", "label": "Crane Type", "type": "select", "required": true,

          "options": ["Mobile / Truck", "Crawler", "Tower", "Overhead / Gantry"] },

        { "id": "unitId", "label": "Unit / Asset ID", "type": "text", "required": true },

        { "id": "hours", "label": "Hour Meter", "type": "number", "min": 0 }

      ]

    },

    {

      "id": "walkaround",

      "title": "Walk-Around Checks",

      "fields": [

        { "id": "wireRope", "label": "Wire rope (broken strands, bird-caging, corrosion)",

          "type": "radio", "required": true, "options": ["Pass", "Defect"] },

        { "id": "leaks", "label": "Hydraulic / fluid leaks", "type": "radio", "required": true,

          "options": ["Pass", "Defect"] },

        { "id": "brakeDrift", "label": "Brake-drift test (load held, no perceptible drift)",

          "type": "radio", "required": true, "options": ["Pass", "Defect"] },

        { "id": "outriggers", "label": "Outriggers / structure / bolts", "type": "radio",

          "required": true, "options": ["Pass", "Defect"] }

      ]

    },

    {

      "id": "defect",

      "title": "Defect & Escalation",

      "showWhen": { "anyOf": [

        { "field": "wireRope", "equals": "Defect" },

        { "field": "leaks", "equals": "Defect" },

        { "field": "brakeDrift", "equals": "Defect" },

        { "field": "outriggers", "equals": "Defect" }

      ]},

      "fields": [

        { "id": "severity", "label": "Severity", "type": "select", "required": true,

          "options": ["Monitor", "Repair before next shift", "Out of service NOW"] },

        { "id": "removeFromService", "label": "Remove from service?", "type": "radio",

          "required": true, "options": ["Yes", "No"] },

        { "id": "notes", "label": "Describe defect (report, don't repair)", "type": "textarea",

          "required": true, "maxLength": 500 },

        { "id": "photo", "label": "Photo evidence", "type": "file", "accept": "image/*" }

      ]

    },

    {

      "id": "signoff",

      "title": "Sign-Off",

      "fields": [

        { "id": "fitForUse", "label": "Crane fit for use this shift?", "type": "radio",

          "required": true, "options": ["Yes", "No"] },

        { "id": "signature", "label": "Operator Signature (type full name)", "type": "text",

          "required": true }

      ]

    }

  ]

}

Then build a second form from a totally different domain (e.g., a "Job Site Daily Report" or "Equipment Rental Return Condition" form) from the same renderer with zero code changes — only a new JSON file. That second form is what proves your engine is genuinely config-driven, which is the whole point of their architecture.

1.4) Build standards:

Mobile-first. Test it at 375px width. Big tap targets. Works with gloves-on thumbs in mind.
Accessible. Real <label>s, keyboard navigation, visible focus, error text tied to inputs. Accessibility is a maturity signal most juniors skip.
Validation that feels good. Inline, specific, non-punitive error messages. No "Error in field 3."
Clean, deliberate styling. A small, consistent design system (spacing scale, one accent color, readable type). Restraint reads as senior.
README that sells. Screenshot/GIF at the top, one-paragraph "why," a "How I built this with Claude + Cursor" section, how to run it, and an honest "what I'd do next."
Deploy it live. Vercel, Netlify, or GitHub Pages — free, two minutes. A live link beats a repo every time. The number-one reason portfolio projects fail to impress is that nobody clicks a repo; everybody clicks a link.
Commit history that tells a story. Small, well-described commits. They asked for Git comfort — let the history prove it.

1.5) End summary:

JSON-schema-driven renderer with required + range + pattern validation
 Conditional logic (defect → escalation reveal) working
 A second form from the same engine, JSON-only (proves config-driven)
 Mobile-first, accessible, clean deliberate styling
 Live deployed link (Vercel/Netlify/Pages)
 README with GIF + "how I built it with Claude/Cursor" + "what's next"
 Clean, story-telling commit history
 Built by you, fully explainable and editable live

