import { describe, expect, it } from "vitest";
import { createFormControl } from "../src/core/createFormControl";
import type { ResolverResult } from "../src/types";

type Values = { username: string };

/** A fetch-like validator: resolves via the gate, rejects when aborted. */
function gatedValidator() {
  const signals: Array<AbortSignal | undefined> = [];
  const gates: Array<(v: true | string) => void> = [];
  const validate = (_v: unknown, _all: unknown, signal?: AbortSignal) =>
    new Promise<true | string>((resolve, reject) => {
      signals.push(signal);
      gates.push(resolve);
      signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    });
  return { validate, signals, gates };
}

const setup = (validate: (v: unknown, all: unknown, s?: AbortSignal) => unknown) => {
  const form = createFormControl<Values>({ defaultValues: { username: "" } });
  form.register("username", { validate: validate as never });
  return form;
};

describe("AbortSignal for stale validations", () => {
  it("starting a newer validation aborts the previous run's signal", () => {
    const { validate, signals } = gatedValidator();
    const form = setup(validate);

    void form.trigger("username");
    expect(signals[0]?.aborted).toBe(false);

    void form.trigger("username");
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);
  });

  it("a validator rejecting on abort ends quietly and never writes an error", async () => {
    const { validate, gates } = gatedValidator();
    const form = setup(validate);

    const first = form.trigger("username"); // will be aborted and reject
    const second = form.trigger("username");

    gates[1]?.(true);
    await expect(first).resolves.toBe(true); // stale run reports "valid", no throw
    await second;
    expect(form.getFieldState("username").error.value).toBeUndefined();
    expect(form.getFieldState("username").isValidating.value).toBe(false);
  });

  it("clearErrors aborts the in-flight validation and stops the spinner", async () => {
    const { validate, signals } = gatedValidator();
    const form = setup(validate);

    const pending = form.trigger("username");
    expect(form.getFieldState("username").isValidating.value).toBe(true);

    form.clearErrors("username");

    expect(signals[0]?.aborted).toBe(true);
    expect(form.getFieldState("username").isValidating.value).toBe(false);
    await pending;
    expect(form.getFieldState("username").error.value).toBeUndefined();
  });

  it("reset aborts the in-flight validation — no late error appears", async () => {
    const gates: Array<(v: true | string) => void> = [];
    const form = createFormControl<Values>({ defaultValues: { username: "" } });
    form.register("username", {
      validate: () =>
        new Promise<true | string>((resolve) => {
          gates.push(resolve);
        }),
    });

    const pending = form.trigger("username");
    form.reset();

    // The validator resolves late with an error — the reset invalidated it.
    gates[0]?.("Too late");
    await pending;
    expect(form.getFieldState("username").error.value).toBeUndefined();
    expect(form.getFieldState("username").isValidating.value).toBe(false);
  });

  it("passes an abort signal to custom resolvers and aborts the stale run", async () => {
    const signals: AbortSignal[] = [];
    const gates: Array<(r: ResolverResult<Values>) => void> = [];
    const form = createFormControl<Values>({
      defaultValues: { username: "" },
      resolver: (_values, signal) => {
        if (signal) signals.push(signal);
        return new Promise<ResolverResult<Values>>((resolve) => {
          gates.push(resolve);
        });
      },
    });
    form.register("username");

    const first = form.trigger();
    const second = form.trigger();

    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    gates[1]?.({ values: { username: "" }, errors: {} });
    gates[0]?.({ values: {}, errors: { username: { type: "custom", message: "Stale" } } });
    await Promise.all([first, second]);
    expect(form.getFieldState("username").error.value).toBeUndefined();
  });
});
