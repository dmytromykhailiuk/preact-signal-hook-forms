import { For } from "@preact/signals/utils";
import { render } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import type { FormControl } from "../src/core/internal-types";
import type { UseFieldArrayReturn } from "../src/hooks/useFieldArray";
import { useFieldArray, useForm } from "../src/index";

type Values = { items: { name: string }[] };

/** Mount a field array and expose its api + control to the test. */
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

const names = (utils: ReturnType<typeof setup>) =>
  [...utils.container.querySelectorAll("input")].map((el) => el.value);

describe("reset + useFieldArray", () => {
  it("drops appended items that the defaults do not contain", async () => {
    const utils = setup({ items: [{ name: "a" }] });
    utils.array.append({ name: "b" });
    utils.array.append({ name: "c" });
    expect(utils.array.fields.value).toHaveLength(3);

    utils.control.reset();

    expect(utils.array.fields.value).toHaveLength(1);
    expect(utils.control.getValues("items")).toEqual([{ name: "a" }]);
    await Promise.resolve();
    expect(names(utils)).toEqual(["a"]);
  });

  it("resets the array to empty when the defaults have no entry for it", () => {
    const utils = setup();
    utils.array.append({ name: "a" });
    expect(utils.array.fields.value).toHaveLength(1);

    utils.control.reset();

    expect(utils.array.fields.value).toEqual([]);
    expect(utils.control.getValues("items")).toEqual([]);
  });

  it("resets the whole model to an empty object when there are no defaults", () => {
    const utils = setup();
    utils.array.append({ name: "a" });

    utils.control.reset();

    expect(utils.control.getValues()).toEqual({ items: [] });
  });

  it("adopts a new array passed to reset", () => {
    const utils = setup({ items: [{ name: "a" }] });
    utils.array.append({ name: "b" });

    utils.control.reset({ items: [{ name: "x" }, { name: "y" }] });

    expect(utils.array.fields.value.map((f) => f.name)).toEqual(["x", "y"]);
  });

  it("leaves stale child nodes behind for nothing — values match the new indices", () => {
    const utils = setup({ items: [{ name: "a" }] });
    utils.array.append({ name: "b" });
    utils.array.append({ name: "c" });

    utils.control.reset();
    utils.array.append({ name: "fresh" });

    expect(utils.control.getValues("items")).toEqual([{ name: "a" }, { name: "fresh" }]);
  });

  it("keeps the array untouched with keepValues", () => {
    const utils = setup({ items: [{ name: "a" }] });
    utils.array.append({ name: "b" });

    utils.control.reset(undefined, { keepValues: true });

    expect(utils.array.fields.value).toHaveLength(2);
  });
});

describe("setValue + useFieldArray", () => {
  it("realigns the array to the new model", () => {
    const utils = setup({ items: [{ name: "a" }] });
    utils.array.append({ name: "b" });

    utils.control.setValue({ items: [{ name: "x" }] });

    expect(utils.array.fields.value.map((f) => f.name)).toEqual(["x"]);
    expect(utils.control.getValues("items")).toEqual([{ name: "x" }]);
  });

  it("empties the array when the new model omits it", () => {
    const utils = setup({ items: [{ name: "a" }] });

    utils.control.setValue({});

    expect(utils.array.fields.value).toEqual([]);
    expect(utils.control.getValues("items")).toEqual([]);
  });
});

describe("useFieldArray.clear", () => {
  it("removes every item, including the defaults", async () => {
    const utils = setup({ items: [{ name: "a" }] });
    utils.array.append({ name: "b" });

    utils.array.clear();

    expect(utils.array.fields.value).toEqual([]);
    expect(utils.control.getValues("items")).toEqual([]);
    await Promise.resolve();
    expect(names(utils)).toEqual([]);
  });

  it("still allows appending afterwards", () => {
    const utils = setup({ items: [{ name: "a" }] });
    utils.array.clear();
    utils.array.append({ name: "b" });

    expect(utils.control.getValues("items")).toEqual([{ name: "b" }]);
  });

  it("is undone by reset, which restores the defaults", () => {
    const utils = setup({ items: [{ name: "a" }] });
    utils.array.clear();

    utils.control.reset();

    expect(utils.array.fields.value.map((f) => f.name)).toEqual(["a"]);
  });
});
