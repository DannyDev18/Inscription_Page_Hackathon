import { expect, type Page, test } from "@playwright/test";

/** Textos de una zona que de verdad se ven: dentro de la pantalla, sin recorte y opacos. */
const legibles = (page: Page, zona: string) =>
  page.locator(`${zona} :is(h2, h3, p, dt, dd, li, summary)`).evaluateAll(
    (nodos) =>
      nodos.filter((nodo) => {
        const caja = nodo.getBoundingClientRect();
        if (!nodo.textContent?.trim() || caja.height < 10 || caja.top < 0 || caja.bottom > innerHeight) return false;
        for (let n: Element | null = nodo; n; n = n.parentElement) if (+getComputedStyle(n).opacity < 0.9) return false;
        // Las líneas con máscara se corren hacia arriba o hacia abajo cuando no les toca
        return [...nodo.querySelectorAll("[data-linea]")].every((linea) => Math.abs(new DOMMatrix(getComputedStyle(linea).transform).f) < 4);
      }).length,
  );

test("el botón de inscripción está en la primera pantalla y se puede pulsar durante la animación", async ({ page }) => {
  await page.goto("/", { waitUntil: "commit" });
  const boton = page.locator("#inicio").getByRole("link", { name: "Inscribir a mi equipo" });
  // 0.99 y no 1: con medidas en fracciones de píxel, el navegador puede dar 0.9999998
  await expect(boton).toBeInViewport({ ratio: 0.99 });
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 0.99 });
  await boton.click();
  await expect(page).toHaveURL(/\/inscripcion$/);
});

test("la entrada termina con todo a la vista y la cuenta corre", async ({ page }) => {
  await page.goto("/");
  await expect
    .poll(() => page.locator("[data-letra]").evaluateAll((letras) => letras.every((l) => getComputedStyle(l).opacity === "1")), { timeout: 12_000 })
    .toBe(true);
  const reloj = page.getByRole("timer");
  const antes = await reloj.textContent();
  await expect(reloj).not.toHaveText(antes!);
});

test("los enlaces del menú llegan a contenido legible, también al entrar directo", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  const destinos = await page.locator("header nav a[href^='#']").evaluateAll((enlaces) => enlaces.map((a) => a.getAttribute("href")!));
  expect(destinos.length).toBeGreaterThan(5);
  for (const destino of destinos.filter((d) => d !== "#inicio")) {
    await page.goto("about:blank");
    await page.goto(`/${destino}`);
    await expect.poll(() => legibles(page, destino), { message: destino, timeout: 8000 }).toBeGreaterThan(1);
  }
});

test("la cabecera cabe entera al inicio y después de bajar", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  for (const y of [0, 700, 1500, 1300]) {
    await page.mouse.wheel(0, y - (await page.evaluate(() => scrollY)));
    await page.waitForTimeout(1200);
    const fuera = await page.locator("header :is(a, button)").evaluateAll((piezas) =>
      piezas
        .map((pieza) => pieza.getBoundingClientRect())
        .filter((caja) => caja.width > 0 && (caja.left < 0 || caja.right > document.documentElement.clientWidth)).length,
    );
    expect(fuera, `a ${y} px`).toBe(0);
  }
});

test("al subir, cada escena vuelve a como estaba", async ({ page }) => {
  test.setTimeout(90_000);
  const errores: string[] = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errores.push(m.text()));
  page.on("pageerror", (e) => errores.push(String(e)));
  await page.goto("/", { waitUntil: "networkidle" });
  await page.mouse.move(5, 5);
  await page.waitForTimeout(3500);
  const estado = () =>
    page
      .locator("[data-paso] [data-linea], [data-tapa], [data-hito] [data-linea], [data-premio] [data-linea], [data-sale]")
      .evaluateAll((nodos) =>
        nodos.map((nodo) => {
          const { opacity, transform } = getComputedStyle(nodo);
          return [Math.round(+opacity * 20), Math.round(new DOMMatrix(transform).f / 4)].join();
        }),
      );
  const ir = async (y: number) => {
    await page.evaluate((v) => window.scrollTo(0, v * innerHeight), y);
    await page.waitForTimeout(1700);
  };
  const paradas = [0, 2.2, 4.4, 7.7, 11.4];
  const bajando: string[][] = [];
  for (const y of paradas) {
    await ir(y);
    bajando.push(await estado());
  }
  await ir(99);
  for (const i of [4, 3, 2, 1, 0]) {
    await ir(paradas[i]);
    expect(await estado(), `parada ${paradas[i]}`).toEqual(bajando[i]);
  }
  expect(errores).toEqual([]);
});

