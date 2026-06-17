// conditional.js
// Evaluates a section's `showWhen` rule against the current form values.
//
// Supported grammar (intentionally small + readable):
//   showWhen: { anyOf: [ {field, equals}, ... ] }   // OR
//   showWhen: { allOf: [ {field, equals}, ... ] }   // AND
//   showWhen: { field, equals }                     // single condition
//
// A condition matches when values[field] === equals. We also support
// `notEquals` and `in: [...]` for a little extra expressiveness.

function conditionMatches(cond, values) {
  const actual = values[cond.field];
  if ("equals" in cond) return actual === cond.equals;
  if ("notEquals" in cond) return actual !== cond.notEquals;
  if ("in" in cond) return Array.isArray(cond.in) && cond.in.includes(actual);
  return false;
}

/**
 * Should this section be visible given current values?
 * Sections with no `showWhen` are always visible.
 */
export function isSectionVisible(section, values) {
  const rule = section.showWhen;
  if (!rule) return true;

  if (Array.isArray(rule.anyOf)) {
    return rule.anyOf.some((c) => conditionMatches(c, values));
  }
  if (Array.isArray(rule.allOf)) {
    return rule.allOf.every((c) => conditionMatches(c, values));
  }
  // single inline condition
  return conditionMatches(rule, values);
}

/**
 * The set of field ids that are currently active (i.e. live in a visible
 * section). Hidden fields are never validated or included in the payload.
 */
export function activeFieldIds(schema, values) {
  const ids = new Set();
  for (const section of schema.sections) {
    if (!isSectionVisible(section, values)) continue;
    for (const field of section.fields) ids.add(field.id);
  }
  return ids;
}
