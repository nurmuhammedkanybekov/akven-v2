/// <reference types="vitest" />
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In dev the browser talks to Vite, Vite forwards /api and uploaded photos to the Spring backend: no CORS involved.
    // API_TARGET=https://example.org npm run dev  points the dev server at another backend (for example the live demo).
    proxy: (() => {
      const target = process.env.API_TARGET ?? "http://localhost:8080";
      return { "/api": { target, changeOrigin: true }, "/media/uploads": { target, changeOrigin: true } };
    })(),
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
