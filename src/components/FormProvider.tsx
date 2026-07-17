/**
 * `<FormProvider>` — share a {@link FormControl} with nested components via
 * context so they can call `useFormContext()`.
 *
 * @module
 */

import type { ComponentChildren } from "preact";
import { FormControlContext } from "../core/context";
import type { FormControl } from "../core/internal-types";
import type { FieldValues } from "../types";

export interface FormProviderProps<Values extends FieldValues> {
  control: FormControl<Values>;
  children: ComponentChildren;
}

/** Provide `control` to descendants. */
export function FormProvider<Values extends FieldValues>(
  props: FormProviderProps<Values>,
): ReturnType<typeof FormControlContext.Provider> {
  return (
    <FormControlContext.Provider value={props.control as unknown as FormControl<FieldValues>}>
      {props.children}
    </FormControlContext.Provider>
  );
}
