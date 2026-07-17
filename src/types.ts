/**
 * Public type surface for `preact-signal-hook-forms`.
 *
 * @module
 */

import type { ReadonlySignal, Signal } from "@preact/signals";
import type { ArrayPath, Path, PathValue } from "./core/path-types";

export type { ArrayPath, Path, PathValue } from "./core/path-types";

/** Base constraint for a form's value object. */
export type FieldValues = Record<string, any>;

/** Any dot-path name valid for `Values`. */
export type FieldPath<Values extends FieldValues> = Path<Values>;

/** Dot-path names whose value is an array. */
export type FieldArrayPath<Values extends FieldValues> = ArrayPath<Values>;

/** The value type located at `Name` within `Values`. */
export type FieldPathValue<Values extends FieldValues, Name extends FieldPath<Values>> = PathValue<
  Values,
  Name
>;

/** DOM elements a field can be bound to. */
export type FieldElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/**
 * A single validation failure for a field.
 *
 * `type` is the failing rule name (`"required"`, `"pattern"`, a custom
 * validator key, or `"validate"`). `message` is the user-facing text.
 * `types` is populated only when `criteriaMode: "all"`.
 */
export interface FieldError {
  type: string;
  message?: string;
  ref?: FieldElement;
  types?: Record<string, string | boolean>;
}

/** Nested error tree mirroring the shape of `Values`. */
export type FieldErrors<Values extends FieldValues = FieldValues> = {
  [K in keyof Values]?: Values[K] extends object
    ? Values[K] extends Date | File | FileList | Blob
      ? FieldError
      : FieldErrors<Values[K]> | FieldError
    : FieldError;
};

/** When validation runs for the first time. */
export type ValidationMode = "onChange" | "onBlur" | "onSubmit" | "onTouched" | "all";

/** When validation re-runs after the first error is shown. */
export type ReValidateMode = "onChange" | "onBlur" | "onSubmit";

/** Built-in rule that may carry a custom message. */
export type ValidationRule<T extends ValidationValue = ValidationValue> =
  | T
  | { value: T; message: string };

/** Underlying values a built-in rule accepts. */
export type ValidationValue = boolean | number | string | RegExp;

/**
 * A custom validator: return `true`/`undefined` when valid, else a message.
 *
 * `signal` aborts when the run becomes stale (a newer validation started, the
 * field was reset/unregistered, …) — pass it to `fetch` to cancel in-flight
 * server checks. A rejection after the signal aborted is swallowed.
 */
export type Validator<Value = any, Values extends FieldValues = FieldValues> = (
  value: Value,
  formValues: Values,
  signal?: AbortSignal,
) => boolean | string | undefined | Promise<boolean | string | undefined>;

/** How a raw input value is transformed before it enters form state. */
export interface ValueAsOptions<Value> {
  /** Parse the input's string value as a number. */
  valueAsNumber?: boolean;
  /** Parse the input's string value as a `Date`. */
  valueAsDate?: boolean;
  /** Arbitrary transform applied to the raw value. */
  setValueAs?: (value: any) => Value;
}

/** Options passed to `register(name, options)`. */
export interface RegisterOptions<
  Values extends FieldValues = FieldValues,
  Name extends FieldPath<Values> = FieldPath<Values>,
> extends ValueAsOptions<FieldPathValue<Values, Name>> {
  required?: ValidationRule<boolean | string> | string;
  min?: ValidationRule<number | string>;
  max?: ValidationRule<number | string>;
  minLength?: ValidationRule<number>;
  maxLength?: ValidationRule<number>;
  pattern?: ValidationRule<RegExp>;
  validate?:
    | Validator<FieldPathValue<Values, Name>, Values>
    | Record<string, Validator<FieldPathValue<Values, Name>, Values>>;
  /** Field names to re-validate when this field changes. */
  deps?: FieldPath<Values> | FieldPath<Values>[];
  /** Mark the field disabled (excluded from submitted values & validation). */
  disabled?: boolean;
  /** Called on every value change; useful for side effects. */
  onChange?: (event: Event) => void;
  /** Called on blur. */
  onBlur?: (event: Event) => void;
}