test("al salir de la portada no quedan el lienzo ni el scroll suave", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(String(e)));
  await page.goto("/", { waitUntil: "networkidle" });
  // La entrada arranca sola: el fallo al salir solo aparece cuando ya arrancó
  await page.waitForTimeout(3000);
  await page.locator("#inicio").getByRole("link", { name: "Inscribir a mi equipo" }).click();
  await expect(page).toHaveURL(/\/inscripcion$/);
  await expect(page.getByRole("heading", { name: "Inscribe a tu equipo" })).toBeVisible();
  expect(errores).toEqual([]);
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveClass(/lenis/);
});

test("el fondo de la segunda edición se pausa y el video se abre y se detiene al cerrar", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const zona = page.locator("#edicion");
  const fondo = zona.locator("[data-marco] video");
  const quieto = () => fondo.evaluate((video: HTMLVideoElement) => video.paused);
  expect(await quieto()).toBe(true);
  await zona.getByRole("button", { name: "Ver el video" }).scrollIntoViewIfNeeded();
  await expect.poll(quieto).toBe(false);
  await zona.getByRole("button", { name: "Pausar el fondo" }).click();
  await expect.poll(quieto).toBe(true);

  await expect(page.locator("dialog video")).toHaveCount(0);
  await zona.getByRole("button", { name: "Ver el video" }).click();
  const ventana = page.getByRole("dialog", { name: /^Video: / });
  await expect(ventana.locator("video")).toBeInViewport({ ratio: 0.99 });
  await expect.poll(() => ventana.locator("video").evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(0);
  await ventana.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.locator("dialog video")).toHaveCount(0);
  await expect(zona.getByRole("button", { name: "Ver el video" })).toBeFocused();
});

test("el marcador del mapa abre y cierra la tarjeta con el teclado y con el mouse", async ({ page }) => {
  // Un mapa mínimo: la prueba no depende de internet
  await page.route("https://tiles.openfreemap.org/**", (ruta) =>
    ruta.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: {
        version: 8,
        sources: { b: { type: "geojson", data: { type: "Polygon", coordinates: [[[-79, -2], [-78, -2], [-78, -1], [-79, -1], [-79, -2]]] } } },
        layers: [{ id: "building", type: "fill", source: "b" }],
      },
    }),
  );
  await page.goto("/", { waitUntil: "networkidle" });
  const zona = page.locator("#sede");
  await zona.evaluate((nodo) => nodo.scrollIntoView({ block: "end" }));
  const pin = zona.getByRole("button", { name: /ver dirección y horario/ });
  const ruta = zona.locator(".maplibregl-popup").getByRole("link", { name: "Cómo llegar" });
  await expect(pin).toBeVisible({ timeout: 15_000 });
  await expect(ruta).toHaveCount(0);

  await pin.focus();
  await page.keyboard.press("Enter");
  await expect(ruta).toHaveAttribute("href", /google\.com\/maps\/dir\/.*destination=-?\d/);
  await expect
    .poll(() =>
      zona.evaluate((nodo) => {
        const mapa = nodo.querySelector(".maplibregl-map")!.getBoundingClientRect();
        const tarjeta = nodo.querySelector(".maplibregl-popup")!.getBoundingClientRect();
        return tarjeta.top >= mapa.top && tarjeta.left >= 0 && tarjeta.right <= mapa.right;
      }),
    )
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect(ruta).toHaveCount(0);
  await expect(pin).toBeFocused();

  await pin.click();
  await expect(ruta).toBeVisible();
  await pin.click();
  await expect(ruta).toHaveCount(0);
});

test("si el mapa no carga, quedan la dirección y el enlace a la ruta", async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/**", (ruta) => ruta.abort());
  await page.goto("/", { waitUntil: "networkidle" });
  const zona = page.locator("#sede");
  await zona.scrollIntoViewIfNeeded();
  await expect(zona.getByText("No pudimos cargar el mapa.")).toBeVisible();
  await expect(zona.getByRole("link", { name: "Cómo llegar" })).toHaveAttribute("href", /google\.com\/maps\/dir/);
});
