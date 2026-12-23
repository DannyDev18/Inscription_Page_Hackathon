import { type Browser, expect, type Page, test } from "@playwright/test";
import { aCampoFecha } from "../src/lib/formato";

const BUZON = process.env.URL_BUZON ?? "http://localhost:3225";
const ADMIN = "admin@pruebas.ec";
const CLAVE_INICIAL = "clave inicial de pruebas";
const CLAVE = "una frase larga para entrar";
const LIDER = "ana@pruebas.ec";
const EQUIPO = "Killa Lab";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
);

const minutos = (n: number) => aCampoFecha(new Date(Date.now() + n * 60_000).toISOString());
const DIA = 24 * 60;

/** Espera un correo a esa dirección cuyo asunto coincide y que llegó después de `desde`. */
async function correo(para: string, asunto: RegExp, desde = 0): Promise<string> {
  let texto = "";
  await expect
    .poll(
      async () => {
        const lista = await (await fetch(`${BUZON}/api/v1/search?query=${encodeURIComponent(`to:${para}`)}`)).json();
        const hallado = lista.messages.find(
          (m: { Subject: string; Created: string }) => asunto.test(m.Subject) && Date.parse(m.Created) >= desde,
        );
        if (hallado) texto = (await (await fetch(`${BUZON}/api/v1/message/${hallado.ID}`)).json()).Text;
        return Boolean(hallado);
      },
      { timeout: 20_000, message: `correo a ${para}: ${asunto}` },
    )
    .toBe(true);
  return texto;
}

async function codigo(para: string, desde: number) {
  return /\b\d{6}\b/.exec(await correo(para, /código/, desde))![0];
}

/** Página nueva que falla si el navegador bloquea algo por la CSP o el código lanza un error. */
async function abrir(navegador: Browser, problemas: string[]): Promise<Page> {
  const pagina = await (await navegador.newContext()).newPage();
  pagina.on("pageerror", (error) => problemas.push(String(error)));
  pagina.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Failed to load resource")) problemas.push(m.text());
  });
  return pagina;
}

