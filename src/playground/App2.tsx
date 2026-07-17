import { type ReadonlySignal, useComputed, useSignal } from "@preact/signals";
import { Field, Form, useForm } from "../index";
import type { FieldError } from "../types";

type Values = {
  email: string;
  age: number;
  plan: string;
  bio: string;
};

/**
 * Errors live in their own component so the `useComputed` hook has a stable
 * home — calling hooks inside a `<Field>` render prop would run them inside
 * `<Field>`'s own render, which is fragile.
 */
function ErrorText({ error }: { error: ReadonlySignal<FieldError | undefined> }) {
  const message = useComputed(() => error.value?.message ?? "");
  return <span class="error">{message}</span>;
}

export function App2() {
  // No `defaultValues`: every field starts out undefined and the model is built
  // up purely from what the user types.
  const form = useForm<Values>({ mode: "onBlur" });

  const submitted = useSignal("");
  const preview = useComputed(() => JSON.stringify(form.watch().value, null, 2));

  console.log("App2 render");

  return (
    <>
      <h1>preact-signal-hook-forms · &lt;Form&gt; + &lt;Field&gt;</h1>
      <p class="render-badge">Open the console — this renders once, then never again.</p>

      <Form<Values>
        control={form.control}
        onSubmit={(values) => {
          submitted.value = JSON.stringify(values, null, 2);
        }}
      >
        {/* Render-prop style: full control over the markup. */}
        <Field<Values> name="email" rules={{ required: "Email is required" }}>
          {({ field, fieldState }) => (
            <label>
              Email
              <input {...field} type="email" placeholder="you@example.com" />
              <ErrorText error={fieldState.error} />
            </label>
          )}
        </Field>

        {/* Auto-binding style: `as` picks the element, extra props pass through. */}
        <label>
          Age
          <Field<Values>
            name="age"
            as="input"
            type="number"
            placeholder="18"
            rules={{
              required: "Age is required",
              min: { value: 18, message: "Must be 18 or older" },
              valueAsNumber: true,
            }}
          />
          <ErrorText error={form.getFieldState("age").error} />
        </label>

        <label>
          Plan
          <Field<Values> name="plan" as="select" rules={{ required: "Pick a plan" }}>
            <option value="">Choose…</option>
            <option value="free">Free</option>
            <option value="pro">Pro</option>
          </Field>
          <ErrorText error={form.getFieldState("plan").error} />
        </label>

        <label>
          Bio
          <Field<Values>
            name="bio"
            as="textarea"
            rows={3}
            placeholder="Optional"
            rules={{ maxLength: { value: 80, message: "80 characters max" } }}
          />
          <ErrorText error={form.getFieldState("bio").error} />
        </label>

        <div class="row">
          <button disabled={form.formState.isSubmitting}>Submit</button>
          <button type="button" class="ghost" onClick={() => form.reset()}>
            Reset
          </button>
          <button
            type="button"
            class="ghost"
            onClick={() =>
              form.setValue({ email: "ada@lovelace.dev", age: 36, plan: "pro", bio: "Hello" })
            }
          >
            Fill via setValue
          </button>
        </div>
      </Form>

      <h2 style={{ fontSize: "1rem" }}>Live model</h2>
      <pre>{preview}</pre>

      <h2 style={{ fontSize: "1rem" }}>Last submit</h2>
      <pre>{submitted}</pre>
    </>
  );
}
