import { useComputed } from "@preact/signals";
import { For, Show } from "@preact/signals/utils";
import { z } from "zod";
import { Controller, useFieldArray, useForm } from "../index";
import { zodResolver } from "../resolvers/zod";

const schema = z.object({
  additional: z.object({
    a: z.string(),
    b: z.string(),
  }),
  email: z.string().email("Enter a valid email"),
  age: z.coerce.number().min(18, "Must be 18 or older"),
  color: z.string().min(1),
  items: z
    .array(z.object({ name: z.string().min(1, "Required") }))
    .min(1, "Add at least one item"),
});

type Values = z.infer<typeof schema>;

export function App() {
  const form = useForm<Values>({
    mode: "onBlur",
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      additional: {
        a: "",
        b: "",
      },
      age: 0,
      color: "#6366f1",
      items: [{ name: "" }, { name: "b" }, { name: "c" }],
    },
  });

  const { fields, append, remove, clear } = useFieldArray<
    Values,
    { name: string }
  >({
    control: form.control,
    name: "items",
  });

  const emailError = useComputed(
    () => form.getFieldState("email").error.value?.message ?? ""
  );
  const ageError = useComputed(
    () => form.getFieldState("age").error.value?.message ?? ""
  );
  // Live JSON preview straight from a signal — no re-render.
  const preview = useComputed(() =>
    JSON.stringify(form.watch().value, null, 2)
  );

  const onSubmit = form.handleSubmit((values) => {
    window.alert(`Submitted:\n${JSON.stringify(values, null, 2)}`);
  });

  console.log("Render");

  return (
    <>
      <h1>preact-signal-hook-forms · playground</h1>
      <form onSubmit={onSubmit}>
        <div>
          <button onClick={() => form.reset()}>Reset</button>
        </div>

        <div>
          <button onClick={() => clear()}>Clear</button>
        </div>

        <div>
          <button onClick={() => form.setValue({})}>Set empty</button>
        </div>

        <label>
          Email
          <input {...form.register("email")} placeholder="you@example.com" />
          <Show
            when={useComputed(
              () =>
                form.formState.touchedFields.value.has("email") &&
                emailError.value
            )}
          >
            {(error) => <span class="error">{error}</span>}
          </Show>
        </label>

        <div>
          A: <input {...form.register("additional.a")} />
        </div>
        <div>
          B: <input {...form.register("additional.b")} />
        </div>

        <label>
          Age
          <input
            type="number"
            {...form.register("age", { valueAsNumber: true })}
          />
          <span class="error">{ageError}</span>
        </label>

        <label>
          Favourite color (via Controller)
          <Controller
            control={form.control}
            name="color"
            render={({ field }) => (
              <input
                type="color"
                value={field.value}
                onInput={(e) =>
                  field.onChange((e.target as HTMLInputElement).value)
                }
              />
            )}
          />
        </label>

        <fieldset>
          <legend>Items (useFieldArray + &lt;For&gt;)</legend>
          <For each={fields} getKey={(f) => f.id}>
            {(_item, i) => (
              <div class="row">
                <input
                  {...form.register(`items.${i}.name`)}
                  placeholder={`Item ${i + 1}`}
                />
                <button type="button" class="ghost" onClick={() => remove(i)}>
                  ✕
                </button>
              </div>
            )}
          </For>
          <button
            type="button"
            class="ghost"
            onClick={() => append({ name: "" })}
          >
            + Add item
          </button>
        </fieldset>

        <div class="row">
          <span>Live email preview:</span>
          <strong>{form.watch("email")}</strong>
        </div>

        <button disabled={form.formState.isSubmitting}>Submit</button>
      </form>

      <h2 style={{ fontSize: "1rem" }}>Live form state</h2>
      <pre>{preview}</pre>
    </>
  );
}