/**
 * Props produced by `register`, spread onto a DOM element.
 *
 * `value` is the field's signal, bound directly to the element's `value`
 * attribute so text/number/select inputs update without a re-render. For
 * checkbox/radio/file inputs the `ref` effect drives `checked`/`files`
 * instead, and the `value` attribute is unused.
 */
export interface RegisterReturn {
  name: string;
  /**
   * The field's value signal, bound directly to the DOM `value` attribute.
   * Nullish model values surface as `""` so the element renders empty rather
   * than the literal string `"undefined"`. Read the model value itself with
   * `getValues(name)` or `watch(name)`.
   */
  value: ReadonlySignal<string | number>;
  onInput: (event: Event) => void;
  onChange: (event: Event) => void;
  onBlur: (event: Event) => void;
  ref: (element: FieldElement | null) => void;
  disabled?: boolean;
}

/** Options for `setValue`. */
export interface SetValueOptions {
  shouldValidate?: boolean;
  shouldDirty?: boolean;
  shouldTouch?: boolean;
}

/** Options for `reset`. */
export interface ResetOptions {
  keepValues?: boolean;
  /**
   * Preserve the user's in-progress edits: fields dirty against the *old*
   * defaults keep their current values (and stay dirty against the new
   * baseline), while clean fields adopt the new defaults.
   */
  keepDirty?: boolean;
  keepTouched?: boolean;
  keepErrors?: boolean;
  keepIsSubmitted?: boolean;
  keepSubmitCount?: boolean;
}

/** Reactive per-field state, all signals. */
export interface FieldState {
  error: ReadonlySignal<FieldError | undefined>;
  isDirty: ReadonlySignal<boolean>;
  isTouched: ReadonlySignal<boolean>;
  isValidating: ReadonlySignal<boolean>;
  invalid: ReadonlySignal<boolean>;
}

/**
 * Reactive form-wide state. Every field is a signal so it can be dropped
 * straight into JSX (`{formState.isSubmitting}`) without a re-render.
 */
export interface FormState<Values extends FieldValues = FieldValues> {
  errors: ReadonlySignal<FieldErrors<Values>>;
  isDirty: ReadonlySignal<boolean>;
  isValid: ReadonlySignal<boolean>;
  isValidating: ReadonlySignal<boolean>;
  isSubmitting: ReadonlySignal<boolean>;
  isSubmitted: ReadonlySignal<boolean>;
  isSubmitSuccessful: ReadonlySignal<boolean>;
  submitCount: ReadonlySignal<number>;
  dirtyFields: ReadonlySignal<Set<string>>;
  touchedFields: ReadonlySignal<Set<string>>;
  defaultValues: ReadonlySignal<Partial<Values>>;
  /**
   * Writable scratch signal the library never touches — a place to share
   * ad-hoc state between fields/components that already hold the control.
   */
  shared: Signal<{ [key: string]: any }>;
}

/** A schema resolver's normalised output. */
export interface ResolverResult<Values extends FieldValues = FieldValues> {
  values: Values | {};
  errors: FieldErrors<Values>;
}

/**
 * A schema resolver (produced by adapters in `./resolvers/*`). Custom async
 * resolvers may honour `signal`, which aborts when a newer run supersedes
 * this one.
 */
export type Resolver<Values extends FieldValues = FieldValues> = (
  values: Values,
  signal?: AbortSignal,
) => ResolverResult<Values> | Promise<ResolverResult<Values>>;

/** Options accepted by `useForm` / `createFormControl`. */
export interface UseFormOptions<Values extends FieldValues = FieldValues> {
  defaultValues?: Partial<Values>;
  mode?: ValidationMode;
  reValidateMode?: ReValidateMode;
  resolver?: Resolver<Values>;
  criteriaMode?: "firstError" | "all";
  shouldFocusError?: boolean;
  shouldUnregister?: boolean;
  /**
   * Delay (ms) before a *new* error is surfaced. Clearing an error — or
   * updating one already shown — is always instant; `setError` bypasses the
   * delay.
   */
  delayError?: number;
}

/** Callback for a valid submission. */
export type SubmitHandler<Values extends FieldValues> = (
  values: Values,
  event?: Event,
) => unknown | Promise<unknown>;

/** Callback for an invalid submission. */
export type SubmitErrorHandler<Values extends FieldValues> = (
  errors: FieldErrors<Values>,
  event?: Event,
) => unknown | Promise<unknown>;
