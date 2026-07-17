/**
 * Preact context used by {@link FormProvider} / `useFormContext` to share a
 * {@link FormControl} with deeply nested fields.
 *
 * @module
 */

import { createContext } from "preact";
import type { FieldValues } from "../types";
import type { FormControl } from "./internal-types";

export const FormControlContext = createContext<FormControl<FieldValues> | null>(null);
