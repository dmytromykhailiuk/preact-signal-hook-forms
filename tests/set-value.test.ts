import { describe, expect, it } from "vitest";
import { createFormControl } from "../src/core/createFormControl";

type Values = { email: string; nested: { a: string; b: string }; untouched: string };

const setup = () => {
  const form = createFormControl<Values>({
    defaultValues: {
      email: "a@b.co",
      nested: { a: "1", b: "2" },
      untouched: "keep",
    },
  });
  form.register("email");
  form.register("nested.a");
  return form;
};

describe("setValue (whole model)", () => {
  it("replaces the model wholesale", () => {
    const form = setup();
    form.setValue({ email: "x@y.z", nested: { a: "9", b: "8" }, untouched: "gone" });

    expect(form.getValues()).toEqual({
      email: "x@y.z",
      nested: { a: "9", b: "8" },
      untouched: "gone",
    });
  });

  it("pushes new values into registered field signals", () => {
    const form = setup();
    form.setValue({ email: "x@y.z", nested: { a: "9", b: "8" }, untouched: "gone" });

    expect(form.getValues("email")).toBe("x@y.z");
    expect(form.getValues("nested.a")).toBe("9");
  });

  it("keeps values for paths that were never registered", () => {
    const form = setup();
    form.setValue({ email: "x@y.z", nested: { a: "9", b: "8" }, untouched: "written" });

    // `untouched` and `nested.b` have no field node — they live in the base layer.
    expect(form.getValues("untouched")).toBe("written");
    expect(form.getValues("nested.b")).toBe("8");
  });

  it("blanks out paths missing from the new model", () => {
    const form = setup();
    form.setValue({ email: "only" } as Partial<Values>);

    expect(form.getValues("nested.a")).toBeUndefined();
    expect(form.getValues("untouched")).toBeUndefined();
  });

  it("leaves the defaults alone, so the form goes dirty", () => {
    const form = setup();
    expect(form.formState.isDirty.value).toBe(false);

    form.setValue({ email: "x@y.z", nested: { a: "9", b: "8" }, untouched: "gone" });

    expect(form.formState.isDirty.value).toBe(true);
    expect(form.formState.defaultValues.value).toEqual({
      email: "a@b.co",
      nested: { a: "1", b: "2" },
      untouched: "keep",
    });
  });

  it("is undone by reset, which restores the base layer too", () => {
    const form = setup();
    form.setValue({ email: "x@y.z", nested: { a: "9", b: "8" }, untouched: "gone" });

    form.reset();

    expect(form.getValues()).toEqual({
      email: "a@b.co",
      nested: { a: "1", b: "2" },
      untouched: "keep",
    });
    expect(form.formState.isDirty.value).toBe(false);
  });

  it("reaches the watch() signal", () => {
    const form = setup();
    const email = form.watch("email");
    const all = form.watch();

    form.setValue({ email: "x@y.z", nested: { a: "9", b: "8" }, untouched: "gone" });

    expect(email.value).toBe("x@y.z");
    expect(all.value.untouched).toBe("gone");
  });

  it("marks fields touched with shouldTouch", () => {
    const form = setup();
    form.setValue(
      { email: "x@y.z", nested: { a: "9", b: "8" }, untouched: "g" },
      { shouldTouch: true },
    );

    expect(form.getFieldState("email").isTouched.value).toBe(true);
  });
});

describe("setFieldValue (single field)", () => {
  it("still writes one field without disturbing the rest", () => {
    const form = setup();
    form.setFieldValue("email", "solo@x.co");

    expect(form.getValues("email")).toBe("solo@x.co");
    expect(form.getValues("nested.a")).toBe("1");
    expect(form.getValues("untouched")).toBe("keep");
  });
});
