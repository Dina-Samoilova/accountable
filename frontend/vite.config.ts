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
  },
});
