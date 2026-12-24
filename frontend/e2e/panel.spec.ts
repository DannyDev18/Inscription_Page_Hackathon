import { expect, test } from "@playwright/test";

// La misma que declara docker-compose.pruebas.yml
const PANEL = "/panel-de-pruebas";

test("la portada no enlaza el panel y /admin no existe sin la dirección secreta", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("a[href^='/admin'], a[href*='panel']")).toHaveCount(0);
  for (const ruta of ["/admin", "/admin/ingresar", "/admin/equipos", "/admin/clave", "/no-hay-nada-aqui"]) {
    const respuesta = await page.goto(ruta);
    expect(respuesta?.status(), ruta).toBe(404);
    await expect(page.getByRole("heading", { name: "Esta página no existe" })).toBeVisible();
  }
});

test("la dirección secreta abre el ingreso y deja usar /admin", async ({ page }) => {
  await page.goto(PANEL);
  await expect(page).toHaveURL(/\/admin\/ingresar$/);
  await expect(page.getByLabel("Contraseña", { exact: true })).toBeVisible();
  await page.goto("/admin/equipos");
  await expect(page).toHaveURL(/\/admin\/ingresar$/);
});
