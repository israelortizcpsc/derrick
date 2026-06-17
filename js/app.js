// app.js
// The controller: owns form state, wires the renderer to live conditional
// logic + validation, builds the submit payload, and drives the builder pane.

import { renderFormShell, renderSection } from "./renderer.js";
import { validateField } from "./validation.js";
import { isSectionVisible, activeFieldIds } from "./conditional.js";

const SCHEMA_FILES = {
  "crane-inspection": "schemas/crane-inspection.json",
  "rental-return": "schemas/rental-return.json",
};

// --- application state ----------------------------------------------------
const state = {
  schema: null,
  values: {},        // fieldId -> value (string | string[] for checkbox)
  files: {},         // fieldId -> File metadata for the payload
  touched: new Set(),// fields the user has interacted with (drives live errors)
  submitted: false,
};

const els = {
  formMount: document.getElementById("form-mount"),
  schemaPicker: document.getElementById("schema-picker"),
  viewForm: document.getElementById("view-form"),
  viewBuilder: document.getElementById("view-builder"),
  layout: document.getElementById("layout"),
  editor: document.getElementById("editor"),
  editorStatus: document.getElementById("editor-status"),
};

// --- value reading --------------------------------------------------------
function readValue(field, form) {
  if (field.type === "checkbox") {
    return [...form.querySelectorAll(`input[name="${field.id}"]:checked`)].map((i) => i.value);
  }
  if (field.type === "radio") {
    const checked = form.querySelector(`input[name="${field.id}"]:checked`);
    return checked ? checked.value : "";
  }
  if (field.type === "file") {
    const input = form.querySelector(`input[name="${field.id}"]`);
    return input && input.files.length ? input.files[0] : null;
  }
  const control = form.querySelector(`[name="${field.id}"]`);
  return control ? control.value : "";
}

function collectValues(form) {
  const values = {};
  for (const section of state.schema.sections) {
    for (const field of section.fields) {
      if (field.type === "file") continue; // tracked separately
      values[field.id] = readValue(field, form);
    }
  }
  return values;
}

// --- rendering + conditional sync ----------------------------------------
function renderForm() {
  els.formMount.innerHTML = "";
  const { card, form } = renderFormShell(state.schema);

  // submit + result UI
  const banner = document.createElement("div");
  banner.className = "form-banner";
  banner.id = "form-banner";
  banner.setAttribute("role", "status");
  banner.setAttribute("aria-live", "polite");

  const actions = document.createElement("div");
  actions.className = "form-actions";
  actions.innerHTML = `
    <button type="submit" class="btn btn--primary">${state.schema.submitLabel || "Submit"}</button>
    <button type="button" class="btn btn--ghost" data-action="print">Print record</button>
    <button type="button" class="btn btn--ghost" data-action="reset">Reset</button>`;

  const payload = document.createElement("pre");
  payload.className = "payload";
  payload.id = "payload";
  payload.hidden = true;

  form.appendChild(document.createElement("div")); // sections container placeholder
  const sectionsHost = form.firstChild;
  sectionsHost.id = "sections-host";

  form.appendChild(banner);
  form.appendChild(actions);
  form.appendChild(payload);

  els.formMount.appendChild(card);

  // events
  form.addEventListener("input", onFormChange);
  form.addEventListener("change", onFormChange);
  form.addEventListener("submit", onSubmit);
  actions.querySelector('[data-action="reset"]').addEventListener("click", onReset);
  actions.querySelector('[data-action="print"]').addEventListener("click", () => window.print());

  syncSections(); // first paint of (conditionally) visible sections
}

// Rebuild only the sections, preserving values, when visibility changes.
function syncSections() {
  const form = els.formMount.querySelector("form");
  const host = form.querySelector("#sections-host");
  const previouslyVisible = new Set([...host.querySelectorAll("[data-section]")].map((s) => s.dataset.section));

  host.innerHTML = "";
  for (const section of state.schema.sections) {
    if (!isSectionVisible(section, state.values)) continue;
    const conditional = Boolean(section.showWhen);
    host.appendChild(renderSection(section, { conditional }));
  }

  restoreValues(form);
  // re-show errors for touched fields after a re-render
  if (state.submitted || state.touched.size) refreshErrors(form);

  // Move focus to a freshly revealed conditional section for screen readers
  const nowVisible = [...host.querySelectorAll("[data-section]")].map((s) => s.dataset.section);
  const revealed = nowVisible.find((id) => !previouslyVisible.has(id));
  if (revealed && state.touched.size) {
    const node = host.querySelector(`[data-section="${revealed}"] h2`);
    if (node) { node.setAttribute("tabindex", "-1"); node.focus({ preventScroll: false }); }
  }
}

