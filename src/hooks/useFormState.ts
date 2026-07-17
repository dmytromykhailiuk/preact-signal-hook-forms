/**
 * `useFormState` — read a form's reactive {@link FormState}.
 *
 * @module
 */

import type { FormControl } from "../core/internal-types";
import type { FieldValues, FormState } from "../types";

/**
 * Return the reactive {@link FormState} of a form. Every property is a signal,
 * so it can be rendered directly (`{formState.isSubmitting}`).
 */
export function useFormState<Values extends FieldValues>(props: {
  control: FormControl<Values>;
}): FormState<Values> {
  return props.control.formState;
}
