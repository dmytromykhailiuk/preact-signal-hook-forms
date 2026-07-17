/**
 * Runtime helpers for reading and writing nested values by dot-path
 * (e.g. `"user.address.city"`, `"items.0.name"`).
 *
 * @module
 */

/** Split a dot-path into individual segments. */
export function toPathSegments(path: string): string[] {
  // Support both `a.b.0` and `a[0].b` notations.
  return path
    .replace(/\[(\w+)\]/g, ".$1")
    .split(".")
    .filter((segment) => segment.length > 0);
}

/** Whether a segment represents an array index. */
function isIndex(segment: string): boolean {
  return /^\d+$/.test(segment);
}

/**
 * Read the value at `path` inside `obj`. Returns `undefined` when any
 * intermediate segment is missing.
 */
export function getByPath(obj: unknown, path: string): unknown {
  if (!path) return obj;
  const segments = toPathSegments(path);
  let current: any = obj;
  for (const segment of segments) {
    if (current == null) return undefined;
    current = current[segment];
  }
  return current;
}

/**
 * Immutably-ish set `value` at `path` inside `obj`, creating intermediate
 * objects/arrays as needed. Mutates and returns `obj` (or a fresh root when
 * `obj` is nullish).
 */
export function setByPath<T>(obj: T, path: string, value: unknown): T {
  const segments = toPathSegments(path);
  if (segments.length === 0) return obj;

  const root: any = obj == null ? (isIndex(segments[0]!) ? [] : {}) : obj;
  let current: any = root;

  for (let i = 0; i < segments.length - 1; i++) {
    const segment = segments[i]!;
    const nextSegment = segments[i + 1]!;
    const existing = current[segment];
    if (existing == null || typeof existing !== "object") {
      current[segment] = isIndex(nextSegment) ? [] : {};
    }
    current = current[segment];
  }

  current[segments[segments.length - 1]!] = value;
  return root;
}

/** Remove the value at `path`, pruning empty parents is intentionally avoided. */
export function unsetByPath<T>(obj: T, path: string): T {
  const segments = toPathSegments(path);
  if (segments.length === 0 || obj == null) return obj;

  let current: any = obj;
  for (let i = 0; i < segments.length - 1; i++) {
    const segment = segments[i]!;
    if (current[segment] == null || typeof current[segment] !== "object") {
      return obj;
    }
    current = current[segment];
  }

  const last = segments[segments.length - 1]!;
  if (Array.isArray(current) && isIndex(last)) {
    current.splice(Number(last), 1);
  } else {
    delete current[last];
  }
  return obj;
}

/** Deep clone that preserves Date/File/FileList and arrays. */
export function deepClone<T>(value: T): T {
  if (value == null || typeof value !== "object") return value;
  if (value instanceof Date) return new Date(value.getTime()) as unknown as T;
  // Files, Blobs, FileLists and other native objects are passed by reference.
  if (typeof File !== "undefined" && (value instanceof File || value instanceof Blob)) {
    return value;
  }
  if (typeof FileList !== "undefined" && value instanceof FileList) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepClone(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>)) {
    out[key] = deepClone((value as Record<string, unknown>)[key]);
  }
  return out as T;
}

/** Structural equality used to compute dirtiness. */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a == null || b == null) return a === b;
  if (typeof a !== "object" || typeof b !== "object") return false;

  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }

  const aIsArray = Array.isArray(a);
  const bIsArray = Array.isArray(b);
  if (aIsArray !== bIsArray) return false;

  if (aIsArray && bIsArray) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }

  const aKeys = Object.keys(a as Record<string, unknown>);
  const bKeys = Object.keys(b as Record<string, unknown>);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (!deepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) {
      return false;
    }
  }
  return true;
}