// Put state.values back into freshly rendered controls.
function restoreValues(form) {
  for (const section of state.schema.sections) {
    if (!isSectionVisible(section, state.values)) continue;
    for (const field of section.fields) {
      const v = state.values[field.id];
      if (v === undefined || v === null || v === "") continue;
      if (field.type === "radio") {
        const input = form.querySelector(`input[name="${field.id}"][value="${cssEscape(v)}"]`);
        if (input) input.checked = true;
      } else if (field.type === "checkbox") {
        for (const val of [].concat(v)) {
          const input = form.querySelector(`input[name="${field.id}"][value="${cssEscape(val)}"]`);
          if (input) input.checked = true;
        }
      } else if (field.type !== "file") {
        const control = form.querySelector(`[name="${field.id}"]`);
        if (control) control.value = v;
      }
      updateCharCount(form, field);
    }
  }
}

function cssEscape(v) {
  return String(v).replace(/["\\]/g, "\\$&");
}

// --- change handling ------------------------------------------------------
function onFormChange(e) {
  const target = e.target;
  if (target && target.name) state.touched.add(target.name);

  // file inputs: track + preview
  if (target && target.type === "file") {
    handleFile(target);
  }

  const form = els.formMount.querySelector("form");
  const before = JSON.stringify(visibilityKey());
  state.values = collectValues(form);
  const after = JSON.stringify(visibilityKey());

  if (target && (target.tagName === "TEXTAREA")) {
    const field = findField(target.name);
    if (field) updateCharCount(form, field);
  }

  // Only rebuild sections when something that affects visibility changed.
  if (before !== after) {
    syncSections();
  }

  // live-validate just the touched field
  if (target && target.name) validateOne(form, target.name);
}

// the slice of values that conditional logic actually keys on
function visibilityKey() {
  const keys = {};
  for (const section of state.schema.sections) {
    const rule = section.showWhen;
    if (!rule) continue;
    const conds = rule.anyOf || rule.allOf || [rule];
    for (const c of conds) if (c.field) keys[c.field] = state.values[c.field];
  }
  return keys;
}

function handleFile(input) {
  const field = findField(input.name);
  if (!field) return;
  const wrapper = input.closest(".field");
  const preview = wrapper && wrapper.querySelector(".file-preview");
  if (!preview) return;
  preview.innerHTML = "";
  const file = input.files[0];
  if (!file) {
    delete state.files[field.id];
    return;
  }
  state.files[field.id] = { name: file.name, type: file.type, size: file.size };
  if (file.type.startsWith("image/")) {
    const img = document.createElement("img");
    img.alt = `Preview of ${file.name}`;
    img.src = URL.createObjectURL(file);
    img.onload = () => URL.revokeObjectURL(img.src);
    preview.appendChild(img);
  } else {
    preview.textContent = file.name;
  }
}

function updateCharCount(form, field) {
  if (!(field.maxLength && field.type === "textarea")) return;
  const cc = form.querySelector(`#cc-${field.id}`);
  const ta = form.querySelector(`[name="${field.id}"]`);
  if (!cc || !ta) return;
  const len = ta.value.length;
  cc.textContent = `${len} / ${field.maxLength}`;
  cc.classList.toggle("char-count--over", len > field.maxLength);
}

// --- validation glue ------------------------------------------------------
function findField(id) {
  for (const s of state.schema.sections) {
    const f = s.fields.find((x) => x.id === id);
    if (f) return f;
  }
  return null;
}

function setFieldError(form, fieldId, message) {
  const wrapper = form.querySelector(`[data-field="${fieldId}"]`);
  if (!wrapper) return;
  const errNode = wrapper.querySelector(".error-text");
  const controls = wrapper.querySelectorAll("input, select, textarea");
  if (message) {
    wrapper.classList.add("field--invalid");
    if (errNode) errNode.textContent = message;
    controls.forEach((c) => c.setAttribute("aria-invalid", "true"));
  } else {
    wrapper.classList.remove("field--invalid");
    if (errNode) errNode.textContent = "";
    controls.forEach((c) => c.removeAttribute("aria-invalid"));
  }
}

// validate a single field (only if it's active + touched/submitted)
function validateOne(form, fieldId) {
  const field = findField(fieldId);
  if (!field) return true;
  const active = activeFieldIds(state.schema, state.values);
  if (!active.has(fieldId)) return true;
  if (!state.submitted && !state.touched.has(fieldId)) return true;

  const value = field.type === "file" ? state.files[fieldId] : state.values[fieldId];
  const message = validateField(field, value);
  setFieldError(form, fieldId, message);
  return !message;
}

// validate everything currently active; return {ok, firstInvalidId}
function validateAll(form) {
  const active = activeFieldIds(state.schema, state.values);
  let ok = true;
  let firstInvalid = null;
  for (const section of state.schema.sections) {
    for (const field of section.fields) {
      if (!active.has(field.id)) continue;
      const value = field.type === "file" ? state.files[field.id] : state.values[field.id];
      const message = validateField(field, value);
      setFieldError(form, field.id, message);
      if (message && !firstInvalid) firstInvalid = field.id;
      if (message) ok = false;
    }
  }
  return { ok, firstInvalid };
}

function refreshErrors(form) {
  for (const id of activeFieldIds(state.schema, state.values)) {
    if (state.submitted || state.touched.has(id)) validateOne(form, id);
  }
}

// --- submit / payload -----------------------------------------------------
function buildPayload() {
  const active = activeFieldIds(state.schema, state.values);
  const data = {};
  for (const section of state.schema.sections) {
    for (const field of section.fields) {
      if (!active.has(field.id)) continue;
      if (field.type === "file") {
        if (state.files[field.id]) data[field.id] = state.files[field.id];
        continue;
      }
      let v = state.values[field.id];
      if (field.type === "number" && v !== "" && v != null) v = Number(v);
      if (v === "" || (Array.isArray(v) && v.length === 0)) continue;
      data[field.id] = v;
    }
  }
  return {
    formId: state.schema.formId,
    title: state.schema.title,
    submittedAt: new Date().toISOString(),
    data,
  };
}

function onSubmit(e) {
  e.preventDefault();
  state.submitted = true;
  const form = els.formMount.querySelector("form");
  state.values = collectValues(form);

  const banner = form.querySelector("#form-banner");
  const payloadEl = form.querySelector("#payload");
  const { ok, firstInvalid } = validateAll(form);

  if (!ok) {
    banner.className = "form-banner form-banner--err";
    banner.textContent = "Please fix the highlighted fields before submitting.";
    payloadEl.hidden = true;
    if (firstInvalid) {
      const node = form.querySelector(`[data-field="${firstInvalid}"]`);
      const control = node && node.querySelector("input, select, textarea");
      if (control) control.focus();
    }
    return;
  }

  const payload = buildPayload();
  banner.className = "form-banner form-banner--ok";
  banner.textContent = "✓ Inspection valid. This is the JSON payload that would be saved:";
  payloadEl.hidden = false;
  payloadEl.textContent = JSON.stringify(payload, null, 2);
  payloadEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function onReset() {
  state.values = {};
  state.files = {};
  state.touched = new Set();
  state.submitted = false;
  renderForm();
}

// --- builder pane ---------------------------------------------------------
function mountBuilderEditor() {
  els.editor.value = JSON.stringify(state.schema, null, 2);
  setEditorStatus("Valid schema — editing live.", "ok");
}

let editorTimer = null;
function onEditorInput() {
  clearTimeout(editorTimer);
  editorTimer = setTimeout(() => {
    let parsed;
    try {
      parsed = JSON.parse(els.editor.value);
    } catch (err) {
      setEditorStatus(`JSON error: ${err.message}`, "err");
      return;
    }
    if (!parsed.sections || !Array.isArray(parsed.sections)) {
      setEditorStatus('Schema needs a "sections" array.', "err");
      return;
    }
    setEditorStatus("Valid schema — form updated.", "ok");
    state.schema = parsed;
    state.values = {};
    state.files = {};
    state.touched = new Set();
    state.submitted = false;
    renderForm();
  }, 250);
}

function setEditorStatus(msg, kind) {
  els.editorStatus.textContent = msg;
  els.editorStatus.className = "editor-status " + (kind === "err" ? "editor-status--err" : "editor-status--ok");
}

// --- view switching -------------------------------------------------------
function setView(view) {
  const builder = view === "builder";
  els.layout.classList.toggle("layout--builder", builder);
  document.getElementById("pane-editor").hidden = !builder;
  els.viewForm.setAttribute("aria-pressed", String(!builder));
  els.viewBuilder.setAttribute("aria-pressed", String(builder));
  if (builder) mountBuilderEditor();
}

// --- bootstrap ------------------------------------------------------------
async function loadSchema(key) {
  const res = await fetch(SCHEMA_FILES[key]);
  state.schema = await res.json();
  onReset();
  if (!document.getElementById("pane-editor").hidden) mountBuilderEditor();
}

function init() {
  els.schemaPicker.addEventListener("change", (e) => loadSchema(e.target.value));
  els.viewForm.addEventListener("click", () => setView("form"));
  els.viewBuilder.addEventListener("click", () => setView("builder"));
  els.editor.addEventListener("input", onEditorInput);
  loadSchema(els.schemaPicker.value);
}

init();
