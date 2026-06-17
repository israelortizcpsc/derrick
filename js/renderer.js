// renderer.js
// Turns a JSON schema into accessible DOM. Pure rendering — no validation
// or state logic lives here. Every input gets a real <label>, error text is
// tied to the control via aria-describedby, and required fields are marked.

const TEXTUAL = new Set(["text", "email", "tel", "date"]);

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else node.setAttribute(k, v === true ? "" : v);
  }
  for (const c of [].concat(children)) {
    if (c == null) continue;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

function labelFor(field, controlId) {
  const bits = [field.label];
  return el("label", { for: controlId }, [
    field.label,
    field.required
      ? el("span", { class: "req", "aria-hidden": "true", text: "*" })
      : el("span", { class: "optional", text: " (optional)" }),
  ]);
}

function errorNode(errId) {
  return el("p", { class: "error-text", id: errId, role: "alert" });
}

// --- per-type control builders ------------------------------------------

function buildTextual(field, ids) {
  return el("input", {
    type: field.type,
    id: ids.control,
    name: field.id,
    "aria-describedby": ids.describedBy,
    "aria-required": field.required ? "true" : null,
    placeholder: field.placeholder,
    min: field.min,
    max: field.max,
  });
}

function buildNumber(field, ids) {
  return el("input", {
    type: "number",
    id: ids.control,
    name: field.id,
    inputmode: "decimal",
    "aria-describedby": ids.describedBy,
    "aria-required": field.required ? "true" : null,
    min: field.min,
    max: field.max,
    step: field.step || "any",
  });
}

function buildTextarea(field, ids) {
  return el("textarea", {
    id: ids.control,
    name: field.id,
    rows: 4,
    maxlength: field.maxLength,
    "aria-describedby": ids.describedBy,
    "aria-required": field.required ? "true" : null,
  });
}

function buildSelect(field, ids) {
  const select = el("select", {
    id: ids.control,
    name: field.id,
    "aria-describedby": ids.describedBy,
    "aria-required": field.required ? "true" : null,
  });
  select.appendChild(el("option", { value: "", text: "Select…" }));
  for (const opt of field.options || []) {
    const value = typeof opt === "string" ? opt : opt.value;
    const text = typeof opt === "string" ? opt : opt.label;
    select.appendChild(el("option", { value, text }));
  }
  return select;
}

function buildFile(field, ids) {
  return el("input", {
    type: "file",
    id: ids.control,
    name: field.id,
    accept: field.accept,
    "aria-describedby": ids.describedBy,
  });
}

// radio / checkbox groups render as a fieldset of big tappable choices
function buildChoiceGroup(field, ids) {
  const isMulti = field.type === "checkbox";
  const grid = el("div", { class: "choice-grid", role: isMulti ? "group" : "radiogroup" });
  (field.options || []).forEach((opt, i) => {
    const value = typeof opt === "string" ? opt : opt.value;
    const text = typeof opt === "string" ? opt : opt.label;
    const inputId = `${ids.control}__${i}`;
    grid.appendChild(
      el("label", { class: "choice", for: inputId }, [
        el("input", {
          type: isMulti ? "checkbox" : "radio",
          id: inputId,
          name: field.id,
          value,
          "aria-describedby": ids.describedBy,
          "aria-required": field.required && !isMulti ? "true" : null,
        }),
        el("span", { text }),
      ])
    );
  });
  return grid;
}

const BUILDERS = {
  text: buildTextual,
  email: buildTextual,
  tel: buildTextual,
  date: buildTextual,
  number: buildNumber,
  textarea: buildTextarea,
  select: buildSelect,
  file: buildFile,
  radio: buildChoiceGroup,
  checkbox: buildChoiceGroup,
};

/**
 * Render a single field into a wrapped, labelled, accessible block.
 * Returns the wrapper element; the actual control(s) live inside.
 */
export function renderField(field) {
  const ids = {
    control: `f-${field.id}`,
    error: `err-${field.id}`,
    hint: field.hint ? `hint-${field.id}` : null,
  };
  ids.describedBy = [ids.hint, ids.error].filter(Boolean).join(" ") || null;

  const builder = BUILDERS[field.type] || buildTextual;
  const control = builder(field, ids);

  const groupTypes = new Set(["radio", "checkbox"]);
  const wrapper = el("div", { class: "field", "data-field": field.id });

  if (groupTypes.has(field.type)) {
    // fieldset/legend is the accessible pattern for grouped choices
    const fieldset = el("fieldset", { class: "fieldset" }, [
      el("legend", {}, [
        field.label,
        field.required
          ? el("span", { class: "req", "aria-hidden": "true", text: "*" })
          : el("span", { class: "optional", text: " (optional)" }),
      ]),
      field.hint ? el("span", { class: "hint", id: ids.hint, text: field.hint }) : null,
      control,
      errorNode(ids.error),
    ]);
    wrapper.appendChild(fieldset);
  } else {
    wrapper.appendChild(labelFor(field, ids.control));
    if (field.hint) wrapper.appendChild(el("span", { class: "hint", id: ids.hint, text: field.hint }));
    wrapper.appendChild(control);
    if (field.maxLength && field.type === "textarea") {
      wrapper.appendChild(el("p", { class: "char-count", id: `cc-${field.id}`, text: `0 / ${field.maxLength}` }));
    }
    if (field.type === "file") wrapper.appendChild(el("div", { class: "file-preview" }));
    wrapper.appendChild(errorNode(ids.error));
  }

  return wrapper;
}

/**
 * Render a section (heading + its fields). `conditional` flags sections that
 * appear via showWhen so we can style them as revealed escalation blocks.
 */
export function renderSection(section, { conditional = false } = {}) {
  const node = el("section", {
    class: "section" + (conditional ? " section--conditional" : ""),
    "data-section": section.id,
  });
  node.appendChild(
    el("h2", {}, [
      section.title,
      el("span", { class: "section__count", text: `${section.fields.length} field${section.fields.length === 1 ? "" : "s"}` }),
    ])
  );
  for (const field of section.fields) node.appendChild(renderField(field));
  return node;
}

/**
 * Render the whole form shell (head + form element). Sections are added by
 * the app so it can control conditional visibility on every change.
 */
export function renderFormShell(schema) {
  const head = el("div", { class: "form-head" }, [
    el("h1", { text: schema.title || "Untitled form" }),
    schema.reference ? el("p", { class: "reference", text: schema.reference }) : null,
  ]);
  const form = el("form", { novalidate: true, id: schema.formId || "form", "aria-label": schema.title });
  const card = el("div", { class: "form-card" }, [head, form]);
  return { card, form };
}