test("un equipo se inscribe, paga, recibe el reto y entrega", async ({ browser }) => {
  test.setTimeout(240_000);
  const problemas: string[] = [];
  const admin = await abrir(browser, problemas);
  const lider = await abrir(browser, problemas);

  await test.step("sin sesión no se entra a los paneles", async () => {
    await admin.goto("/panel-de-pruebas");
    await admin.goto("/admin/equipos");
    await expect(admin).toHaveURL(/\/admin\/ingresar$/);
    await lider.goto("/equipo");
    await expect(lider).toHaveURL(/\/ingresar$/);
  });

  await test.step("el primer admin entra y debe cambiar su contraseña", async () => {
    await admin.getByLabel("Correo").fill(ADMIN);
    await admin.getByLabel("Contraseña").fill(CLAVE_INICIAL);
    await admin.getByRole("button", { name: "Entrar" }).click();
    await expect(admin).toHaveURL(/\/admin\/clave$/);
    await admin.goto("/admin/equipos");
    await expect(admin).toHaveURL(/\/admin\/clave$/);
    await admin.getByLabel("Contraseña actual").fill(CLAVE_INICIAL);
    await admin.getByLabel("Contraseña nueva").fill(CLAVE);
    await admin.getByRole("button", { name: "Guardar" }).click();
    await expect(admin.getByRole("heading", { name: /^Hola/ })).toBeVisible();
    await expect(admin.getByText("Las inscripciones no pueden abrir")).toBeVisible();
  });

  await test.step("sin fechas no hay inscripción", async () => {
    await lider.goto("/");
    await expect(lider.getByRole("link", { name: "Inscribir a mi equipo" })).toHaveCount(0);
    await lider.goto("/inscripcion");
    await expect(lider.getByRole("button", { name: "Continuar" })).toHaveCount(0);
  });

  async function guardarFechas(fechas: Record<string, string>) {
    await admin.goto("/admin/ajustes");
    for (const [etiqueta, valor] of Object.entries(fechas)) await admin.getByLabel(etiqueta).fill(valor);
    await admin.getByRole("button", { name: "Guardar fechas y costo" }).click();
    await expect(admin.getByText("Fechas y costo guardados.")).toBeVisible();
  }

  await test.step("el admin publica fechas, costo y textos", async () => {
    await guardarFechas({
      "Apertura de inscripciones": minutos(-DIA),
      "Cierre de inscripciones": minutos(5 * DIA),
      "Inicio del evento": minutos(10 * DIA),
      "Cierre de entregas": minutos(11 * DIA),
      "Fin del evento": minutos(11 * DIA + 180),
      "Costo de inscripción": "25",
      "Mínimo de integrantes": "1",
      "Máximo de integrantes": "5",
    });
    await admin.goto("/admin/contenido");
    const textos: Record<string, string> = {
      formas_pago: "Texto de prueba: forma de pago",
      reglas: "Regla de prueba uno\nRegla de prueba dos",
      criterios: "Criterio A | 60 %\nCriterio B | 40 %",
      premios: "Premio de prueba | Detalle de prueba",
      preguntas: "¿Pregunta de prueba? | Respuesta de prueba",
    };
    for (const [clave, valor] of Object.entries(textos)) {
      const formulario = admin.locator("form", { has: admin.locator(`#contenido-${clave}`) });
      await formulario.locator("textarea").fill(valor);
      await formulario.getByRole("checkbox").check();
      await formulario.getByRole("button", { name: "Guardar" }).click();
      await expect(formulario.getByText("Guardado.")).toBeVisible();
    }
  });

  await test.step("el líder inscribe a su equipo", async () => {
    await lider.goto("/");
    await lider.getByRole("link", { name: "Inscribir a mi equipo" }).first().click();
    await lider.getByRole("button", { name: "Continuar" }).click();
    await expect(lider.getByLabel("Nombre del equipo")).toBeFocused();
    await lider.getByLabel("Nombre del equipo").fill(EQUIPO);
    await lider.getByLabel("Universidad").fill("Universidad Técnica de Ambato");
    await lider.getByLabel("Semestre").selectOption("5");
    await lider.getByRole("button", { name: "Continuar" }).click();
    await lider.getByLabel("Líder: correo").fill(LIDER);
    await lider.getByLabel("Líder: nombres").fill("Ana María Pérez");
    await lider.getByLabel("Líder: número").fill("099 123 4567");
    await lider.getByRole("button", { name: "Agregar integrante" }).click();
    await lider.getByLabel("Integrante 2: nombres").fill("Beto Ruiz Mora");

    // El borrador sobrevive a una recarga
    await lider.reload();
    await expect(lider.getByLabel("Nombre del equipo")).toHaveValue(EQUIPO);
    await lider.getByRole("button", { name: "Continuar" }).click();
    await expect(lider.getByLabel("Integrante 2: nombres")).toHaveValue("Beto Ruiz Mora");
    await lider.getByRole("button", { name: "Continuar" }).click();

    const comprobante = lider.getByLabel("Comprobante de pago");
    await comprobante.setInputFiles({ name: "pesado.png", mimeType: "image/png", buffer: Buffer.alloc(5.1 * 2 ** 20) });
    await lider.getByRole("button", { name: "Continuar" }).click();
    await expect(lider.getByRole("heading", { name: "3. El pago" })).toBeVisible();
    await comprobante.setInputFiles({ name: "pago.png", mimeType: "image/png", buffer: PNG });
    await lider.getByRole("button", { name: "Continuar" }).click();

    await lider.getByRole("button", { name: "Inscribir equipo" }).click();
    await expect(lider.getByText("Debes aceptar para inscribir al equipo.")).toBeVisible();
    await lider.getByRole("checkbox").check();
    const desde = Date.now() - 1000;
    await lider.getByRole("button", { name: "Inscribir equipo" }).click();
    await lider.getByLabel("Código").fill(await codigo(LIDER, desde));
    await lider.getByRole("button", { name: "Confirmar e inscribir" }).click();
    await expect(lider.getByRole("heading", { name: "Listo, tu equipo está inscrito" })).toBeVisible();
    await expect(lider.getByText(/HS-\d{4}/)).toBeVisible();
    await correo(LIDER, /Recibimos la inscripción/);
  });

  async function abrirEquipo() {
    await admin.goto("/admin/equipos?estado=en_revision");
    await admin.getByRole("link", { name: EQUIPO }).click();
    await expect(admin.getByRole("heading", { name: EQUIPO })).toBeVisible();
  }

  await test.step("finanzas rechaza con un motivo", async () => {
    await abrirEquipo();
    const imagen = admin.getByRole("img", { name: `Comprobante de ${EQUIPO}` });
    await expect.poll(() => imagen.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    await admin.getByRole("button", { name: "Rechazar pago" }).click();
    await admin.getByLabel("Monto incorrecto").check();
    await admin.getByRole("button", { name: "Confirmar rechazo" }).click();
    await expect(admin.getByText("No quedan pagos por revisar.")).toBeVisible();
    expect(await correo(LIDER, /No pudimos aprobar/)).toContain("Monto incorrecto");
  });

  await test.step("el líder corrige y sube otro comprobante", async () => {
    await lider.goto("/equipo");
    await expect(lider.getByText("No pudimos aprobar tu pago: Monto incorrecto")).toBeVisible();
    const comprobante = lider.getByLabel("Comprobante de pago");
    const enviar = lider.getByRole("button", { name: "Enviar comprobante" });
    // Un programa con nombre de imagen: el navegador lo deja pasar, el servidor no
    await comprobante.setInputFiles({ name: "pago.png", mimeType: "image/png", buffer: Buffer.from("MZ\x90\0programa") });
    await enviar.click();
    await expect(lider.locator("#archivo-error")).toBeVisible();
    // Sin pasar por la página, el límite de tamaño también lo pone el servidor
    const pesado = await lider.request.post("/api/equipo/comprobante", {
      headers: { Origin: new URL(lider.url()).origin },
      multipart: {
        archivo: {
          name: "pago.png",
          mimeType: "image/png",
          buffer: Buffer.concat([PNG.subarray(0, 8), Buffer.alloc(5.1 * 2 ** 20)]),
        },
      },
    });
    expect(pesado.status()).toBe(413);
    await comprobante.setInputFiles({ name: "pago.pdf", mimeType: "application/pdf", buffer: PDF });
    await enviar.click();
    await expect(lider.getByText("Finanzas está revisando tu pago.")).toBeVisible();

    await lider.getByRole("link", { name: "Corregir datos" }).click();
    await lider.getByLabel("Integrante 2: nombres").fill("Beto Ruiz Vaca");
    await lider.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(lider.getByText("Beto Ruiz Vaca")).toBeVisible();
  });

  await test.step("finanzas ve el PDF y aprueba", async () => {
    await abrirEquipo();
    await admin.getByRole("button", { name: "Ver PDF" }).click();
    await expect(admin.getByTitle("Comprobante en PDF")).toBeVisible();
    await admin.getByRole("button", { name: "Aprobar pago" }).click();
    await expect(admin.getByText("No quedan pagos por revisar.")).toBeVisible();
    await correo(LIDER, /está dentro/);
    await lider.goto("/equipo");
    await expect(lider.getByText("Tu equipo está dentro.")).toBeVisible();
  });

  await test.step("un aviso llega al panel del líder", async () => {
    await admin.goto("/admin/avisos");
    await admin.getByLabel("Título").fill("Aviso de prueba");
    await admin.getByLabel("Contenido").fill("Texto del aviso");
    await admin.getByRole("button", { name: "Publicar" }).click();
    await expect(admin.getByText("Aviso publicado.")).toBeVisible();
    await lider.reload();
    await expect(lider.getByRole("heading", { name: "Aviso de prueba" })).toBeVisible();
  });

  await test.step("el reto no se ve hasta que se libera", async () => {
    await admin.goto("/admin/reto");
    await admin.getByLabel("Título").fill("Reto secreto");
    await admin.getByLabel("Descripción del reto").fill("Construyan algo útil");
    await admin.getByRole("button", { name: "Guardar borrador" }).click();
    await expect(admin.getByText("Reto guardado.")).toBeVisible();
    await lider.goto("/equipo/reto");
    await expect(lider.getByRole("heading", { name: "El reto" })).toBeVisible();
    expect(await lider.content()).not.toContain("Reto secreto");

    await guardarFechas({
      "Cierre de inscripciones": minutos(-30),
      "Inicio del evento": minutos(-10),
      "Cierre de entregas": minutos(120),
      "Fin del evento": minutos(180),
    });
    await lider.reload();
    expect(await lider.content()).not.toContain("Reto secreto");
    await admin.goto("/admin/reto");
    await admin.getByRole("button", { name: "Liberar reto" }).click();
    await admin.getByRole("button", { name: "Confirmar liberación" }).click();
    await expect(admin.getByText("Reto liberado.")).toBeVisible();
    await lider.reload();
    await expect(lider.getByRole("heading", { name: "Reto secreto" })).toBeVisible();
    await correo(LIDER, /reto ya está disponible/);
  });

  await test.step("el equipo entrega dos versiones y vale la última", async () => {
    await lider.goto("/equipo/entrega");
    await expect(lider.getByRole("timer")).toContainText(/^[12] h/);
    await lider.getByLabel("Repositorio").fill("https://github.com/killa/lab");
    await lider.getByLabel("PDF", { exact: true }).setInputFiles({ name: "p.pdf", mimeType: "application/pdf", buffer: PDF });
    await lider.getByRole("button", { name: "Entregar" }).click();
    await expect(lider.getByText("Versión 1 (es la que vale)")).toBeVisible();
    await lider.getByLabel("Enlace", { exact: true }).fill("https://ejemplo.com/presentacion");
    await lider.getByRole("button", { name: "Entregar" }).click();
    await expect(lider.getByText("Versión 2 (es la que vale)")).toBeVisible();
    await expect(lider.getByText(/^Versión 1/)).toBeVisible();

    await admin.goto("/admin/entregas");
    await admin.getByLabel("Notas").fill("Revisada en la prueba");
    await admin.getByRole("checkbox", { name: "Revisada" }).check();
    await admin.getByRole("button", { name: "Guardar revisión" }).click();
    await expect(admin.getByText("Revisión guardada.")).toBeVisible();
  });

  await test.step("un rol creado en el panel solo ve lo suyo y pide código", async () => {
    await admin.goto("/admin/cuentas");
    await admin.getByLabel("Identificador", { exact: true }).fill("mesa");
    const nuevoRol = admin.locator("form", { has: admin.locator("#nuevo-rol-id") });
    await nuevoRol.getByLabel("Nombre del rol").fill("Mesa de ayuda");
    await nuevoRol.getByLabel("Ver equipos, su contacto").check();
    await nuevoRol.getByLabel("Pedir un código por correo").check();
    await nuevoRol.getByRole("button", { name: "Crear rol" }).click();
    const cuenta = admin.locator("form", { has: admin.locator("#nueva-cuenta-correo") });
    await cuenta.getByLabel("Rol").selectOption("mesa");
    await cuenta.getByLabel("Correo").fill("mesa@pruebas.ec");
    await cuenta.getByLabel("Nombre").fill("Mesa Uno");
    await cuenta.getByLabel("Contraseña temporal").fill(CLAVE_INICIAL);
    await cuenta.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(admin.getByText("Cuenta creada.")).toBeVisible();

    const mesa = await abrir(browser, problemas);
    await mesa.goto("/panel-de-pruebas");
    await mesa.getByLabel("Correo").fill("mesa@pruebas.ec");
    await mesa.getByLabel("Contraseña").fill(CLAVE_INICIAL);
    const desde = Date.now() - 1000;
    await mesa.getByRole("button", { name: "Entrar" }).click();
    await mesa.getByLabel("Código").fill(await codigo("mesa@pruebas.ec", desde));
    await mesa.getByRole("button", { name: "Entrar" }).click();
    await mesa.getByLabel("Contraseña actual").fill(CLAVE_INICIAL);
    await mesa.getByLabel("Contraseña nueva").fill(CLAVE);
    await mesa.getByRole("button", { name: "Guardar" }).click();
    await expect(mesa.getByRole("navigation", { name: "Secciones" }).getByRole("link")).toHaveText(["Equipos"]);
    await mesa.goto("/admin/cuentas");
    await expect(mesa).toHaveURL(/\/admin$/);
    expect((await mesa.request.get("/api/admin/cuentas")).status()).toBe(403);
  });

  await test.step("salir cierra la sesión", async () => {
    await lider.goto("/equipo");
    await lider.getByRole("button", { name: "Salir" }).click();
    await expect(lider).toHaveURL(/\/$/);
    expect((await lider.request.get("/api/equipo")).status()).toBe(401);
  });

  // Se dejan abiertas las inscripciones para revisar las páginas
  await guardarFechas({
    "Fin del evento": minutos(11 * DIA + 180),
    "Cierre de entregas": minutos(11 * DIA),
    "Inicio del evento": minutos(10 * DIA),
    "Cierre de inscripciones": minutos(5 * DIA),
  });
  expect(problemas).toEqual([]);
});
