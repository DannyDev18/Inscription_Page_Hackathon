import { defineConfig } from "@playwright/test";

const anchos = { celular: [360, 740], tableta: [768, 1024], escritorio: [1280, 800], grande: [1920, 1080] };

// La aplicación se levanta aparte con docker-compose.pruebas.yml. El README trae los comandos
export default defineConfig({
  use: {
    baseURL: process.env.URL_BASE ?? "http://localhost:3200",
    locale: "es-EC",
    // Otra zona a propósito: las horas del evento siempre van en hora de Ecuador
    timezoneId: "Europe/Madrid",
    trace: "retain-on-failure",
  },
  testDir: "e2e",
  projects: [
    { name: "flujo", testMatch: "flujo.spec.ts", use: { viewport: { width: 1280, height: 800 } } },
    ...Object.entries(anchos).map(([name, [width, height]]) => ({
      name,
      testMatch: "paginas.spec.ts",
      // Las páginas se revisan con las fechas y textos que deja el flujo
      dependencies: ["flujo"],
      use: { viewport: { width, height } },
    })),
  ],
});
