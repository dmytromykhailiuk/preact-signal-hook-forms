/**
 * `<Form>` — optional `<form>` wrapper that wires up `handleSubmit` and shares
 * the control via context.
 *
 * @module
 */

import type { ComponentChildren, JSX } from "preact";
import { FormControlContext } from "../core/context";
import type { FormControl } from "../core/internal-types";
import type { FieldValues, SubmitErrorHandler, SubmitHandler } from "../types";

export interface FormProps<Values extends FieldValues>
  extends Omit<JSX.HTMLAttributes<HTMLFormElement>, "onSubmit" | "onInvalid"> {
  control: FormControl<Values>;
  onSubmit?: SubmitHandler<Values>;
  onInvalid?: SubmitErrorHandler<Values>;
  children?: ComponentChildren;
}

/**
 * Render a `<form>` whose `onSubmit` runs validation and calls `onSubmit` with
 * typed values. Descendants can read the control through `useFormContext`.
 */
export function Form<Values extends FieldValues>({
  control,
  onSubmit,
  onInvalid,
  children,
  ...rest
}: FormProps<Values>): JSX.Element {
  const submit = control.handleSubmit(onSubmit ?? (() => undefined), onInvalid);
  return (
    <FormControlContext.Provider value={control as unknown as FormControl<FieldValues>}>
      <form onSubmit={submit} noValidate {...rest}>
        {children}
      </form>
    </FormControlContext.Provider>
  );
}
