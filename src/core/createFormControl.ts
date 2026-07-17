/**
 * The framework-agnostic core: builds a {@link FormControl} out of Preact
 * signals. `useForm` is a thin wrapper that keeps one of these stable across
 * renders.
 *
 * @module
 */

import {
  type ReadonlySignal,
  type Signal,
  batch,
  computed,
  effect,
  signal,
  untracked,
} from "@preact/signals";
import type {
  FieldElement,
  FieldError,
  FieldErrors,
  FieldState,
  FieldValues,
  FormState,
  RegisterOptions,
  RegisterReturn,
  ResetOptions,
  ResolverResult,
  SetValueOptions,
  SubmitErrorHandler,
  SubmitHandler,
  UseFormOptions,
} from "../types";
import { needsManualSync, readElementValue, writeElementValue } from "./dom";
import type { FieldNode, FormControl } from "./internal-types";
import {
  deepClone,
  deepEqual,
  getByPath,
  setByPath,
  unsetByPath,
} from "./path";
import { runBuiltInValidation } from "./validate";

const EMPTY_OPTIONS: RegisterOptions = {};

/**
 * Create a form controller backed entirely by signals.
 *
 * @typeParam Values - The shape of the form's values.
 */
export function createFormControl<Values extends FieldValues = FieldValues>(
  formOptions: UseFormOptions<Values> = {}
): FormControl<Values> {
  const options = {
    mode: "onSubmit" as const,
    reValidateMode: "onChange" as const,
    criteriaMode: "firstError" as const,
    shouldFocusError: true,
    shouldUnregister: false,
    ...formOptions,
  };

  const defaultValues = signal<Partial<Values>>(
    deepClone(formOptions.defaultValues ?? ({} as Partial<Values>))
  );

  /**
   * Backing store the model is layered on top of: `getValues()` is this object
   * with every registered field's value overlaid. It starts out equal to the
   * defaults but diverges once `setValue` replaces the model wholesale, which is
   * what lets values for paths that were never registered survive. Kept separate
   * from {@link defaultValues} so dirty checks and `reset` still compare against
   * the *original* defaults.
   */
  const baseValues = signal<Partial<Values>>(deepClone(defaultValues.peek()));

  const fields = new Map<string, FieldNode>();
  /** Bumped whenever the field registry changes, so derived signals re-run. */
  const fieldsVersion = signal(0);
  /** Live `useFieldArray` instances, keyed by array path, so `reset` can realign them. */
  const fieldArrays = new Map<string, Set<() => void>>();

  const isSubmitting = signal(false);
  const isSubmitted = signal(false);
  const isSubmitSuccessful = signal(false);
  const submitCount = signal(0);
  /** Element cleanup callbacks keyed by element. */
  const refCleanups = new WeakMap<FieldElement, () => void>();

  /* ------------------------------------------------------------------ *
   * Field registry
   * ------------------------------------------------------------------ */

  /** Bump the registry version without subscribing the caller to it. */
  function bumpFieldsVersion(): void {
    fieldsVersion.value = fieldsVersion.peek() + 1;
  }

  function createNode(name: string): FieldNode {
    // Initialise from the current merged form values so lazily-created nested
    // fields (e.g. array items) pick up their parent's value, falling back to
    // the configured defaults.
    const initial = getByPath(getValues(), name);
    const value = signal<unknown>(initial);
    const error = signal<FieldError | undefined>(undefined);
    const isTouched = signal(false);
    const isValidating = signal(false);
    const isDirty = computed(
      () => !deepEqual(value.value, getByPath(defaultValues.value, name))
    );
    const node: FieldNode = {
      name,
      value,
      displayValue: computed(() => value.value ?? ""),
      error,
      isTouched,
      isValidating,
      isDirty,
      rules: EMPTY_OPTIONS,
      refs: new Set(),
      mounted: signal(false),
    };
    fields.set(name, node);
    bumpFieldsVersion();
    return node;
  }

  function getField(name: string): FieldNode {
    return fields.get(name) ?? createNode(name);
  }

  function peekField(name: string): FieldNode | undefined {
    return fields.get(name);
  }

  /* ------------------------------------------------------------------ *
   * Values
   * ------------------------------------------------------------------ */

  function buildValues(read: (node: FieldNode) => unknown): Values {
    const out = deepClone(baseValues.peek()) as Values;
    for (const node of fields.values()) {
      if (node.rules.disabled) continue;
      setByPath(out, node.name, read(node));
    }
    return out;
  }

  function getValues(name?: string): any {
    if (name === undefined) {
      return buildValues((node) => node.value.peek());
    }
    const node = peekField(name);
    if (node) return node.value.peek();
    return getByPath(baseValues.peek(), name);
  }

  const valuesSignal = computed<Values>(() => {
    fieldsVersion.value;
    const out = deepClone(baseValues.value) as Values;
    for (const node of fields.values()) {
      if (node.rules.disabled) continue;
      setByPath(out, node.name, node.value.value);
    }
    return out;
  });

  function watch(name?: string): ReadonlySignal<any> {
    if (name === undefined) return valuesSignal;
    // Resolve the node eagerly so we never create it inside the computed.
    const node = getField(name);
    return computed(() => node.value.value);
  }

  /**
   * Replace an array field's value and drop all its child field nodes so they
   * re-register (and re-read their values) on the next render. Used by
   * `useFieldArray` to keep indices consistent after structural mutations.
   */
  function replaceArray(name: string, next: unknown[]): void {
    batch(() => {
      const prefix = `${name}.`;
      for (const key of [...fields.keys()]) {
        if (key.startsWith(prefix)) {
          const node = fields.get(key)!;
          for (const el of node.refs) refCleanups.get(el)?.();
          abortValidation(key);
          cancelDelayedError(key);
          fields.delete(key);
        }
      }
      getField(name).value.value = next;
      bumpFieldsVersion();
    });
  }

  function registerFieldArray(name: string, resync: () => void): () => void {
    let listeners = fieldArrays.get(name);
    if (!listeners) {
      listeners = new Set();
      fieldArrays.set(name, listeners);
    }
    listeners.add(resync);
    return () => {
      listeners.delete(resync);
      if (listeners.size === 0) fieldArrays.delete(name);
    };
  }

  /** Read an array path out of `base` — always a list, never undefined. */
  function arrayAt(base: Partial<Values>, name: string): unknown[] {
    const value = getByPath(base, name);
    return Array.isArray(value) ? (deepClone(value) as unknown[]) : [];
  }

  function setFieldValue(
    name: string,
    value: unknown,
    setOptions: SetValueOptions = {}
  ): void {
    const node = getField(name);
    batch(() => {
      node.value.value = value;
      for (const el of node.refs) writeElementValue(el, value);
      if (setOptions.shouldTouch) node.isTouched.value = true;
    });
    if (setOptions.shouldValidate) void validateField(name);
  }

  /**
   * Replace the entire model. Unlike {@link reset} this leaves the defaults —
   * and therefore dirty state, touched state and errors — alone; it only swaps
   * the values out. Paths absent from `next` become `undefined`, and array
   * fields fall back to an empty array.
   */
  function setValues(
    next: Partial<Values>,
    setOptions: SetValueOptions = {}
  ): void {
    batch(() => {
      const base = deepClone(next);
      baseValues.value = base;
      // Realign arrays first so stale `items.N.*` nodes are dropped, exactly as
      // in `reset` — otherwise they would linger past the new array's end.
      for (const name of fieldArrays.keys()) {
        replaceArray(name, arrayAt(base, name));
      }
      for (const node of fields.values()) {
        if (fieldArrays.has(node.name)) continue;
        const v = getByPath(base, node.name);
        node.value.value = v;
        for (const el of node.refs) writeElementValue(el, v);
        if (setOptions.shouldTouch) node.isTouched.value = true;
      }
      for (const listeners of fieldArrays.values()) {
        for (const resync of listeners) resync();
      }
    });
    if (setOptions.shouldValidate) void trigger();
  }

  /* ------------------------------------------------------------------ *
   * Validation
   * ------------------------------------------------------------------ */

  /** Pending `delayError` timers, keyed by field name. */
  const errorTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function cancelDelayedError(name: string): void {
    const timer = errorTimers.get(name);
    if (timer !== undefined) {
      clearTimeout(timer);
      errorTimers.delete(name);
    }
  }

  /**
   * Write a validation outcome into a node's error signal honouring
   * `delayError`: surfacing a *new* error waits out the delay, while clearing —
   * or updating an error that is already visible — is always instant, so a
   * stale message never lingers.
   */
  function setNodeError(node: FieldNode, error: FieldError | undefined): void {
    cancelDelayedError(node.name);
    const delay = options.delayError;
    if (error === undefined || !delay || node.error.peek() !== undefined) {
      node.error.value = error;
      return;
    }
    errorTimers.set(
      node.name,
      setTimeout(() => {
        errorTimers.delete(node.name);
        node.error.value = error;
      }, delay)
    );
  }

  /**
   * Monotonic run ids guarding against out-of-order async results: a run may
   * only publish its outcome while it is still the latest for its field.
   */
  const validationRuns = new Map<string, number>();
  /** AbortController of the in-flight validation per field, if any. */
  const validationAborts = new Map<string, AbortController>();
  let resolverRun = 0;
  let resolverAbort: AbortController | undefined;

  /**
   * Invalidate and abort a field's in-flight validation, if any. Used when the
   * field's value or error state is torn down out from under the run (reset,
   * clearErrors, unregister, array realignment).
   */
  function abortValidation(name: string): void {
    const pending = validationAborts.get(name);
    if (!pending) return;
    pending.abort();
    validationAborts.delete(name);
    validationRuns.set(name, (validationRuns.get(name) ?? 0) + 1);
    // The aborted run is no longer current, so it cannot clear the flag itself.
    const node = fields.get(name);
    if (node) node.isValidating.value = false;
  }

  async function runResolver(): Promise<FieldErrors<Values>> {
    const resolver = options.resolver;
    if (!resolver) return {};
    const run = ++resolverRun;
    resolverAbort?.abort();
    const aborter = new AbortController();
    resolverAbort = aborter;
    let result: ResolverResult<Values>;
    try {
      result = await resolver(getValues() as Values, aborter.signal);
    } catch (err) {
      // Cancelled runs (e.g. an aborted fetch inside the resolver) end quietly.
      if (aborter.signal.aborted) return {};
      throw err;
    }
    const flat = flattenErrors(result.errors);
    // A newer resolver call started while this one was in flight — its results
    // describe stale values, so only the latest run gets to write errors.
    if (run === resolverRun) {
      batch(() => {
        for (const node of fields.values()) {
          setNodeError(node, flat.get(node.name));
        }
      });
    }
    return result.errors;
  }

  async function validateField(name: string): Promise<FieldError | undefined> {
    const node = getField(name);
    if (node.rules.disabled) {
      abortValidation(name);
      setNodeError(node, undefined);
      return undefined;
    }
    const run = (validationRuns.get(name) ?? 0) + 1;
    validationRuns.set(name, run);
    const isCurrentRun = () => validationRuns.get(name) === run;
    // Supersede the previous run: abort its signal so validator-side work
    // (server checks passed our signal) is cancelled, not just discarded.
    validationAborts.get(name)?.abort();
    const aborter = new AbortController();
    validationAborts.set(name, aborter);
    node.isValidating.value = true;
    try {
      if (options.resolver) {
        const errors = await runResolver();
        return flattenErrors(errors).get(name);
      }
      let error: FieldError | undefined;
      try {
        error = await runBuiltInValidation<Values>({
          value: node.value.peek(),
          rules: node.rules as RegisterOptions<Values, any>,
          formValues: getValues() as Values,
          criteriaMode: options.criteriaMode,
          signal: aborter.signal,
        });
      } catch (err) {
        // An aborted validator (e.g. a cancelled fetch) rejecting is the
        // expected way for a stale run to end — swallow it quietly.
        if (aborter.signal.aborted) return undefined;
        throw err;
      }
      // A newer validation started while this one awaited (fast typing with an
      // async validator): its result describes a stale value — drop it.
      if (isCurrentRun()) {
        setNodeError(node, error);
        // Re-validate dependent fields.
        const deps = normaliseNames(node.rules.deps);
        for (const dep of deps) {
          if (dep !== name) void validateField(dep);
        }
      }
      return error;
    } finally {
      // Only the latest run may clear the flag — a stale run finishing early
      // must not hide the spinner while a newer validation is still pending.
      // Same for the abort entry: it belongs to the newest run.
      if (isCurrentRun()) {
        node.isValidating.value = false;
        validationAborts.delete(name);
      }
    }
  }

  async function validateFields(names: string[]): Promise<boolean> {
    if (options.resolver) {
      const errors = await runResolver();
      const flat = flattenErrors(errors);
      return names.every((name) => !flat.get(name));
    }
    const results = await Promise.all(names.map((name) => validateField(name)));
    return results.every((error) => error === undefined);
  }

  /* ------------------------------------------------------------------ *
   * Change / blur handling
   * ------------------------------------------------------------------ */

  function shouldValidateOnChange(node: FieldNode): boolean {
    const submitted = isSubmitted.peek();
    const hasError = node.error.peek() !== undefined;
    if (submitted || hasError) return options.reValidateMode === "onChange";
    return (
      options.mode === "onChange" ||
      options.mode === "all" ||
      (options.mode === "onTouched" && node.isTouched.peek())
    );
  }

  function shouldValidateOnBlur(node: FieldNode): boolean {
    const submitted = isSubmitted.peek();
    const hasError = node.error.peek() !== undefined;
    if (submitted || hasError) return options.reValidateMode === "onBlur";
    return (
      options.mode === "onBlur" ||
      options.mode === "onTouched" ||
      options.mode === "all"
    );
  }

  function handleChange(
    node: FieldNode,
    event: Event,
    fieldOptions: RegisterOptions
  ): void {
    const el = event.target as FieldElement;
    const next = readElementValue(el, fieldOptions);
    node.value.value = next;
    // Keep sibling elements (radio group, mirrored inputs) in sync.
    for (const other of node.refs) {
      if (other !== el && needsManualSync(other))
        writeElementValue(other, next);
    }
    fieldOptions.onChange?.(event);
    if (shouldValidateOnChange(node)) void validateField(node.name);
  }

  function handleBlur(
    node: FieldNode,
    event: Event,
    fieldOptions: RegisterOptions
  ): void {
    node.isTouched.value = true;
    fieldOptions.onBlur?.(event);
    if (shouldValidateOnBlur(node)) void validateField(node.name);
  }

  /**
   * Apply the mode-aware "validate on change" decision for a field whose value
   * was updated through a controlled path (e.g. `useController`). Shares the
   * exact logic used by `register`'s input handler.
   */
  function afterChange(name: string): void {
    const node = getField(name);
    if (shouldValidateOnChange(node)) void validateField(name);
  }

  /** Mark a field touched and validate it per the blur/touch mode rules. */
  function afterBlur(name: string): void {
    const node = getField(name);
    node.isTouched.value = true;
    if (shouldValidateOnBlur(node)) void validateField(name);
  }

  function attachRef(node: FieldNode, el: FieldElement | null): void {
    if (el === null) return;
    node.refs.add(el);
    node.mounted.value = true;
    // Initialise the element from the current model value.
    writeElementValue(el, node.value.peek());
    if (needsManualSync(el)) {
      // Drive special inputs (checkbox/radio/file/multiselect) from the signal.
      const dispose = effect(() => {
        const v = node.value.value;
        untracked(() => writeElementValue(el, v));
      });
      refCleanups.set(el, () => {
        dispose();
        node.refs.delete(el);
      });
    } else {
      refCleanups.set(el, () => node.refs.delete(el));
    }
  }

  /* ------------------------------------------------------------------ *
   * Public API
   * ------------------------------------------------------------------ */

  function register(
    name: string,
    fieldOptions: RegisterOptions = {}
  ): RegisterReturn {
    const node = getField(name);
    node.rules = fieldOptions;
    node.mounted.value = true;
    return {
      name,
      value: node.displayValue as RegisterReturn["value"],
      onInput: (event) => handleChange(node, event, fieldOptions),
      onChange: (event) => handleChange(node, event, fieldOptions),
      onBlur: (event) => handleBlur(node, event, fieldOptions),
      ref: (el) => attachRef(node, el),
      disabled: fieldOptions.disabled,
    };
  }

  function unregister(name?: string | string[]): void {
    const names =
      name === undefined ? [...fields.keys()] : normaliseNames(name);
    batch(() => {
      for (const n of names) {
        const node = fields.get(n);
        if (!node) continue;
        for (const el of node.refs) refCleanups.get(el)?.();
        abortValidation(n);
        cancelDelayedError(n);
        fields.delete(n);
        if (options.shouldUnregister) {
          defaultValues.value = unsetByPath(deepClone(defaultValues.peek()), n);
          baseValues.value = unsetByPath(deepClone(baseValues.peek()), n);
        }
      }
      bumpFieldsVersion();
    });
  }

  function setError(name: string, error: FieldError): void {
    // Manual errors bypass the delay — the caller decided it should show now.
    cancelDelayedError(name);
    getField(name).error.value = error;
  }

  function clearErrors(name?: string | string[]): void {
    const names =
      name === undefined ? [...fields.keys()] : normaliseNames(name);
    batch(() => {
      for (const n of names) {
        // An in-flight validation completing later would resurrect the error.
        abortValidation(n);
        cancelDelayedError(n);
        const node = fields.get(n);
        if (node) node.error.value = undefined;
      }
    });
  }

  async function trigger(name?: string | string[]): Promise<boolean> {
    const names =
      name === undefined
        ? [...fields.keys()]
        : normaliseNames(name).filter((n) => fields.has(n) || true);
    return validateFields(names);
  }

  function focus(name: string): void {
    const node = peekField(name);
    if (!node) return;
    for (const el of node.refs) {
      el.focus?.();
      break;
    }
  }

  function setFocus(name: string): void {
    focus(name);
  }

  function reset(
    nextValues?: Partial<Values>,
    resetOptions: ResetOptions = {}
  ): void {
    batch(() => {
      // `keepDirty` preserves the user's in-progress edits through the reset:
      // snapshot every dirty field *before* the defaults move, since dirtiness
      // against the old defaults is what identifies an actual user edit.
      const dirtyValues = new Map<string, unknown>();
      if (resetOptions.keepDirty && !resetOptions.keepValues) {
        for (const node of fields.values()) {
          if (node.isDirty.peek())
            dirtyValues.set(node.name, node.value.peek());
        }
      }
      if (nextValues !== undefined) {
        defaultValues.value = deepClone(nextValues);
      }
      const base = defaultValues.peek();
      if (!resetOptions.keepValues) {
        // Drop whatever `setValue` layered in: the model goes back to the
        // defaults, including paths that were never registered as fields.
        baseValues.value = deepClone(base);
        // Realign array fields before touching individual nodes: this drops the
        // child nodes of items that the defaults no longer contain (anything
        // added via `append` and friends), so no stale `items.N.*` node is left
        // behind pointing past the end of the restored array. A structurally
        // dirty array kept via `keepDirty` realigns to its current value.
        for (const name of fieldArrays.keys()) {
          const kept = dirtyValues.get(name);
          replaceArray(
            name,
            Array.isArray(kept) ? deepClone(kept) : arrayAt(base, name)
          );
        }
        // Dirty edits inside array items lived in child nodes that realignment
        // just dropped; splice them back into the array value itself (only
        // where the item still exists after the realign).
        for (const [name, v] of dirtyValues) {
          if (fields.has(name)) continue;
          for (const arrayName of fieldArrays.keys()) {
            if (!name.startsWith(`${arrayName}.`)) continue;
            const arrayNode = getField(arrayName);
            const relative = name.slice(arrayName.length + 1);
            const index = Number.parseInt(relative, 10);
            const current = arrayNode.value.peek() as unknown[];
            if (Number.isInteger(index) && index < current.length) {
              arrayNode.value.value = setByPath(
                deepClone(current),
                relative,
                v
              );
            }
            break;
          }
        }
      }
      for (const node of fields.values()) {
        // Array nodes were already restored above; re-reading the raw default
        // here would undo the empty-array fallback.
        if (!resetOptions.keepValues && !fieldArrays.has(node.name)) {
          const v = dirtyValues.has(node.name)
            ? dirtyValues.get(node.name)
            : getByPath(base, node.name);
          node.value.value = v;
          for (const el of node.refs) writeElementValue(el, v);
        }
        // Whatever a pending validation was checking no longer exists.
        abortValidation(node.name);
        if (!resetOptions.keepErrors) setNodeError(node, undefined);
        if (!resetOptions.keepTouched) node.isTouched.value = false;
      }
      if (!resetOptions.keepValues) {
        // Values are restored; let each hook rebuild its id list to match.
        for (const listeners of fieldArrays.values()) {
          for (const resync of listeners) resync();
        }
      }
      if (!resetOptions.keepIsSubmitted) isSubmitted.value = false;
      if (!resetOptions.keepSubmitCount) submitCount.value = 0;
      isSubmitSuccessful.value = false;
      isSubmitting.value = false;
    });
  }

  function resetField(name: string): void {
    const node = peekField(name);
    if (!node) return;
    batch(() => {
      const v = getByPath(defaultValues.peek(), name);
      node.value.value = v;
      for (const el of node.refs) writeElementValue(el, v);
      abortValidation(name);
      setNodeError(node, undefined);
      node.isTouched.value = false;
    });
  }

  function handleSubmit(
    onValid: SubmitHandler<Values>,
    onInvalid?: SubmitErrorHandler<Values>
  ) {
    return async (event?: Event): Promise<void> => {
      event?.preventDefault?.();
      isSubmitting.value = true;
      isSubmitSuccessful.value = false;
      try {
        const names = [...fields.keys()];
        const valid = await validateFields(names);
        isSubmitted.value = true;
        submitCount.value++;
        if (valid) {
          await onValid(getValues() as Values, event);
          isSubmitSuccessful.value = true;
        } else {
          if (options.shouldFocusError) focusFirstError();
          await onInvalid?.(errorsSignal.peek(), event);
        }
      } finally {
        isSubmitting.value = false;
      }
    };
  }

  function focusFirstError(): void {
    for (const node of fields.values()) {
      if (node.error.peek()) {
        focus(node.name);
        return;
      }
    }
  }

  function getFieldState(name: string): FieldState {
    const node = getField(name);
    return {
      error: node.error,
      isDirty: node.isDirty,
      isTouched: node.isTouched,
      isValidating: node.isValidating,
      invalid: computed(() => node.error.value !== undefined),
    };
  }

  /* ------------------------------------------------------------------ *
   * Derived form state
   * ------------------------------------------------------------------ */

  const errorsSignal = computed<FieldErrors<Values>>(() => {
    fieldsVersion.value;
    const out = {} as FieldErrors<Values>;
    for (const node of fields.values()) {
      const err = node.error.value;
      if (err) setByPath(out as Record<string, unknown>, node.name, err);
    }
    return out;
  });

  const dirtyFields = computed<Set<string>>(() => {
    fieldsVersion.value;
    const set = new Set<string>();
    for (const node of fields.values()) {
      if (node.isDirty.value) set.add(node.name);
    }
    return set;
  });

  const touchedFields = computed<Set<string>>(() => {
    fieldsVersion.value;
    const set = new Set<string>();
    for (const node of fields.values()) {
      if (node.isTouched.value) set.add(node.name);
    }
    return set;
  });

  const isDirtySignal = computed(() => dirtyFields.value.size > 0);
  const isValidatingSignal = computed(() => {
    fieldsVersion.value;
    for (const node of fields.values()) {
      if (node.isValidating.value) return true;
    }
    return false;
  });
  const isValidSignal = computed(() => {
    fieldsVersion.value;
    for (const node of fields.values()) {
      if (node.error.value !== undefined) return false;
    }
    return true;
  });

  const formState: FormState<Values> = {
    errors: errorsSignal,
    isDirty: isDirtySignal,
    isValid: isValidSignal,
    isValidating: isValidatingSignal,
    isSubmitting,
    isSubmitted,
    isSubmitSuccessful,
    submitCount,
    dirtyFields,
    touchedFields,
    defaultValues,
    shared: signal<{ [key: string]: any }>() as Signal,
  };

  const control: FormControl<Values> = {
    register: register as FormControl<Values>["register"],
    unregister: unregister as FormControl<Values>["unregister"],
    handleSubmit,
    values: valuesSignal,
    watch: watch as FormControl<Values>["watch"],
    getValues: getValues as FormControl<Values>["getValues"],
    setValue: setValues as FormControl<Values>["setValue"],
    setFieldValue: ((name: string, value: unknown, opts?: SetValueOptions) =>
      setFieldValue(name, value, opts)) as FormControl<Values>["setFieldValue"],
    setError: setError as FormControl<Values>["setError"],
    clearErrors: clearErrors as FormControl<Values>["clearErrors"],
    trigger: trigger as FormControl<Values>["trigger"],
    reset: reset as FormControl<Values>["reset"],
    resetField: resetField as FormControl<Values>["resetField"],
    setFocus: setFocus as FormControl<Values>["setFocus"],
    getFieldState: getFieldState as FormControl<Values>["getFieldState"],
    formState,
    get control() {
      return control;
    },
    getField,
    getExistingField: peekField,
    validateField,
    focus,
    afterChange: afterChange,
    afterBlur: afterBlur,
    _registerFieldArray: registerFieldArray,
    _replaceArray: replaceArray,
  };

  return control;
}

/* ---------------------------------------------------------------------- *
 * Helpers
 * ---------------------------------------------------------------------- */

function normaliseNames(name: string | string[] | undefined): string[] {
  if (name === undefined) return [];
  return Array.isArray(name) ? name : [name];
}

/** Flatten a nested {@link FieldErrors} tree into a `path -> error` map. */
function flattenErrors(
  errors: FieldErrors,
  prefix = "",
  out = new Map<string, FieldError>()
): Map<string, FieldError> {
  for (const [key, value] of Object.entries(errors ?? {})) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (
      value &&
      typeof value === "object" &&
      "type" in value &&
      "message" in value
    ) {
      out.set(path, value as FieldError);
    } else if (value && typeof value === "object") {
      flattenErrors(value as FieldErrors, path, out);
    }
  }
  return out;
}
