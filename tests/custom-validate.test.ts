/**
 * Custom `validate` rules exercised through the public control API.
 * `validate.test.ts` covers the rule engine itself; this covers the wiring.
 */
import { describe, expect, it } from "vitest";
import { createFormControl } from "../src/core/createFormControl";

type Values = { email: string; password: string; confirm: string; username: string };

describe("custom validate via register", () => {
  it("treats a returned string as the error message and true as valid", async () => {
    const form = createFormControl<Values>({ defaultValues: { email: "nope" } as any });
    form.register("email", {
      validate: (value) => (String(value).includes("@") ? true : "Enter a valid email"),
    });

    await form.trigger("email");
    expect(form.getFieldState("email").error.value).toEqual({
      type: "validate",
      message: "Enter a valid email",
    });

    form.setFieldValue("email", "a@b.co");
    await form.trigger("email");
    expect(form.getFieldState("email").error.value).toBeUndefined();
  });

  it("awaits async validators", async () => {
    const form = createFormControl<Values>({ defaultValues: { username: "taken" } as any });
    form.register("username", {
      validate: async (v) => {
        await new Promise((r) => setTimeout(r, 5));
        return v === "taken" ? "Already taken" : true;
      },
    });

    expect(await form.trigger("username")).toBe(false);
    expect(form.getFieldState("username").error.value?.message).toBe("Already taken");
  });

  it("passes the whole model as the second argument for cross-field checks", async () => {
    const form = createFormControl<Values>({
      defaultValues: { password: "secret", confirm: "typo" } as any,
    });
    form.register("password");
    form.register("confirm", {
      validate: (value, values) => value === values.password || "Passwords do not match",
    });

    await form.trigger("confirm");
    expect(form.getFieldState("confirm").error.value?.message).toBe("Passwords do not match");

    form.setFieldValue("confirm", "secret");
    await form.trigger("confirm");
    expect(form.getFieldState("confirm").error.value).toBeUndefined();
  });

  it("re-validates a dependent field through `deps`", async () => {
    const form = createFormControl<Values>({
      mode: "onChange",
      defaultValues: { password: "secret", confirm: "secret" } as any,
    });
    form.register("password", { deps: "confirm" });
    form.register("confirm", {
      validate: (value, values) => value === values.password || "Passwords do not match",
    });

    await form.trigger("confirm");
    expect(form.getFieldState("confirm").error.value).toBeUndefined();

    form.setFieldValue("password", "changed", { shouldValidate: true });
    await new Promise((r) => setTimeout(r, 20));
    expect(form.getFieldState("confirm").error.value?.message).toBe("Passwords do not match");
  });

  it("is bypassed entirely when a resolver is configured", async () => {
    const form = createFormControl<Values>({
      defaultValues: { email: "nope" } as any,
      resolver: (values) => ({ values, errors: {} }),
    });
    form.register("email", { validate: () => "this never runs" });

    await form.trigger("email");
    expect(form.getFieldState("email").error.value).toBeUndefined();
  });
});
