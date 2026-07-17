import { effect } from "@preact/signals";
import { describe, expect, it } from "vitest";
import { createFormControl } from "../src/core/createFormControl";

type Values = { email: string; age: number };

describe("control.values", () => {
  it("holds the current model, seeded from defaults", () => {
    const form = createFormControl<Values>({ defaultValues: { email: "a@b.co", age: 1 } });
    expect(form.values.value).toEqual({ email: "a@b.co", age: 1 });
  });

  it("is the same signal watch() returns with no argument", () => {
    const form = createFormControl<Values>();
    expect(form.values).toBe(form.watch());
  });

  it("tracks field edits reactively", () => {
    const form = createFormControl<Values>({ defaultValues: { email: "", age: 0 } });
    form.register("email");

    const seen: string[] = [];
    const dispose = effect(() => {
      seen.push(form.values.value.email);
    });

    form.setFieldValue("email", "x@y.z");
    expect(form.values.value.email).toBe("x@y.z");
    expect(seen).toEqual(["", "x@y.z"]);
    dispose();
  });

  it("reflects a whole-model setValue", () => {
    const form = createFormControl<Values>({ defaultValues: { email: "a@b.co", age: 1 } });
    form.setValue({ email: "new@x.co", age: 9 });
    expect(form.values.value).toEqual({ email: "new@x.co", age: 9 });
  });
});
