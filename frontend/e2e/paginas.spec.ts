import { expect, test } from "@playwright/test";

const RUTAS = ["/", "/inscripcion", "/ingresar", "/reglas", "/uso-de-datos", "/cuenta/clave", "/panel-de-pruebas", "/estado"];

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

test("con movimiento reducido no se anima ni se fija nada", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.locator("#edicion").getByRole("button", { name: "Ver el video" }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(await page.locator("#edicion video").evaluate((video: HTMLVideoElement) => video.paused)).toBe(true);
  // Ninguna escena guarda recorrido vacío y todo el texto queda a la vista
  const quieta = await page.evaluate(() => {
    const cuadros = [...document.querySelectorAll("[data-escena] > div")];
    const textos = [...document.querySelectorAll("[data-letra], [data-paso], [data-hito], [data-premio], [data-linea]")];
    return (
      cuadros.every((nodo) => getComputedStyle(nodo).position !== "sticky") &&
      textos.length > 0 &&
      textos.every((nodo) => getComputedStyle(nodo).opacity === "1" && getComputedStyle(nodo).transform === "none")
    );
  });
  expect(quieta).toBe(true);
});

test("la portada se lee sin JavaScript", async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const pagina = await contexto.newPage();
  await pagina.goto("/");
  await expect(pagina.locator("[data-encendida]").first()).toBeVisible();
  expect(await pagina.locator("[data-letra]").first().evaluate((nodo) => getComputedStyle(nodo).opacity)).toBe("1");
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
    // En celular, uno de ellos es el botón que abre el menú
    expect(["A", "BUTTON"]).toContain(foco.etiqueta);
    expect(foco.borde).not.toBe("none");
    expect(foco.ancho).not.toBe("0px");
  }
});
