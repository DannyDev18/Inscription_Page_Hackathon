import { defineConfig } from "@playwright/test";

// La aplicación se levanta aparte, con docker compose
export default defineConfig({
  testDir: "e2e",
  use: { baseURL: process.env.URL_BASE ?? "http://localhost:3000", locale: "es-EC" },
  projects: [
    { name: "celular", use: { viewport: { width: 360, height: 740 } } },
    { name: "escritorio", use: { viewport: { width: 1280, height: 800 } } },
  ],
});
