/**
 * Zod resolver adapter.
 *
 * @example
 * ```ts
 * import { zodResolver } from "preact-signal-hook-forms/resolvers/zod";
 * const form = useForm({ resolver: zodResolver(schema) });
 * ```
 *
 * @module
 */

import { getByPath, setByPath } from "../core/path";
import type { FieldErrors, FieldValues, Resolver } from "../types";

/** Minimal structural type for a Zod schema (avoids a hard dependency). */
interface ZodLike<T> {
  safeParseAsync(
    data: unknown,
  ): Promise<{ success: true; data: T } | { success: false; error: { issues: ZodIssue[] } }>;
}

interface ZodIssue {
  path: (string | number)[];
  message: string;
  code: string;
}

/** Build a {@link Resolver} from a Zod schema. */
export function zodResolver<Values extends FieldValues>(schema: ZodLike<Values>): Resolver<Values> {
  return async (values) => {
    const result = await schema.safeParseAsync(values);
    if (result.success) {
      return { values: result.data, errors: {} };
    }
    const errors = {} as FieldErrors<Values>;
    for (const issue of result.error.issues) {
      const path = issue.path.join(".");
      if (path && !getByPath(errors, path)) {
        setByPath(errors as Record<string, unknown>, path, {
          type: issue.code,
          message: issue.message,
        });
      }
    }
    return { values: {}, errors };
  };
}
