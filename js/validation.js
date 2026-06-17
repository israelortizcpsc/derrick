// validation.js
// Schema-driven, field-level validation. Each validator returns either
// null (valid) or a specific, human, non-punitive message string.
//
// We only ever validate fields that are currently VISIBLE — the app passes
// in the set of active field ids so hidden conditional fields never block.

const VALIDATORS = {
  required(value, field) {
    const empty =
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0);
    if (field.required && empty) {
      return `${field.label} is required.`;
    }
    return null;
  },

  number(value, field) {
    if (value === "" || value === undefined || value === null) return null;
    const n = Number(value);
    if (Number.isNaN(n)) return `${field.label} must be a number.`;
    if (field.min !== undefined && n < field.min) {
      return `${field.label} must be at least ${field.min}.`;
    }
    if (field.max !== undefined && n > field.max) {
      return `${field.label} must be ${field.max} or less.`;
    }
    return null;
  },

  pattern(value, field) {
    if (!field.pattern || !value) return null;
    let re;
    try {
      re = new RegExp(field.pattern);
    } catch {
      return null; // a broken pattern in the schema shouldn't block the user
    }
    if (!re.test(value)) {
      return field.patternMessage || `${field.label} isn't in the expected format.`;
    }
    return null;
  },

  maxLength(value, field) {
    if (field.maxLength && typeof value === "string" && value.length > field.maxLength) {
      return `${field.label} must be ${field.maxLength} characters or fewer (you have ${value.length}).`;
    }
    return null;
  },
};

/**
 * Validate one field's value against its schema definition.
 * Returns the first failing message, or null if the field is valid.
 */
export function validateField(field, value) {
  // required runs first so "this is required" wins over format complaints
  const checks = [
    VALIDATORS.required,
    field.type === "number" ? VALIDATORS.number : null,
    field.pattern ? VALIDATORS.pattern : null,
    field.maxLength ? VALIDATORS.maxLength : null,
  ].filter(Boolean);

  for (const check of checks) {
    const message = check(value, field);
    if (message) return message;
  }
  return null;
}
