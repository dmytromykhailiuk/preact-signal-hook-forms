/**
 * `useFieldArray` — manage a dynamic list of fields with stable ids.
 *
 * The returned object is created **once** per `(control, name)` and never
 * re-created. `fields` is a {@link ReadonlySignal}, so it can be iterated with
 * the built-in `<For>` component from `@preact/signals/utils` and structural
 * changes update the DOM without re-rendering the host component:
 *
 * ```tsx
 * import { For } from "@preact/signals/utils";
 *
 * const { fields, append, remove } = useFieldArray({ control, name: "items" });
 * return (
 *   <For each={fields} getKey={(f) => f.id}>
 *     {(item, i) => <input {...control.register(`items.${i}.name`)} />}
 *   </For>
 * );
 * ```
 *
 * @module
 */

import { type ReadonlySignal, computed, signal } from "@preact/signals";
import { useEffect, useMemo } from "preact/hooks";
import type { FormControl } from "../core/internal-types";
import { deepClone } from "../core/path";
import type { FieldArrayPath, FieldValues } from "../types";

let idCounter = 0;
const makeId = (): string => `field-${idCounter++}`;

export interface UseFieldArrayProps<Values extends FieldValues> {
  control: FormControl<Values>;
  name: FieldArrayPath<Values>;
}

export interface UseFieldArrayReturn<Item = any> {
  /**
   * Reactive list of items, each with a stable `id`. Recomputes only on
   * structural changes (append/remove/move/…), not on individual value edits.
   * Iterate it with `<For each={fields}>` or `fields.value.map(...)`.
   */
  fields: ReadonlySignal<Array<Item & { id: string }>>;
  append: (value: Item | Item[]) => void;
  prepend: (value: Item | Item[]) => void;
  insert: (index: number, value: Item | Item[]) => void;
  remove: (index?: number | number[]) => void;
  swap: (indexA: number, indexB: number) => void;
  move: (from: number, to: number) => void;
  replace: (values: Item[]) => void;
  update: (index: number, value: Item) => void;
  /**
   * Drop every item, leaving an empty array — including anything added via
   * `append`. Unlike `remove`, this ignores the
   * defaults entirely; use `control.reset()` to go back to them instead.
   */
  clear: () => void;
}

/**
 * Manage an array field. See the module docs for the `<For>` usage pattern.
 */
export function useFieldArray<Values extends FieldValues, Item = any>(
  props: UseFieldArrayProps<Values>,
): UseFieldArrayReturn<Item> {
  const { control, name } = props;

  const { api, dispose } = useMemo(() => {
    const nameStr = name as unknown as string;
    control.getField(nameStr);

    const initial = (control.getValues(nameStr as any) as unknown[]) ?? [];
    const idsSignal = signal(initial.map(() => makeId()));

    const readArray = (): Item[] => {
      const arr = control.getValues(nameStr as any) as Item[] | undefined;
      return Array.isArray(arr) ? deepClone(arr) : [];
    };

    const commit = (next: Item[], ids: string[]): void => {
      control._replaceArray(nameStr, next as unknown[]);
      idsSignal.value = ids;
    };

    const toItems = (value: Item | Item[]): Item[] => (Array.isArray(value) ? value : [value]);

    // Recomputes only when `idsSignal` (structure) changes; values are peeked.
    const fields = computed<Array<Item & { id: string }>>(() => {
      const ids = idsSignal.value;
      const snapshot = readArray();
      return ids.map((id, index) => ({
        id,
        ...(snapshot[index] ?? ({} as Item)),
      })) as Array<Item & { id: string }>;
    });

    // `reset` restores the array's value itself, then calls this to rebuild the
    // ids so `<For>` drops the rows of any item the defaults no longer hold.
    // Ids are minted fresh because reset also discards the child field nodes.
    const dispose = control._registerFieldArray(nameStr, () => {
      idsSignal.value = readArray().map(makeId);
    });

    const api: UseFieldArrayReturn<Item> = {
      fields,
      append: (value) => {
        const items = toItems(value);
        commit([...readArray(), ...items], [...idsSignal.peek(), ...items.map(makeId)]);
      },
      prepend: (value) => {
        const items = toItems(value);
        commit([...items, ...readArray()], [...items.map(makeId), ...idsSignal.peek()]);
      },
      insert: (index, value) => {
        const items = toItems(value);
        const arr = readArray();
        const ids = [...idsSignal.peek()];
        arr.splice(index, 0, ...items);
        ids.splice(index, 0, ...items.map(makeId));
        commit(arr, ids);
      },
      remove: (index) => {
        if (index === undefined) {
          commit([], []);
          return;
        }
        const arr = readArray();
        const ids = [...idsSignal.peek()];
        const indices = (Array.isArray(index) ? index : [index]).sort((a, b) => b - a);
        for (const i of indices) {
          arr.splice(i, 1);
          ids.splice(i, 1);
        }
        commit(arr, ids);
      },
      swap: (a, b) => {
        const arr = readArray();
        const ids = [...idsSignal.peek()];
        [arr[a], arr[b]] = [arr[b] as Item, arr[a] as Item];
        [ids[a], ids[b]] = [ids[b] as string, ids[a] as string];
        commit(arr, ids);
      },
      move: (from, to) => {
        const arr = readArray();
        const ids = [...idsSignal.peek()];
        arr.splice(to, 0, ...arr.splice(from, 1));
        ids.splice(to, 0, ...ids.splice(from, 1));
        commit(arr, ids);
      },
      replace: (values) => {
        commit(deepClone(values), values.map(makeId));
      },
      update: (index, value) => {
        const arr = readArray();
        arr[index] = value;
        commit(arr, [...idsSignal.peek()]);
      },
      clear: () => {
        commit([], []);
      },
    };

    return { api, dispose };
  }, [control, name]);

  useEffect(() => dispose, [dispose]);

  return api;
}
