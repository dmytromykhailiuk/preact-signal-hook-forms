import { fireEvent, render } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import type { FormControl } from "../src/core/internal-types";
import { useForm } from "../src/index";

type Values = { email: string };

const tick = () => new Promise((r) => setTimeout(r, 20));

function setup(defaultValues?: Partial<Values>) {
  const out = {} as { control: FormControl<Values> };
  function App() {
    const form = useForm<Values>({ defaultValues });
    out.control = form.control;
    return <input {...form.register("email")} />;
  }
  const utils = render(<App />);
  return { ...out, input: utils.container.querySelector("input") as HTMLInputElement };
}

describe("register().value binding", () => {
  it("renders an empty string, not 'undefined', when the field has no value", () => {
    const { input } = setup();
    expect(input.value).toBe("");
  });

  it("stays empty after reset clears a field that has no default", async () => {
    const { control, input } = setup();
    fireEvent.input(input, { target: { value: "typed" } });
    await tick();
    expect(input.value).toBe("typed");

    control.reset();
    await tick();

    // Regression: the raw value signal holds `undefined` here, and binding it
    // straight to the DOM used to stringify into the literal "undefined".
    expect(input.value).toBe("");
    expect(control.getValues("email")).toBeUndefined();
  });

  it("stays empty after setValue omits the field", async () => {
    const { control, input } = setup({ email: "a@b.co" });
    expect(input.value).toBe("a@b.co");

    control.setValue({});
    await tick();

    expect(input.value).toBe("");
  });

  it("leaves the model value untouched — only the DOM binding is coalesced", () => {
    const { control } = setup();
    expect(control.getValues("email")).toBeUndefined();
    expect(control.watch("email").value).toBeUndefined();
  });
});
