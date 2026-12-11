import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

/** Kept apart from vite.config.ts: Vitest ships its own Vite copy, and mixing
 *  the two `defineConfig` types is a type error rather than a real conflict. */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
  },
});
