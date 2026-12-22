/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";

// Prints the address to open once the dev server is up.
function printAddress(): Plugin {
  return {
    name: "print-address",
    configureServer(server) {
      server.httpServer?.once("listening", () => {
        const address = server.httpServer?.address();
        const port = typeof address === "object" && address ? address.port : 5173;
        setTimeout(() => console.log(`\n  Open http://localhost:${port}\n`), 300);
      });
    },
  };
}

export default defineConfig({
  // Vite allows one dev server per cache folder. The tests and dev:test run beside `npm run dev`
  cacheDir: `node_modules/.vite-${apiPort}`,
  plugins: [react(), printAddress()],
  server: {
    port: 5173,
    proxy: { "/api": `http://localhost:${apiPort}` },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test-setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
    // One jsdom per worker instead of one per file: about five times faster. Stubs are undone after each test, and test-setup.ts resets modules after each file, so files can't leak into each other.
    isolate: false,
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/*.d.ts", "src/test-*", "src/app/main.tsx"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
