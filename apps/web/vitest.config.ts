import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

// Unit tests for the website's own logic (src/lib): run with `npm test`
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
})
