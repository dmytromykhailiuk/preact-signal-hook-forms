import { computed } from "@preact/signals";
import { For } from "@preact/signals/utils";
import { fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import { Controller } from "../src/components/Controller";
import { useFieldArray } from "../src/hooks/useFieldArray";
import { useForm } from "../src/hooks/useForm";

describe("signal-first DOM binding", () => {
  it("updates the DOM without re-rendering the component (zero re-render)", () => {
    let renderCount = 0;

    function LoginForm() {
      renderCount++;
      const form = useForm<{ email: string }>({ defaultValues: { email: "" } });
      const email = form.watch("email");
      return (
        <div>
          <input aria-label="email" {...form.register("email")} />
          {/* Signal rendered directly as a text node — no re-render needed. */}
          <p data-testid="echo">{email}</p>
        </div>
      );
    }

    render(<LoginForm />);
    // Baseline after mount (Preact+signals performs one setup render on mount).
    const baseline = renderCount;

    const input = screen.getByLabelText("email") as HTMLInputElement;
    fireEvent.input(input, { target: { value: "hello@world.dev" } });

    // The text node reflects the new value...
    expect(screen.getByTestId("echo").textContent).toBe("hello@world.dev");
    // ...but the component function never ran again after mount.
    expect(renderCount).toBe(baseline);
  });

  it("shows validation errors reactively without re-render", async () => {
    let renderCount = 0;

    function Form() {
      renderCount++;
      const form = useForm<{ name: string }>({
        defaultValues: { name: "" },
        mode: "onChange",
      });
      const message = computed(() => form.getFieldState("name").error.value?.message ?? "");
      return (
        <form>
          <input aria-label="name" {...form.register("name", { required: "Name is required" })} />
          <span data-testid="err">{message}</span>
        </form>
      );
    }

    render(<Form />);
    const baseline = renderCount;
    const input = screen.getByLabelText("name") as HTMLInputElement;

    fireEvent.input(input, { target: { value: "a" } });
    fireEvent.input(input, { target: { value: "" } });

    await waitFor(() => expect(screen.getByTestId("err").textContent).toBe("Name is required"));
    // Error surfaced purely through signals — no component re-render.
    expect(renderCount).toBe(baseline);
  });

  it("binds a checkbox", () => {
    function Form() {
      const form = useForm<{ agree: boolean }>({
        defaultValues: { agree: false },
      });
      return <input type="checkbox" aria-label="agree" {...form.register("agree")} />;
    }
    render(<Form />);
    const box = screen.getByLabelText("agree") as HTMLInputElement;
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    expect(box.checked).toBe(true);
  });
});

describe("Controller", () => {
  it("bridges a controlled component", () => {
    function Form() {
      const form = useForm<{ color: string }>({
        defaultValues: { color: "red" },
      });
      return (
        <Controller
          control={form.control}
          name="color"
          render={({ field }) => (
            <input
              aria-label="color"
              value={field.value}
              onInput={(e) => field.onChange((e.target as HTMLInputElement).value)}
            />
          )}
        />
      );
    }
    render(<Form />);
    const input = screen.getByLabelText("color") as HTMLInputElement;
    expect(input.value).toBe("red");
    fireEvent.input(input, { target: { value: "blue" } });
    expect(input.value).toBe("blue");
  });

  it("validates on change under mode 'all' (same rules as register)", async () => {
    function Form() {
      const form = useForm<{ nickname: string }>({
        defaultValues: { nickname: "seed" },
        mode: "all",
      });
      const error = computed(() => form.getFieldState("nickname").error.value?.message ?? "");
      return (
        <div>
          <Controller
            control={form.control}
            name="nickname"
            rules={{ required: "Required" }}
            render={({ field }) => (
              <input
                aria-label="nickname"
                value={field.value}
                onInput={(e) => field.onChange((e.target as HTMLInputElement).value)}
              />
            )}
          />
          <span data-testid="err">{error}</span>
        </div>
      );
    }
    render(<Form />);
    const input = screen.getByLabelText("nickname") as HTMLInputElement;
    fireEvent.input(input, { target: { value: "" } });
    await waitFor(() => expect(screen.getByTestId("err").textContent).toBe("Required"));
  });
});

describe("useFieldArray", () => {
  it("appends and removes rows (fields.value.map)", () => {
    function Form() {
      const form = useForm<{ items: { name: string }[] }>({
        defaultValues: { items: [{ name: "first" }] },
      });
      const { fields, append, remove } = useFieldArray({
        control: form.control,
        name: "items",
      });
      return (
        <div>
          <ul>
            {fields.value.map((item, index) => (
              <li key={item.id}>
                <input
                  aria-label={`item-${index}`}
                  {...form.register(`items.${index}.name` as never)}
                />
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => append({ name: "new" })}>
            add
          </button>
          <button type="button" onClick={() => remove(0)}>
            del
          </button>
        </div>
      );
    }
    render(<Form />);
    expect(screen.getByLabelText("item-0")).toBeDefined();
    expect((screen.getByLabelText("item-0") as HTMLInputElement).value).toBe("first");

    fireEvent.click(screen.getByText("add"));
    expect((screen.getByLabelText("item-1") as HTMLInputElement).value).toBe("new");

    fireEvent.click(screen.getByText("del"));
    expect((screen.getByLabelText("item-0") as HTMLInputElement).value).toBe("new");
  });

  it("iterates via <For> without re-rendering the host (fields is a signal)", () => {
    let renderCount = 0;
    function Form() {
      renderCount++;
      const form = useForm<{ items: { name: string }[] }>({
        defaultValues: { items: [{ name: "a" }] },
      });
      const { fields, append } = useFieldArray({
        control: form.control,
        name: "items",
      });
      return (
        <div>
          <For each={fields} getKey={(f) => f.id}>
            {(item, index) => (
              <input
                aria-label={`row-${index}`}
                {...form.register(`items.${index}.name` as never)}
              />
            )}
          </For>
          <button type="button" onClick={() => append({ name: "b" })}>
            add
          </button>
        </div>
      );
    }
    render(<Form />);
    const baseline = renderCount;

    expect((screen.getByLabelText("row-0") as HTMLInputElement).value).toBe("a");
    fireEvent.click(screen.getByText("add"));

    // New row rendered by <For>...
    expect((screen.getByLabelText("row-1") as HTMLInputElement).value).toBe("b");
    // ...without re-running the host component.
    expect(renderCount).toBe(baseline);
  });
});
