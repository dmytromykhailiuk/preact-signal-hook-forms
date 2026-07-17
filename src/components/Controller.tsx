/**
 * `<Controller>` — react-hook-form-compatible wrapper for controlled inputs
 * that cannot bind a signal directly (e.g. third-party UI kits).
 *
 * @module
 */

import type { JSX } from "preact";
import type { FormControl } from "../core/internal-types";
import { type ControllerField, useController } from "../hooks/useController";
import type {
  FieldPath,
  FieldPathValue,
  FieldState,
  FieldValues,
  FormState,
  RegisterOptions,
} from "../types";

export interface ControllerRenderProps<Values extends FieldValues, Name extends FieldPath<Values>> {
  field: ControllerField<FieldPathValue<Values, Name>>;
  fieldState: FieldState;
  formState: FormState<Values>;
}

export interface ControllerProps<
  Values extends FieldValues,
  Name extends FieldPath<Values> = FieldPath<Values>,
> {
  control: FormControl<Values>;
  name: Name;
  rules?: RegisterOptions<Values, Name>;
  defaultValue?: FieldPathValue<Values, Name>;
  render: (props: ControllerRenderProps<Values, Name>) => JSX.Element;
}

/**
 * Bind a controlled component to a form field via a render prop.
 *
 * @example
 * ```tsx
 * <Controller
 *   control={form.control}
 *   name="color"
 *   render={({ field }) => <ColorPicker value={field.value} onChange={field.onChange} />}
 * />
 * ```
 */
export function Controller<
  Values extends FieldValues,
  Name extends FieldPath<Values> = FieldPath<Values>,
>(props: ControllerProps<Values, Name>): JSX.Element {
  const { field, fieldState } = useController<Values, Name>({
    control: props.control,
    name: props.name,
    rules: props.rules,
    defaultValue: props.defaultValue,
  });
  return props.render({ field, fieldState, formState: props.control.formState });
}
