/**
 * Access the {@link FormControl} provided by an ancestor {@link FormProvider}.
 *
 * @module
 */

import { useContext } from "preact/hooks";
import { FormControlContext } from "../core/context";
import type { FormControl } from "../core/internal-types";
import type { FieldValues } from "../types";

/**
 * Read the nearest form controller from context.
 *
 * @throws If no {@link FormProvider} is present above the caller.
 */
export function useFormContext<Values extends FieldValues = FieldValues>(): FormControl<Values> {
  const control = useContext(FormControlContext);
  if (!control) {
    throw new Error(
      "useFormContext must be used within a <FormProvider>. Did you forget to wrap your form?",
    );
  }
  return control as unknown as FormControl<Values>;
}
