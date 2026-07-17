import { For } from "@preact/signals/utils";
import { fireEvent, render } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import { createFormControl } from "../src/core/createFormControl";
import type { FormControl } from "../src/core/internal-types";
import type { UseFieldArrayReturn } from "../src/hooks/useFieldArray";
import { useFieldArray, useForm } from "../src/index";

const tick = () => new Promise((r) => setTimeout(r, 20));

describe("reset with keepDirty (scalar fields)", () => {
  type Values = { email: string; age: number };

  const setup = () => {
    const form = createFormControl<Values>({ defaultValues: { email: "a@b.co", age: 1 } });
    form.register("email");
    form.register("age");
    return form;
  };

  it("keeps edited values while clean fields adopt the new defaults", () => {
    const form = setup();
    form.setFieldValue("email", "edited@x.co");

    form.reset({ email: "server@x.co", age: 9 }, { keepDirty: true });

    expect(form.getValues("email")).toBe("edited@x.co");
    expect(form.getValues("age")).toBe(9);
  });

  it("keeps the field dirty against the new baseline", () => {
    const form = setup();
    form.setFieldValue("email", "edited@x.co");

    form.reset({ email: "server@x.co", age: 9 }, { keepDirty: true });

    expect(form.getFieldState("email").isDirty.value).toBe(true);
    expect(form.getFieldState("age").isDirty.value).toBe(false);
  });

  it("without keepDirty the edit is clobbered (baseline behaviour)", () => {
    const form = setup();
    form.setFieldValue("email", "edited@x.co");

    form.reset({ email: "server@x.co", age: 9 });

    expect(form.getValues("email")).toBe("server@x.co");
  });

  it("plain reset with keepDirty keeps edits and restores the rest", () => {
    const form = setup();
    form.setFieldValue("email", "edited@x.co");
    form.setFieldValue("age", 1); // unchanged → clean

    form.reset(undefined, { keepDirty: true });

    expect(form.getValues()).toEqual({ email: "edited@x.co", age: 1 });
  });
});

describe("reset with keepDirty (field arrays)", () => {
  type Values = { items: { name: string }[] };

  function setup(defaultValues?: Partial<Values>) {
    const out = {} as {
      control: FormControl<Values>;
      array: UseFieldArrayReturn<{ name: string }>;
    };

    function App() {
      const form = useForm<Values>({ defaultValues });
      out.control = form.control;
      out.array = useFieldArray<Values, { name: string }>({
        control: form.control,
        name: "items",
      });
      return (
        <For each={out.array.fields} getKey={(f) => f.id}>
          {(_item, i) => <input {...form.register(`items.${i}.name`)} />}
        </For>
      );
    }

    const utils = render(<App />);
    return { ...out, ...utils };
  }

  it("a structurally dirty array survives the reset", () => {
    const utils = setup({ items: [{ name: "a" }] });
    utils.array.append({ name: "b" });

    utils.control.reset(undefined, { keepDirty: true });

    expect(utils.control.getValues("items")).toEqual([{ name: "a" }, { name: "b" }]);
    expect(utils.array.fields.value).toHaveLength(2);
  });

  it("an edited item value survives realignment to new defaults", async () => {
    const utils = setup({ items: [{ name: "a" }, { name: "b" }] });
    const first = utils.container.querySelector("input") as HTMLInputElement;
    fireEvent.input(first, { target: { value: "edited" } });
    await tick();

    utils.control.reset({ items: [{ name: "x" }, { name: "y" }] }, { keepDirty: true });
    await tick();

    expect(utils.control.getValues("items")).toEqual([{ name: "edited" }, { name: "y" }]);
  });

  it("an edit on an item the new defaults no longer contain is dropped", async () => {
    const utils = setup({ items: [{ name: "a" }, { name: "b" }] });
    const inputs = utils.container.querySelectorAll("input");
    fireEvent.input(inputs[1] as HTMLInputElement, { target: { value: "edited" } });
    await tick();

    utils.control.reset({ items: [{ name: "x" }] }, { keepDirty: true });
    await tick();

    expect(utils.control.getValues("items")).toEqual([{ name: "x" }]);
  });
});
