import { describe, expect, it, vi } from "vitest";
import { createFormControl } from "../src/core/createFormControl";

interface Values {
  email: string;
  age: number;
  nested: { city: string };
}

const make = (opts = {}) =>
  createFormControl<Values>({
    defaultValues: { email: "", age: 0, nested: { city: "" } },
    ...opts,
  });

describe("createFormControl", () => {
  it("registers fields and reports default values", () => {
    const form = make();
    form.register("email");
    expect(form.getValues("email")).toBe("");
    expect(form.getValues().nested.city).toBe("");
  });

  it("setFieldValue updates the value signal and getValues", () => {
    const form = make();
    form.register("email");
    form.setFieldValue("email", "a@b.co");
    expect(form.getValues("email")).toBe("a@b.co");
    expect(form.getValues().email).toBe("a@b.co");
  });

  it("watch returns a reactive signal", () => {
    const form = make();
    const email = form.watch("email");
    expect(email.value).toBe("");
    form.setFieldValue("email", "hi");
    expect(email.value).toBe("hi");
  });

  it("tracks dirty state", () => {
    const form = make();
    const state = form.getFieldState("email");
    expect(state.isDirty.value).toBe(false);
    form.setFieldValue("email", "changed", { shouldDirty: true });
    expect(state.isDirty.value).toBe(true);
    expect(form.formState.isDirty.value).toBe(true);
    form.setFieldValue("email", "");
    expect(state.isDirty.value).toBe(false);
  });

  it("validates and surfaces errors on submit", async () => {
    const form = make();
    form.register("email", { required: "Email required" });
    const onValid = vi.fn();
    const onInvalid = vi.fn();
    await form.handleSubmit(onValid, onInvalid)();
    expect(onValid).not.toHaveBeenCalled();
    expect(onInvalid).toHaveBeenCalled();
    expect(form.getFieldState("email").error.value).toMatchObject({
      type: "required",
      message: "Email required",
    });
    expect(form.formState.isValid.value).toBe(false);

    form.setFieldValue("email", "x@y.z");
    await form.trigger("email");
    expect(form.getFieldState("email").error.value).toBeUndefined();

    await form.handleSubmit(onValid, onInvalid)();
    expect(onValid).toHaveBeenCalledWith(expect.objectContaining({ email: "x@y.z" }), undefined);
    expect(form.formState.isSubmitSuccessful.value).toBe(true);
    expect(form.formState.submitCount.value).toBe(2);
  });

  it("setError / clearErrors", () => {
    const form = make();
    form.register("email");
    form.setError("email", { type: "manual", message: "nope" });
    expect(form.getFieldState("email").error.value?.message).toBe("nope");
    form.clearErrors("email");
    expect(form.getFieldState("email").error.value).toBeUndefined();
  });

  it("reset restores defaults and clears state", () => {
    const form = make();
    form.register("email", { required: true });
    form.setFieldValue("email", "dirty", { shouldTouch: true });
    form.setError("email", { type: "x" });
    form.reset();
    expect(form.getValues("email")).toBe("");
    expect(form.getFieldState("email").error.value).toBeUndefined();
    expect(form.getFieldState("email").isTouched.value).toBe(false);
  });

  it("reset with new values sets new defaults", () => {
    const form = make();
    form.register("email");
    form.reset({ email: "seed", age: 5, nested: { city: "Kyiv" } });
    expect(form.getValues("email")).toBe("seed");
    expect(form.getFieldState("email").isDirty.value).toBe(false);
  });

  it("re-validates dependent fields via deps", async () => {
    const form = make();
    form.register("email", {
      validate: (v) => v !== "" || "email needed",
      deps: ["age" as never],
    });
    form.register("age", {
      validate: (v, values) => (values as Values).email !== "" || "fill email first",
    });
    form.setFieldValue("email", "");
    await form.trigger("email");
    // age should have been re-validated as part of email's deps
    expect(form.getFieldState("age").error.value?.message).toBe("fill email first");
  });

  it("resolver maps schema errors to fields", async () => {
    const resolver = async (values: Values) => {
      const errors: any = {};
      if (!values.email) errors.email = { type: "custom", message: "need email" };
      return { values: errors.email ? {} : values, errors };
    };
    const form = make({ resolver });
    form.register("email");
    const ok = await form.trigger();
    expect(ok).toBe(false);
    expect(form.getFieldState("email").error.value?.message).toBe("need email");
    form.setFieldValue("email", "a@b.c");
    expect(await form.trigger()).toBe(true);
  });
});
