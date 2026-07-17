/**
 * `useForm` — the primary entry point. Creates a stable {@link FormControl}
 * for the lifetime of the component.
 *
 * @module
 */

import { useMemo, useRef } from "preact/hooks";
import { createFormControl } from "../core/createFormControl";
import type { FormControl } from "../core/internal-types";
import type { FieldValues, UseFormOptions } from "../types";

/**
 * Create a signal-backed form controller.
 *
 * The returned object is stable across renders, so the component body runs
 * once and every subsequent update flows through signals straight to the DOM.
 *
 * @typeParam Values - Shape of the form values.
 * @param options - Form configuration (default values, validation mode, resolver…).
 *
 * @example
 * ```tsx
 * const form = useForm<{ email: string }>({ defaultValues: { email: "" } });
 * const onSubmit = form.handleSubmit((values) => console.log(values));
 * return (
 *   <form onSubmit={onSubmit}>
 *     <input {...form.register("email", { required: "Required" })} />
 *     <span>{form.formState.errors.value.email?.message}</span>
 *   </form>
 * );
 * ```
 */
export function useForm<Values extends FieldValues = FieldValues>(
  options: UseFormOptions<Values> = {},
): FormControl<Values> {
  // Keep the very first options object; subsequent changes are ignored, matching
  // react-hook-form's semantics.
  const optionsRef = useRef(options);
  return useMemo(() => createFormControl<Values>(optionsRef.current), []);
}
