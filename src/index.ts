/**
 * preact-signal-hook-forms — performant, fully-typed forms for Preact,
 * built entirely on `@preact/signals`. Signal-first, zero re-render.
 *
 * @packageDocumentation
 */

// Core
export { createFormControl } from "./core/createFormControl";
export type { FieldNode, FormControl } from "./core/internal-types";
export { FormControlContext } from "./core/context";

// Hooks
export { useForm } from "./hooks/useForm";
export { useFormContext } from "./hooks/useFormContext";
export { useWatch } from "./hooks/useWatch";
export { useFormState } from "./hooks/useFormState";
export { useController } from "./hooks/useController";
export type {
  ControllerField,
  UseControllerProps,
  UseControllerReturn,
} from "./hooks/useController";
export { useFieldArray } from "./hooks/useFieldArray";
export type {
  UseFieldArrayProps,
  UseFieldArrayReturn,
} from "./hooks/useFieldArray";

// Components
export { FormProvider } from "./components/FormProvider";
export type { FormProviderProps } from "./components/FormProvider";
export { Form } from "./components/Form";
export type { FormProps } from "./components/Form";
export { Field } from "./components/Field";
export type { FieldProps, FieldRenderProps } from "./components/Field";
export { Controller } from "./components/Controller";
export type {
  ControllerProps,
  ControllerRenderProps,
} from "./components/Controller";

// Types
export type {
  ArrayPath,
  FieldArrayPath,
  FieldElement,
  FieldError,
  FieldErrors,
  FieldPath,
  FieldPathValue,
  FieldState,
  FieldValues,
  FormState,
  Path,
  PathValue,
  ReValidateMode,
  RegisterOptions,
  RegisterReturn,
  Resolver,
  ResolverResult,
  ResetOptions,
  SetValueOptions,
  SubmitErrorHandler,
  SubmitHandler,
  UseFormOptions,
  ValidationMode,
  ValidationRule,
  Validator,
} from "./types";
