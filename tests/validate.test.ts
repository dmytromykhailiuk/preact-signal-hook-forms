import { describe, expect, it } from "vitest";
import { runBuiltInValidation } from "../src/core/validate";

const run = (value: unknown, rules: any, formValues: any = {}) =>
  runBuiltInValidation({ value, rules, formValues, criteriaMode: "firstError" });

describe("built-in validation", () => {
  it("required", async () => {
    expect(await run("", { required: "req" })).toEqual({
      type: "required",
      message: "req",
    });
    expect(await run("x", { required: "req" })).toBeUndefined();
    expect(await run(false, { required: true })).toEqual({
      type: "required",
      message: "",
    });
  });

  it("minLength / maxLength", async () => {
    expect(await run("ab", { minLength: { value: 3, message: "short" } })).toEqual({
      type: "minLength",
      message: "short",
    });
    expect(await run("abcd", { maxLength: 3 })).toMatchObject({ type: "maxLength" });
    expect(await run("abc", { maxLength: 3 })).toBeUndefined();
  });

  it("pattern", async () => {
    expect(await run("nope", { pattern: { value: /^\d+$/, message: "digits" } })).toEqual({
      type: "pattern",
      message: "digits",
    });
    expect(await run("123", { pattern: /^\d+$/ })).toBeUndefined();
  });

  it("min / max numeric", async () => {
    expect(await run(5, { min: 10 })).toMatchObject({ type: "min" });
    expect(await run(15, { max: 10 })).toMatchObject({ type: "max" });
    expect(await run(7, { min: 5, max: 10 })).toBeUndefined();
  });

  it("custom validate function", async () => {
    const rules = { validate: (v: string) => v === "ok" || "bad" };
    expect(await run("no", rules)).toEqual({ type: "validate", message: "bad" });
    expect(await run("ok", rules)).toBeUndefined();
  });

  it("custom validate record", async () => {
    const rules = {
      validate: {
        positive: (v: number) => v > 0 || "must be positive",
        even: (v: number) => v % 2 === 0 || "must be even",
      },
    };
    expect(await run(-2, rules)).toEqual({
      type: "positive",
      message: "must be positive",
    });
    expect(await run(3, rules)).toEqual({ type: "even", message: "must be even" });
    expect(await run(4, rules)).toBeUndefined();
  });

  it("criteriaMode all collects every error", async () => {
    const result = await runBuiltInValidation({
      value: "a",
      rules: {
        minLength: { value: 5, message: "short" },
        pattern: { value: /^\d+$/, message: "digits" },
      },
      formValues: {},
      criteriaMode: "all",
    });
    expect(result?.types).toMatchObject({ minLength: "short", pattern: "digits" });
  });

  it("skips validation when disabled", async () => {
    expect(await run("", { required: true, disabled: true })).toBeUndefined();
  });
});
