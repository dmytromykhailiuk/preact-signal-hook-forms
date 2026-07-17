/**
 * `useController` — bind a controlled component to a form field. `field.value`
 * is exposed as a {@link ReadonlySignal}, so it stays signal-first: bind it
 * directly (`value={field.value}`) or read `field.value.value` — the host
 * component does not re-render on value change.
 *
 * @module
 */

import type { ReadonlySignal } from "@preact/signals";
import { useMemo } from "preact/hooks";
import type { FormControl } from "../core/internal-types";
import type {
  FieldElement,
  FieldPath,
  FieldPathValue,
  FieldState,
  FieldValues,
  RegisterOptions,
} from "../types";

export interface UseControllerProps<
  Values extends FieldValues,
  Name extends FieldPath<Values> = FieldPath<Values>,
> {
  control: FormControl<Values>;
  name: Name;
  rules?: RegisterOptions<Values, Name>;
  defaultValue?: FieldPathValue<Values, Name>;
}

export interface ControllerField<Value> {
  name: string;
  value: ReadonlySignal<Value>;
  onChange: (value: Value | Event) => void;
  onBlur: () => void;
  ref: (element: FieldElement | null) => void;
}

export interface UseControllerReturn<Value> {
  field: ControllerField<Value>;
  fieldState: FieldState;
}

/**
 * Connect a controlled component to a form field.
 *
 * @remarks
 * `field.value` is a {@link ReadonlySignal}: binding it (`value={field.value}`)
 * or rendering it updates the DOM without re-rendering the host component,
 * keeping the controlled path consistent with `register`.
 */
export function useController<
  Values extends FieldValues,
  Name extends FieldPath<Values> = FieldPath<Values>,
>(props: UseControllerProps<Values, Name>): UseControllerReturn<FieldPathValue<Values, Name>> {
  const { control, name, rules, defaultValue } = props;

  const node = useMemo(() => {
    const n = control.getField(name);
    if (rules) n.rules = rules as unknown as RegisterOptions;
    if (defaultValue !== undefined && n.value.peek() === undefined) {
      n.value.value = defaultValue;
    }
    return n;
  }, [control, name]);

  const field = useMemo<ControllerField<FieldPathValue<Values, Name>>>(() => {
    let attached: FieldElement | null = null;
    return {
      name,
      value: node.value as ReadonlySignal<FieldPathValue<Values, Name>>,
      onChange: (next) => {
        const resolved =
          next != null && typeof next === "object" && "target" in next
            ? (next as unknown as { target: { value: unknown } }).target.value
            : next;
        control.setFieldValue(name, resolved as FieldPathValue<Values, Name>, {
          shouldDirty: true,
        });
        // Same validate-on-change semantics as register().
        control.afterChange(name);
      },
      onBlur: () => control.afterBlur(name),
      ref: (el) => {
        // Preact calls the ref with `null` on unmount / element change.
        if (attached) node.refs.delete(attached);
        attached = el;
        if (el) node.refs.add(el);
      },
    };
  }, [control, name, node]);

  const fieldState = useMemo(() => control.getFieldState(name), [control, name]);

  return { field, fieldState };
}
