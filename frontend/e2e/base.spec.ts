import { expect, test } from "@playwright/test";

test("la portada se lee completa y no se desborda", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Hatary Shunko Innovation");
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
});

test("las tres líneas del título miden lo mismo", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const anchos = await page.locator("h1 span").evaluateAll((lineas) =>
    lineas.map((linea) => {
      const rango = document.createRange();
      rango.selectNodeContents(linea);
      return rango.getBoundingClientRect().width;
    }),
  );
  expect(Math.max(...anchos) / Math.min(...anchos)).toBeLessThan(1.03);
});

test("la API responde a través de Next", async ({ request }) => {
  const respuesta = await request.get("/api/salud");
  expect(respuesta.status()).toBe(200);
  expect(await respuesta.json()).toEqual({ estado: "ok", partes: { api: true, base: true, archivos: true } });
});

test("la página de estado lee el backend desde el servidor", async ({ page }) => {
  await page.goto("/estado");
  await expect(page.getByText("Funciona", { exact: true })).toHaveCount(3);
  await expect(page.getByRole("img", { name: "Faja del equipo Killa Lab" })).toBeVisible();
});
