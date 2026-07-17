/**
 * `useWatch` — subscribe to a field (or the whole form) as a reactive signal.
 *
 * @module
 */

import type { ReadonlySignal } from "@preact/signals";
import type { FormControl } from "../core/internal-types";
import type { FieldPath, FieldPathValue, FieldValues } from "../types";

interface UseWatchProps<Values extends FieldValues> {
  control: FormControl<Values>;
  name?: FieldPath<Values>;
}

/**
 * Return a {@link ReadonlySignal} of a watched value. Because it is a signal,
 * dropping it into JSX (`{value}`) updates the DOM without re-rendering.
 *
 * @example
 * const first = useWatch({ control, name: "firstName" });
 * return <p>Hello {first}</p>;
 */
export function useWatch<Values extends FieldValues>(
  props: UseWatchProps<Values> & { name: FieldPath<Values> },
): ReadonlySignal<FieldPathValue<Values, FieldPath<Values>>>;
export function useWatch<Values extends FieldValues>(
  props: UseWatchProps<Values>,
): ReadonlySignal<Values>;
export function useWatch<Values extends FieldValues>(
  props: UseWatchProps<Values>,
): ReadonlySignal<any> {
  return props.name === undefined ? props.control.watch() : props.control.watch(props.name);
}
