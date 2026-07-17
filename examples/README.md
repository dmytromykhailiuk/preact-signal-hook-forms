# Examples

`demo.tsx` is a self-contained component showing the main features together:

- `register` with native inputs (text, number)
- a `<Controller>` bridge for a controlled `<input type="color">`
- `useFieldArray` for a dynamic list
- a Zod `resolver` for schema validation
- live, re-render-free bindings via `watch` and a `computed` error signal

## Running it

Create a Preact + Vite playground and render `<Demo />`:

```bash
npm create vite@latest my-app -- --template preact-ts
cd my-app
npm install
npm install preact-signal-hook-forms @preact/signals zod
```

Copy `demo.tsx` into `src/`, then in `src/main.tsx`:

```tsx
import { render } from "preact";
import { Demo } from "./demo";

render(<Demo />, document.getElementById("app")!);
```

```bash
npm run dev
```
