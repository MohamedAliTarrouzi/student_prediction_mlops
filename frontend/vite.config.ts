import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
  },

  test: {
    environment: "jsdom",
    setupFiles: ["./src/tests/setup.ts"],
    testTimeout: 15_000,
  },
});
