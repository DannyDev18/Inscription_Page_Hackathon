import { expect, test } from "@playwright/test";

const RUTAS = ["/", "/inscripcion", "/ingresar", "/reglas", "/uso-de-datos", "/admin/ingresar", "/estado"];

test("ninguna página se desborda ni lanza errores", async ({ page }) => {
  const problemas: string[] = [];
  page.on("pageerror", (error) => problemas.push(String(error)));
  page.on("console", (m) => m.type() === "error" && problemas.push(m.text()));
  for (const ruta of RUTAS) {
    await page.goto(ruta, { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sobra, `${ruta} se desborda`).toBeLessThanOrEqual(0);
  }
  expect(problemas).toEqual([]);
});

test("la portada queda completa al recorrerla", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".por-teclear")).toHaveCount(0);
  const alto = () => page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < (await alto()); y += 400) {
    await page.evaluate((destino) => window.scrollTo(0, destino), y);
    await page.waitForTimeout(60);
  }
  // Al final, todo queda en su sitio y a la vista
  for (const pieza of ["#inicio [data-encendida]", "[data-mano]", "[data-paso]", "[data-plano]", "[data-barra]"]) {
    await expect
      .poll(() =>
        page.locator(pieza).evaluateAll((nodos) =>
          nodos.every((nodo) => {
            const { opacity, transform } = getComputedStyle(nodo);
            const { a, d, e, f } = new DOMMatrix(transform);
            return opacity === "1" && [a - 1, d - 1, e, f].every((desvio) => Math.abs(desvio) < 0.01);
          }),
        ),
      )
      .toBe(true);
  }
});

test("con movimiento reducido no se anima ni se fija nada", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  const quietas = await page
    .locator("[data-tecla], [data-mano], [data-plano], [data-barra]")
    .evaluateAll(
      (nodos) =>
        nodos.length > 0 &&
        nodos.every((nodo) => !nodo.hasAttribute("transform") && !nodo.getAttribute("style")?.includes("transform")),
    );
  expect(quietas).toBe(true);
});

test("la portada se lee sin JavaScript", async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const pagina = await contexto.newPage();
  await pagina.goto("/");
  await expect(pagina.locator("[data-encendida]").first()).toBeVisible();
  expect(await pagina.locator("[data-mano]").evaluate((nodo) => getComputedStyle(nodo).opacity)).toBe("1");
  await expect(pagina.getByRole("heading", { name: "Costo e inscripción" })).toBeVisible();
  await contexto.close();
});

test("se usa con el teclado y el foco se ve", async ({ page }) => {
  await page.goto("/");
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    const foco = await page.evaluate(() => {
      const estilo = getComputedStyle(document.activeElement!);
      return { etiqueta: document.activeElement!.tagName, borde: estilo.outlineStyle, ancho: estilo.outlineWidth };
    });
    expect(foco.etiqueta).toBe("A");
    expect(foco.borde).not.toBe("none");
    expect(foco.ancho).not.toBe("0px");
  }
});
