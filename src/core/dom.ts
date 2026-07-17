/**
 * Low-level bridge between a DOM element and a field's model value.
 *
 * @module
 */

import type { FieldElement, ValueAsOptions } from "../types";

/** Elements whose value cannot be driven through the `value=` attribute. */
export function needsManualSync(el: FieldElement): boolean {
  if (el instanceof HTMLInputElement) {
    return el.type === "checkbox" || el.type === "radio" || el.type === "file";
  }
  if (el instanceof HTMLSelectElement) {
    return el.multiple;
  }
  return false;
}

/** Read the model value out of a DOM element, applying `valueAs*` transforms. */
export function readElementValue(el: FieldElement, options: ValueAsOptions<any> = {}): unknown {
  if (el instanceof HTMLInputElement) {
    if (el.type === "checkbox") return el.checked;
    if (el.type === "radio") return el.checked ? applyValueAs(el.value, options) : undefined;
    if (el.type === "file") return el.files;
    if (el.type === "number" || el.type === "range") {
      if (options.setValueAs) return options.setValueAs(el.value);
      return el.value === "" ? undefined : el.valueAsNumber;
    }
  }
  if (el instanceof HTMLSelectElement && el.multiple) {
    return Array.from(el.selectedOptions).map((option) => option.value);
  }
  return applyValueAs(el.value, options);
}

function applyValueAs(raw: string, options: ValueAsOptions<any>): unknown {
  if (options.setValueAs) return options.setValueAs(raw);
  if (options.valueAsNumber) return raw === "" ? undefined : Number(raw);
  if (options.valueAsDate) return raw === "" ? null : new Date(raw);
  return raw;
}

/** Push a model value into a DOM element (for elements needing manual sync). */
export function writeElementValue(el: FieldElement, value: unknown): void {
  if (el instanceof HTMLInputElement) {
    if (el.type === "checkbox") {
      const next = Boolean(value);
      if (el.checked !== next) el.checked = next;
      return;
    }
    if (el.type === "radio") {
      const next = el.value === String(value);
      if (el.checked !== next) el.checked = next;
      return;
    }
    if (el.type === "file") {
      // File inputs cannot be set programmatically; clearing is the exception.
      if (value == null) el.value = "";
      return;
    }
  }
  if (el instanceof HTMLSelectElement && el.multiple) {
    const set = new Set((Array.isArray(value) ? value : []).map(String));
    for (const option of Array.from(el.options)) {
      option.selected = set.has(option.value);
    }
    return;
  }
  const next = value == null ? "" : String(value);
  if (el.value !== next) el.value = next;
}
