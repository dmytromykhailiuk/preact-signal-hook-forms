import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "resolvers/zod": "src/resolvers/zod.ts",
    "resolvers/valibot": "src/resolvers/valibot.ts",
    "resolvers/yup": "src/resolvers/yup.ts",
  },
  format: ["esm", "cjs"],
  dts: true,
  splitting: true,
  treeshake: true,
  sourcemap: true,
  clean: true,
  target: "es2020",
  outExtension({ format }) {
    return { js: format === "cjs" ? ".cjs" : ".js" };
  },
  external: ["preact", "@preact/signals", "@preact/signals-core", "zod", "valibot", "yup"],
});
