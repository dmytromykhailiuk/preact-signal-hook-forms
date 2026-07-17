import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createFormControl } from "../src/core/createFormControl";
import { zodResolver } from "../src/resolvers/zod";

describe("zodResolver", () => {
  const schema = z.object({
    email: z.string().email("Invalid email"),
    age: z.number().min(18, "Must be 18+"),
  });

  it("passes valid values", async () => {
    const resolver = zodResolver(schema);
    const result = await resolver({ email: "a@b.co", age: 20 } as any);
    expect(result.errors).toEqual({});
    expect(result.values).toEqual({ email: "a@b.co", age: 20 });
  });

  it("maps schema errors to field paths", async () => {
    const resolver = zodResolver(schema);
    const result = await resolver({ email: "nope", age: 5 } as any);
    expect((result.errors as any).email.message).toBe("Invalid email");
    expect((result.errors as any).age.message).toBe("Must be 18+");
  });

  it("drives a form via the resolver option", async () => {
    const form = createFormControl<{ email: string; age: number }>({
      defaultValues: { email: "", age: 0 },
      resolver: zodResolver(schema),
    });
    form.register("email");
    form.register("age");
    expect(await form.trigger()).toBe(false);
    expect(form.getFieldState("email").error.value?.message).toBe("Invalid email");

    form.setFieldValue("email", "x@y.co");
    form.setFieldValue("age", 30);
    expect(await form.trigger()).toBe(true);
    expect(form.formState.isValid.value).toBe(true);
  });
});
