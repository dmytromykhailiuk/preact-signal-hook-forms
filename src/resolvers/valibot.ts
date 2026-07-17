/**
 * Valibot resolver adapter.
 *
 * @example
 * ```ts
 * import { valibotResolver } from "preact-signal-hook-forms/resolvers/valibot";
 * const form = useForm({ resolver: valibotResolver(schema) });
 * ```
 *
 * @module
 */

import { getByPath, setByPath } from "../core/path";
import type { FieldErrors, FieldValues, Resolver } from "../types";

interface ValibotIssue {
  message: string;
  path?: Array<{ key: PropertyKey }>;
}

interface ValibotResult<T> {
  success: boolean;
  output: T;
  issues?: ValibotIssue[];
}

/** A Valibot schema plus its `safeParseAsync` runner. */
export interface ValibotAdapter<Values> {
  schema: unknown;
  safeParseAsync: (schema: unknown, input: unknown) => Promise<ValibotResult<Values>>;
}

/**
 * Build a {@link Resolver} from a Valibot schema.
 *
 * @param schema - The Valibot schema.
 * @param safeParseAsync - Valibot's `safeParseAsync` function (passed in to
 *   avoid a hard dependency on the `valibot` package).
 */
export function valibotResolver<Values extends FieldValues>(
  schema: unknown,
  safeParseAsync: (schema: unknown, input: unknown) => Promise<ValibotResult<Values>>,
): Resolver<Values> {
  return async (values) => {
    const result = await safeParseAsync(schema, values);
    if (result.success) {
      return { values: result.output, errors: {} };
    }
    const errors = {} as FieldErrors<Values>;
    for (const issue of result.issues ?? []) {
      const path = (issue.path ?? []).map((segment) => String(segment.key)).join(".");
      if (path && !getByPath(errors, path)) {
        setByPath(errors as Record<string, unknown>, path, {
          type: "validation",
          message: issue.message,
        });
      }
    }
    return { values: {}, errors };
  };
}
