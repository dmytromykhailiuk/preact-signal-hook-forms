import { describe, expect, it } from "vitest";
import { createFormControl } from "../src/core/createFormControl";
import type { FieldValues } from "../src/types";

type Values = { email: string };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const setup = (extra: Partial<Record<string, unknown>> = {}) => {
  const form = createFormControl<Values>({
    delayError: 40,
    defaultValues: { email: "" },
    ...(extra as FieldValues),
  });
  form.register("email", { required: "Required" });
  return form;
};

describe("delayError", () => {
  it("holds a new error back for the configured delay", async () => {
    const form = setup();

    await form.trigger("email");
    // Validation failed, but the error is not visible yet.
    expect(form.getFieldState("email").error.value).toBeUndefined();

    await wait(60);
    expect(form.getFieldState("email").error.value?.message).toBe("Required");
  });

  it("never shows the error if the field becomes valid within the delay", async () => {
    const form = setup();

    await form.trigger("email");
    form.setFieldValue("email", "a@b.co");
    await form.trigger("email");

    await wait(60);
    expect(form.getFieldState("email").error.value).toBeUndefined();
  });

  it("clears a visible error instantly, without waiting", async () => {
    const form = setup();
    await form.trigger("email");
    await wait(60);
    expect(form.getFieldState("email").error.value).toBeDefined();

    form.setFieldValue("email", "a@b.co");
    await form.trigger("email");
    // No wait: the clear must be synchronous with validation finishing.
    expect(form.getFieldState("email").error.value).toBeUndefined();
  });

  it("updates an already-visible error without re-delaying", async () => {
    const form = setup();
    await form.trigger("email");
    await wait(60);
    expect(form.getFieldState("email").error.value?.message).toBe("Required");

    // Still invalid, but now against a different rule outcome.
    form.register("email", { required: "Still required" });
    await form.trigger("email");
    expect(form.getFieldState("email").error.value?.message).toBe("Still required");
  });

  it("clearErrors cancels a pending delayed error", async () => {
    const form = setup();
    await form.trigger("email");
    form.clearErrors("email");

    await wait(60);
    expect(form.getFieldState("email").error.value).toBeUndefined();
  });

  it("setError shows immediately, bypassing the delay", () => {
    const form = setup();
    form.setError("email", { type: "manual", message: "Now" });
    expect(form.getFieldState("email").error.value?.message).toBe("Now");
  });

  it("applies to resolver errors too", async () => {
    const form = createFormControl<Values>({
      delayError: 40,
      defaultValues: { email: "" },
      resolver: (values) => ({
        values,
        errors: values.email ? {} : { email: { type: "custom", message: "From resolver" } },
      }),
    });
    form.register("email");

    await form.trigger("email");
    expect(form.getFieldState("email").error.value).toBeUndefined();

    await wait(60);
    expect(form.getFieldState("email").error.value?.message).toBe("From resolver");
  });

  it("without delayError errors still surface synchronously", async () => {
    const form = createFormControl<Values>({ defaultValues: { email: "" } });
    form.register("email", { required: "Required" });
    await form.trigger("email");
    expect(form.getFieldState("email").error.value?.message).toBe("Required");
  });
});
