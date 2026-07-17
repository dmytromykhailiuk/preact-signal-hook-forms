/**
 * A self-contained demo exercising the main features. Drop this into a Preact
 * app (e.g. `npm create preact` or a Vite + Preact project) and render <Demo />.
 *
 * Run from a Vite + Preact playground:
 *   npm i preact @preact/signals zod
 *   npm i preact-signal-hook-forms
 */

import { computed } from "@preact/signals";
import { For } from "@preact/signals/utils";
import { Controller, useFieldArray, useForm } from "preact-signal-hook-forms";
import { zodResolver } from "preact-signal-hook-forms/resolvers/zod";
import { z } from "zod";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  age: z.number().min(18, "Must be 18 or older"),
  color: z.string().min(1, "Pick a color"),
  items: z
    .array(z.object({ name: z.string().min(1, "Required") }))
    .min(1, "Add at least one item"),
});

type Values = z.infer<typeof schema>;

export function Demo() {
  const form = useForm<Values>({
    mode: "onBlur",
    resolver: zodResolver(schema),
    defaultValues: { email: "", age: 0, color: "#3366ff", items: [{ name: "" }] },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const emailError = computed(
    () => form.getFieldState("email").error.value?.message ?? "",
  );

  const onSubmit = form.handleSubmit((values) => {
    alert(JSON.stringify(values, null, 2));
  });

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: 12, maxWidth: 420 }}>
      <label>
        Email
        <input {...form.register("email")} placeholder="you@example.com" />
        <small style={{ color: "crimson" }}>{emailError}</small>
      </label>

      <label>
        Age
        <input type="number" {...form.register("age", { valueAsNumber: true })} />
      </label>

      <label>
        Favourite color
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
        <legend>Items</legend>
        <For each={fields} getKey={(f) => f.id}>
          {(_item, i) => (
            <div style={{ display: "flex", gap: 8 }}>
              <input {...form.register(`items.${i}.name`)} placeholder={`Item ${i + 1}`} />
              <button type="button" onClick={() => remove(i)}>
                ×
              </button>
            </div>
          )}
        </For>
        <button type="button" onClick={() => append({ name: "" })}>
          + Add item
        </button>
      </fieldset>

      {/* Live, re-render-free bindings straight from signals */}
      <p>Preview: {form.watch("email")}</p>

      <button disabled={form.formState.isSubmitting}>Submit</button>
    </form>
  );
}
