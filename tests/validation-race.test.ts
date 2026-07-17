import { describe, expect, it } from "vitest";
import { createFormControl } from "../src/core/createFormControl";
import type { ResolverResult } from "../src/types";

type Values = { username: string };

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("async validation race protection", () => {
  it("a slow stale validation cannot overwrite a newer valid result", async () => {
    const gates: Array<ReturnType<typeof deferred<true | string>>> = [];
    const form = createFormControl<Values>({ defaultValues: { username: "" } });
    form.register("username", {
      validate: () => {
        const gate = deferred<true | string>();
        gates.push(gate);
        return gate.promise;
      },
    });

    const first = form.trigger("username"); // run 1 (will become stale)
    const second = form.trigger("username"); // run 2 (latest)

    // The newer run finishes first: field is valid.
    gates[1]?.resolve(true);
    await second;
    expect(form.getFieldState("username").error.value).toBeUndefined();

    // The stale run limps in later with an error — it must be discarded.
    gates[0]?.resolve("Already taken");
    await first;
    expect(form.getFieldState("username").error.value).toBeUndefined();
  });

  it("a stale run finishing early does not clear isValidating for the pending one", async () => {
    const gates: Array<ReturnType<typeof deferred<true | string>>> = [];
    const form = createFormControl<Values>({ defaultValues: { username: "" } });
    form.register("username", {
      validate: () => {
        const gate = deferred<true | string>();
        gates.push(gate);
        return gate.promise;
      },
    });

    const first = form.trigger("username");
    const second = form.trigger("username");

    gates[0]?.resolve(true);
    await first;
    // Run 2 is still in flight — the spinner must stay on.
    expect(form.getFieldState("username").isValidating.value).toBe(true);

    gates[1]?.resolve("Taken");
    await second;
    expect(form.getFieldState("username").isValidating.value).toBe(false);
    expect(form.getFieldState("username").error.value?.message).toBe("Taken");
  });

  it("a stale resolver result cannot overwrite a newer one", async () => {
    const gates: Array<ReturnType<typeof deferred<ResolverResult<Values>>>> = [];
    const form = createFormControl<Values>({
      defaultValues: { username: "" },
      resolver: () => {
        const gate = deferred<ResolverResult<Values>>();
        gates.push(gate);
        return gate.promise;
      },
    });
    form.register("username");

    const first = form.trigger();
    const second = form.trigger();

    gates[1]?.resolve({ values: { username: "" }, errors: {} });
    await second;
    expect(form.getFieldState("username").error.value).toBeUndefined();

    gates[0]?.resolve({
      values: {},
      errors: { username: { type: "custom", message: "Stale error" } },
    });
    await first;
    expect(form.getFieldState("username").error.value).toBeUndefined();
  });
});
