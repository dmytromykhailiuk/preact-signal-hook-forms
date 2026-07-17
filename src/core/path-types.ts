/**
 * Typed dot-path helpers, modelled after react-hook-form's `Path` / `PathValue`.
 *
 * These types let `register`, `watch`, `setValue`, etc. autocomplete and
 * type-check nested field names such as `"user.address.city"` or
 * `"items.0.name"`.
 *
 * @module
 */

/** Values treated as leaves — we never descend into them. */
export type BrowserNativeObject = Date | FileList | File | Blob;

/** Primitive leaf values. */
export type Primitive = string | number | boolean | bigint | symbol | null | undefined;

/** Recursion-depth budget so self-referential types don't blow up the compiler. */
type Depth = [never, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** `true` when `T` is a leaf we should not descend into. */
type IsLeaf<T> = T extends Primitive | BrowserNativeObject ? true : false;

/**
 * All dot-paths through `T`, including intermediate object paths and array
 * indices (`${number}`).
 *
 * @example
 * type P = Path<{ a: { b: string }; list: { id: number }[] }>;
 * // "a" | "a.b" | "list" | `list.${number}` | `list.${number}.id`
 */
export type Path<T, D extends number = 8> = [D] extends [never]
  ? never
  : T extends BrowserNativeObject
    ? never
    : T extends ReadonlyArray<infer V>
      ? IsLeaf<V> extends true
        ? `${number}`
        : `${number}` | `${number}.${Path<V, Depth[D]>}`
      : T extends object
        ? {
            [K in keyof T & (string | number)]: IsLeaf<T[K]> extends true
              ? `${K}`
              : `${K}` | `${K}.${Path<T[K], Depth[D]>}`;
          }[keyof T & (string | number)]
        : never;

/** Dot-paths that resolve to array values (useful for `useFieldArray`). */
export type ArrayPath<T, D extends number = 8> = [D] extends [never]
  ? never
  : T extends BrowserNativeObject
    ? never
    : T extends ReadonlyArray<infer V>
      ? IsLeaf<V> extends true
        ? never
        : `${number}` | `${number}.${ArrayPath<V, Depth[D]>}`
      : T extends object
        ? {
            [K in keyof T & (string | number)]: T[K] extends ReadonlyArray<infer U>
              ? IsLeaf<U> extends true
                ? never
                : `${K}` | `${K}.${ArrayPath<T[K], Depth[D]>}`
              : IsLeaf<T[K]> extends true
                ? never
                : `${K}.${ArrayPath<T[K], Depth[D]>}`;
          }[keyof T & (string | number)]
        : never;

/**
 * The value located at dot-path `P` inside `T`.
 *
 * @example
 * type V = PathValue<{ a: { b: number } }, "a.b">; // number
 */
export type PathValue<T, P extends string> = P extends `${infer K}.${infer Rest}`
  ? K extends `${number}`
    ? T extends ReadonlyArray<infer V>
      ? PathValue<V, Rest>
      : undefined
    : K extends keyof T
      ? PathValue<T[K], Rest>
      : undefined
  : P extends `${number}`
    ? T extends ReadonlyArray<infer V>
      ? V
      : undefined
    : P extends keyof T
      ? T[P]
      : undefined;
