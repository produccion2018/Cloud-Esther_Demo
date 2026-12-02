import { defineConfig } from "@playwright/test";

/* Ubicación: playwright.config.ts

   PRUEBAS DE PANTALLA (Etapa 4 de la auditoría): abren la app en un navegador de verdad y
   hacen lo que haría una persona (ingresar, cambiar la contraseña, dar un turno).
   Ejecutar:  npm run test:pantallas
   No tocan ningún servidor real: el servidor se simula dentro de la prueba (tests/pantallas/servidor-falso.ts),
   así que se pueden correr en cualquier momento sin riesgo para los datos.
   Navegador: usa Google Chrome instalado (o el que indique CHROME_PATH). */

const PUERTO = 5199;

export default defineConfig({
  testDir: "tests/pantallas",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}`,
    viewport: { width: 1300, height: 900 },
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    launchOptions: {
      executablePath: process.env["CHROME_PATH"] ?? "/usr/bin/google-chrome",
      args: ["--no-sandbox"],
    },
  },
  webServer: {
    // La app apunta a un servidor inventado (api.test) que cada prueba simula
    command: `npx vite --host 127.0.0.1 --port ${PUERTO} --strictPort`,
    url: `http://127.0.0.1:${PUERTO}`,
    env: { VITE_ADMIN_API_URL: "http://api.test" },
    reuseExistingServer: false,
    stdout: "ignore",
    timeout: 120_000,
  },
});
