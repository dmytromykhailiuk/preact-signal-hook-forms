/**
 * Yup resolver adapter.
 *
 * @example
 * ```ts
 * import { yupResolver } from "preact-signal-hook-forms/resolvers/yup";
 * const form = useForm({ resolver: yupResolver(schema) });
 * ```
 *
 * @module
 */

import { getByPath, setByPath } from "../core/path";
import type { FieldErrors, FieldValues, Resolver } from "../types";

interface YupValidationError {
  inner: Array<{ path?: string; message: string; type?: string }>;
  path?: string;
  message: string;
  type?: string;
}

interface YupLike<T> {
  validate(value: unknown, options: { abortEarly: boolean }): Promise<T>;
}

function isValidationError(error: unknown): error is YupValidationError {
  return (
    typeof error === "object" &&
    error !== null &&
    "inner" in error &&
    Array.isArray((error as YupValidationError).inner)
  );
}

/** Build a {@link Resolver} from a Yup schema. */
export function yupResolver<Values extends FieldValues>(schema: YupLike<Values>): Resolver<Values> {
  return async (values) => {
    try {
      const result = await schema.validate(values, { abortEarly: false });
      return { values: result, errors: {} };
    } catch (error) {
      if (!isValidationError(error)) throw error;
      const errors = {} as FieldErrors<Values>;
      for (const issue of error.inner) {
        const path = issue.path ?? "";
        if (path && !getByPath(errors, path)) {
          setByPath(errors as Record<string, unknown>, path, {
            type: issue.type ?? "validation",
            message: issue.message,
          });
        }
      }
      return { values: {}, errors };
    }
  };
}
