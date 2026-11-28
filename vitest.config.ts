import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { include: ["tests/unit/**/*.test.ts"], env: { ETHIOBIO_DB_PATH: ":memory:", ANTHROPIC_API_KEY: "", BRAVE_SEARCH_API_KEY: "" } },
});
