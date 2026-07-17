/**
 * `<Field>` — declarative field binding. Supports two styles:
 *
 * 1. **Render prop** — `<Field name="x">{({ field }) => <input {...field} />}</Field>`
 * 2. **Auto-binding** — `<Field name="x" as="input" type="email" />`
 *
 * The control is taken from the `control` prop or the nearest {@link FormProvider}.
 *
 * @module
 */

import type { ComponentChildren, JSX } from "preact";
import { useContext } from "preact/hooks";
import { FormControlContext } from "../core/context";
import type { FormControl } from "../core/internal-types";
import type {
  FieldPath,
  FieldState,
  FieldValues,
  FormState,
  RegisterOptions,
  RegisterReturn,
} from "../types";

export interface FieldRenderProps<Values extends FieldValues> {
  field: RegisterReturn;
  fieldState: FieldState;
  formState: FormState<Values>;
}

export interface FieldProps<
  Values extends FieldValues,
  Name extends FieldPath<Values> = FieldPath<Values>,
> {
  name: Name;
  control?: FormControl<Values>;
  rules?: RegisterOptions<Values, Name>;
  /** Element to render in auto-binding mode. Defaults to `"input"`. */
  as?: "input" | "textarea" | "select";
  /** Render prop, or children passed to the auto-bound element (e.g. options). */
  children?: ((props: FieldRenderProps<Values>) => JSX.Element) | ComponentChildren;
  [prop: string]: unknown;
}

/** Declaratively bind a field. See the module docs for the two supported styles. */
export function Field<
  Values extends FieldValues,
  Name extends FieldPath<Values> = FieldPath<Values>,
>(props: FieldProps<Values, Name>): JSX.Element {
  const { name, control: controlProp, rules, as = "input", children, ...rest } = props;
  const contextControl = useContext(FormControlContext);
  const control = (controlProp ?? contextControl) as FormControl<Values> | null;

  if (!control) {
    throw new Error("<Field> requires a `control` prop or a surrounding <FormProvider>.");
  }

  const field = control.register(name, rules);

  if (typeof children === "function") {
    return children({
      field,
      fieldState: control.getFieldState(name),
      formState: control.formState,
    });
  }

  const Tag = as as any;
  return (
    <Tag {...field} {...rest}>
      {children as ComponentChildren}
    </Tag>
  );
}
