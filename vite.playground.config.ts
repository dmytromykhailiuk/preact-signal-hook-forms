import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

// Dev-only config to run the live playground at src/playground.
// Usage: npm run playground
export default defineConfig({
  root: "src/playground",
  plugins: [preact()],
  server: { open: true, port: 5199 },
});
