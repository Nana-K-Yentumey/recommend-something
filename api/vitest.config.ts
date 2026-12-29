import { defineConfig } from "vitest/config";

// The replay in eval/ uses a file of the app's. Vitest would read it with the app's
// own tsconfig.json, which only works when the app's packages are installed too.
export default defineConfig({ tsconfig: "./tsconfig.json" });
