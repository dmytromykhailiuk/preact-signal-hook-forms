/**
 * Internal control shape shared between the core, hooks and components.
 *
 * @module
 */

import type { ReadonlySignal, Signal } from "@preact/signals";
import type {
  FieldElement,
  FieldError,
  FieldPath,
  FieldPathValue,
  FieldState,
  FieldValues,
  FormState,
  RegisterOptions,
  RegisterReturn,
  ResetOptions,
  SetValueOptions,
  SubmitErrorHandler,
  SubmitHandler,
  UseFormOptions,
} from "../types";

/** Runtime state for a single registered field. */
export interface FieldNode<Value = any> {
  name: string;
  value: Signal<Value>;
  /**
   * `value` with nullish coalesced to `""`, for binding to the DOM. Preact
   * stringifies a signal holding `undefined` into the literal `"undefined"`, so
   * the raw signal must never be bound to an element's `value` prop.
   */
  displayValue: ReadonlySignal<unknown>;
  error: Signal<FieldError | undefined>;
  isTouched: Signal<boolean>;
  isValidating: Signal<boolean>;
  /** Derived: value differs from the field's default. */
  isDirty: ReadonlySignal<boolean>;
  rules: RegisterOptions;
  refs: Set<FieldElement>;
  /** Whether the field is currently mounted to the DOM. */
  mounted: Signal<boolean>;
}

/**
 * The complete controller object returned by {@link createFormControl} and,
 * in turn, by `useForm`. Its `control` property is a self-reference so it can
 * be handed to `<Field>`, `<Controller>` and `useFieldArray`.
 */
export interface FormControl<Values extends FieldValues = FieldValues> {
  register<Name extends FieldPath<Values>>(
    name: Name,
    options?: RegisterOptions<Values, Name>,
  ): RegisterReturn;

  unregister(name?: FieldPath<Values> | FieldPath<Values>[]): void;

  handleSubmit(
    onValid: SubmitHandler<Values>,
    onInvalid?: SubmitErrorHandler<Values>,
  ): (event?: Event) => Promise<void>;

  /**
   * Reactive signal holding the whole form model. Render it directly
   * (`{control.values.value.email}`) to track values without a re-render. It is
   * the same signal `watch()` returns with no argument.
   */
  values: ReadonlySignal<Values>;

  /** Reactive signal of the value at `name` (or the whole form when omitted). */
  watch(): ReadonlySignal<Values>;
  watch<Name extends FieldPath<Values>>(name: Name): ReadonlySignal<FieldPathValue<Values, Name>>;

  /** Non-reactive snapshot read (uses `.peek()`). */
  getValues(): Values;
  getValues<Name extends FieldPath<Values>>(name: Name): FieldPathValue<Values, Name>;

  /**
   * Replace the whole model. Values are swapped out wholesale: paths missing
   * from `values` become `undefined` and array fields collapse to `[]`. The
   * defaults are untouched, so this *dirties* the form rather than resetting it
   * — use `reset` to go back to the defaults instead.
   */
  setValue(values: Partial<Values>, options?: SetValueOptions): void;

  /** Write a single field's value, honouring the dirty/touch/validate flags. */
  setFieldValue<Name extends FieldPath<Values>>(
    name: Name,
    value: FieldPathValue<Values, Name>,
    options?: SetValueOptions,
  ): void;

  setError(name: FieldPath<Values>, error: FieldError): void;
  clearErrors(name?: FieldPath<Values> | FieldPath<Values>[]): void;

  trigger(name?: FieldPath<Values> | FieldPath<Values>[]): Promise<boolean>;

  reset(values?: Partial<Values>, options?: ResetOptions): void;
  resetField(name: FieldPath<Values>): void;

  setFocus(name: FieldPath<Values>): void;

  getFieldState(name: FieldPath<Values>): FieldState;

  formState: FormState<Values>;

  /** Self-reference passed to declarative components. */
  control: FormControl<Values>;

  /* ------------------------------------------------------------------ *
   * Internal surface (underscore-prefixed). Consumed by hooks/components,
   * not part of the documented public API.
   * ------------------------------------------------------------------ */

  /** Resolve (creating if needed) the node for a field. */
  getField(name: string): FieldNode;
  /** Look up a node without creating it. */
  getExistingField(name: string): FieldNode | undefined;
  /** Run validation for one field; resolves to its error (or undefined). */
  validateField(name: string): Promise<FieldError | undefined>;
  /** Focus the first mounted element of a field. */
  focus(name: string): void;
  /** Replace an array field and reset its child nodes (used by useFieldArray). */
  _replaceArray(name: string, next: unknown[]): void;
  /**
   * Announce a `useFieldArray` instance so `reset` can realign it to the
   * defaults. `resync` is invoked after the array's value has been restored and
   * must rebuild the hook's id list from the current value. Returns a disposer.
   */
  _registerFieldArray(name: string, resync: () => void): () => void;
  /** Apply the mode-aware validate-on-change decision after a controlled update. */
  afterChange(name: string): void;
  /** Mark a field touched and validate per the blur/touch mode rules. */
  afterBlur(name: string): void;
}
