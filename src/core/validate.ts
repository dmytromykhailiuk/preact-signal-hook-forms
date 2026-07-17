/**
 * Built-in, framework-agnostic validation of a single field value against its
 * {@link RegisterOptions} rules. Mirrors react-hook-form's rule semantics.
 *
 * @module
 */

import type {
  FieldError,
  FieldValues,
  RegisterOptions,
  ValidationRule,
  ValidationValue,
  Validator,
} from "../types";

interface ParsedRule<T extends ValidationValue> {
  value: T;
  message: string;
}

/** Normalise a `ValidationRule` into `{ value, message }`. */
function parseRule<T extends ValidationValue>(
  rule: ValidationRule<T> | undefined,
): ParsedRule<T> | undefined {
  if (rule == null) return undefined;
  if (typeof rule === "object" && "value" in rule && "message" in rule) {
    return rule as ParsedRule<T>;
  }
  return { value: rule as T, message: "" };
}

/** Whether a value counts as "empty" for the purposes of `required`. */
function isEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    value === false ||
    (Array.isArray(value) && value.length === 0)
  );
}

function toNumber(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  return typeof value === "number" ? value : Number.parseFloat(String(value));
}

function toComparable(rule: number | string): number {
  return typeof rule === "number" ? rule : new Date(rule).getTime();
}

interface ValidateArgs<Values extends FieldValues> {
  value: unknown;
  rules: RegisterOptions<Values, any>;
  formValues: Values;
  criteriaMode: "firstError" | "all";
  /** Aborts when the run becomes stale; forwarded to custom validators. */
  signal?: AbortSignal;
}

/**
 * Validate `value` against `rules`. Resolves to a {@link FieldError} when
 * invalid, or `undefined` when the field passes every rule.
 */
export async function runBuiltInValidation<Values extends FieldValues>({
  value,
  rules,
  formValues,
  criteriaMode,
  signal,
}: ValidateArgs<Values>): Promise<FieldError | undefined> {
  if (rules.disabled) return undefined;

  const collected: Record<string, string | boolean> = {};
  let first: FieldError | undefined;

  const record = (type: string, message: string): boolean => {
    if (!first) first = { type, message };
    collected[type] = message || true;
    return criteriaMode === "all";
  };

  // required
  const required = parseRule(
    typeof rules.required === "string"
      ? { value: true, message: rules.required }
      : (rules.required as ValidationRule<boolean> | undefined),
  );
  if (required?.value && isEmpty(value)) {
    if (!record("required", required.message)) return first;
  }

  const nonEmpty = !isEmpty(value);

  // minLength / maxLength (string length)
  if (nonEmpty && typeof value === "string") {
    const minLength = parseRule(rules.minLength);
    if (minLength && value.length < Number(minLength.value)) {
      if (!record("minLength", minLength.message)) return first;
    }
    const maxLength = parseRule(rules.maxLength);
    if (maxLength && value.length > Number(maxLength.value)) {
      if (!record("maxLength", maxLength.message)) return first;
    }
    const pattern = parseRule(rules.pattern);
    if (pattern && !(pattern.value as RegExp).test(value)) {
      if (!record("pattern", pattern.message)) return first;
    }
  }

  // min / max (numeric or date)
  if (
    nonEmpty &&
    (typeof value === "number" || value instanceof Date || typeof value === "string")
  ) {
    const numeric = toNumber(value);
    if (!Number.isNaN(numeric)) {
      const min = parseRule(rules.min);
      if (min != null && numeric < toComparable(min.value)) {
        if (!record("min", min.message)) return first;
      }
      const max = parseRule(rules.max);
      if (max != null && numeric > toComparable(max.value)) {
        if (!record("max", max.message)) return first;
      }
    }
  }

  // custom validate (single fn or record of fns)
  if (rules.validate) {
    const validators: Record<string, Validator<any, Values>> = typeof rules.validate === "function"
      ? { validate: rules.validate }
      : rules.validate;

    for (const [key, validator] of Object.entries(validators)) {
      // The run was superseded mid-loop — later validators would only produce
      // results that get discarded anyway.
      if (signal?.aborted) break;
      const result = await validator(value as any, formValues, signal);
      if (result === false || typeof result === "string") {
        const message = typeof result === "string" ? result : "";
        if (!record(key, message)) return first;
      }
    }
  }

  if (!first) return undefined;
  if (criteriaMode === "all") {
    first.types = collected;
  }
  return first;
}
