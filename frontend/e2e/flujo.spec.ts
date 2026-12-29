import { type Browser, expect, type Locator, type Page, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { aCampoFecha } from "../src/lib/formato";

const BUZON = process.env.URL_BUZON ?? "http://localhost:3225";
const ADMIN = "admin@pruebas.ec";
const CLAVE_INICIAL = "clave inicial de pruebas";
const CLAVE = "una frase larga para entrar";
const LIDER = "ana@pruebas.ec";
const EQUIPO = "Killa Lab";
const PNG = readFileSync("src/app/opengraph-image.png");
const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
);

const minutos = (n: number) => aCampoFecha(new Date(Date.now() + n * 60_000).toISOString());
const DIA = 24 * 60;
const HOY = minutos(0).slice(0, 10);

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

/** Escribe una fecha («2027-01-19» o «2027-01-19T08:00») en un campo por segmentos. */
async function escribirFecha(pagina: Page, id: string, valor: string) {
  const [ano, mes, dia, hora, minuto] = valor.split(/[-T:]/);
  const partes = { day: dia, month: mes, year: ano, hour: hora, minute: minuto };
  for (const [tipo, texto] of Object.entries(partes)) {
    if (!texto) continue;
    await pagina.locator(`[data-campo="${id}"] [data-type="${tipo}"]`).click();
    await pagina.keyboard.type(texto);
  }
}

/** Pulsa el botón de la ventana de confirmación. */
const confirmar = (pagina: Page, accion: string) =>
  pagina.getByRole("alertdialog").getByRole("button", { name: accion, exact: true }).click();

async function elegir(pagina: Page, zona: Page | Locator, etiqueta: string, opcion: string | RegExp) {
  await zona.getByRole("button", { name: new RegExp(`${etiqueta}$`) }).click();
  await pagina.getByRole("option", { name: opcion }).click();
}

const claveNueva = async (pagina: Page) => {
  await pagina.getByLabel("Contraseña nueva", { exact: true }).fill(CLAVE);
  await pagina.getByLabel("Repite la contraseña nueva", { exact: true }).fill(CLAVE);
};

test("un equipo se inscribe, paga, recibe el reto y entrega", async ({ browser }) => {
  test.setTimeout(300_000);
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
    await admin.getByLabel("Contraseña", { exact: true }).fill(CLAVE_INICIAL);
    await admin.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(admin).toHaveURL(/\/admin\/clave$/);
    await admin.goto("/admin/equipos");
    await expect(admin).toHaveURL(/\/admin\/clave$/);
    await admin.getByLabel("Contraseña actual", { exact: true }).fill(CLAVE_INICIAL);
    await claveNueva(admin);
    await admin.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(admin).toHaveURL(/\/admin$/);
    await expect(admin.getByRole("navigation", { name: "Secciones" }).first()).toBeVisible();
  });

  await test.step("sin fechas no hay inscripción", async () => {
    await lider.goto("/");
    await expect(lider.getByRole("link", { name: "Inscribir a mi equipo" })).toHaveCount(0);
    await lider.goto("/inscripcion");
    await expect(lider.getByRole("button", { name: "Continuar" })).toHaveCount(0);
  });

  async function guardarFechas(fechas: Record<string, string>, campos: Record<string, string> = {}) {
    await admin.goto("/admin/fechas");
    for (const [id, valor] of Object.entries(fechas)) await escribirFecha(admin, id, valor);
    for (const [etiqueta, valor] of Object.entries(campos)) await admin.getByLabel(etiqueta).fill(valor);
    await admin.getByRole("button", { name: "Guardar cambios" }).click();
    // Con las inscripciones abiertas pide confirmar
    const pregunta = admin.getByRole("alertdialog");
    const listo = admin.getByText("Fechas y costo guardados.");
    await expect(pregunta.or(listo)).toBeVisible();
    if (await pregunta.isVisible()) await confirmar(admin, "Guardar cambios");
    await expect(listo).toBeVisible();
  }

  await test.step("el admin publica fechas y costo, y no puede ponerlas en desorden", async () => {
    await guardarFechas(
      {
        inscripcion_abre: minutos(-DIA),
        inscripcion_cierra: minutos(5 * DIA),
        inicia: minutos(10 * DIA),
        entrega_cierra: minutos(11 * DIA),
        termina: minutos(11 * DIA + 180),
      },
      { "Costo en dólares": "25", "Mínimo de personas": "1", "Máximo de personas": "5" },
    );
    await admin.reload();
    await escribirFecha(admin, "inscripcion_cierra", minutos(12 * DIA));
    await admin.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(admin.locator("[data-campo=inscripcion_cierra], [data-campo=inicia]").locator("..").getByText(/después|antes/).first()).toBeVisible();
    await expect(admin.getByText("Fechas y costo guardados.")).toHaveCount(0);
  });

  await test.step("la cuenta para pagar está publicada y se cambia desde el panel", async () => {
    await lider.goto("/");
    const datos = lider.locator("#inscripcion");
    await expect(datos.getByText("Banco Pichincha")).toBeVisible();
    await expect(datos.getByText("2215466788")).toBeVisible();
  });

  await test.step("el admin publica los textos de cada grupo", async () => {
    const grupos: Record<string, Record<string, string[][]>> = {
      "Inscripción y pago": { formas_pago: [["Banco de prueba", "Cuenta 0001"]] },
      "Reglas y premios": {
        reglas: [["Regla de prueba uno"], ["Regla de prueba dos"]],
        criterios: [["Criterio A", "60 %"], ["Criterio B", "40 %"]],
        premios: [["Premio de prueba", "Detalle de prueba"]],
        preguntas: [["¿Pregunta de prueba?", "Respuesta de prueba"]],
      },
    };
    for (const [grupo, textos] of Object.entries(grupos)) {
      await admin.goto("/admin/contenido");
      await admin.getByRole("navigation", { name: "Grupos de contenido" }).getByRole("link", { name: grupo }).click();
      await expect(admin).toHaveURL(/grupo=/);
      for (const [clave, filas] of Object.entries(textos)) {
        const tarjeta = admin.locator("section", { has: admin.locator(`[id="${clave}"], [id^="${clave}-fila-"], [data-campo="${clave}"]`) }).last();
        for (const [i, fila] of filas.entries()) {
          const celdas = tarjeta.locator(`[id="${clave}"], [id^="${clave}-fila-"]`);
          const ancho = fila.length;
          if ((await celdas.count()) < (i + 1) * ancho) await tarjeta.getByRole("button", { name: "+ Agregar" }).click();
          for (const [j, celda] of fila.entries()) await celdas.nth(i * ancho + j).fill(celda);
        }
        const visible = tarjeta.getByRole("switch", { name: "Visible en la web" });
        if (!(await visible.isChecked())) await tarjeta.getByText("Visible en la web").click();
      }
      await admin.getByRole("button", { name: "Guardar cambios" }).click();
      await expect(admin.getByText("Cambios guardados.")).toBeVisible();
    }
    await lider.goto("/reglas");
    await expect(lider.getByText("Regla de prueba dos")).toBeVisible();
    await lider.goto("/");
    await expect(lider.locator("#inscripcion").getByText("Banco de prueba")).toBeVisible();
    await expect(lider.locator("#inscripcion").getByText("Cuenta 0001")).toBeVisible();
  });

  await test.step("el líder inscribe a su equipo", async () => {
    await lider.goto("/");
    await lider.getByRole("link", { name: "Inscribir a mi equipo" }).first().click();
    await lider.getByRole("button", { name: "Continuar" }).click();
    await expect(lider.getByLabel("Nombre del equipo")).toBeFocused();
    // Lo que el QA logró inscribir: símbolos en el nombre y nombres de una sola letra
    await lider.getByLabel("Nombre del equipo").fill("<<<>>>");
    await lider.getByLabel("Nombre del equipo").blur();
    await expect(lider.locator("#nombre-error")).toBeVisible();
    await lider.getByLabel("Nombre del equipo").fill(EQUIPO);
    await lider.getByRole("combobox", { name: "Universidad" }).fill("UTA");
    await lider.getByRole("option", { name: /Universidad Técnica de Ambato/ }).click();
    await elegir(lider, lider, "Semestre", "5.º semestre");
    await lider.getByRole("button", { name: "Continuar" }).click();
    await lider.getByLabel("Líder: correo").fill("ana@gmial.com");
    await expect(lider.getByRole("button", { name: "ana@gmail.com" })).toBeVisible();
    await lider.getByLabel("Líder: correo").fill(LIDER);
    await lider.getByLabel("Líder: nombres").fill("A");
    await lider.getByLabel("Líder: número").fill("099 123 4567");
    await lider.getByRole("button", { name: "Agregar integrante" }).click();
    await lider.getByLabel("Integrante 2: nombres").fill("Beto Ruiz Mora");
    await lider.getByRole("button", { name: "Continuar" }).click();
    await expect(lider.locator("#lider_nombre-error")).toBeVisible();
    await lider.getByLabel("Líder: nombres").fill("Ana María Pérez");

    // El borrador sobrevive a una recarga y vuelve al paso donde estaba
    await lider.reload();
    await expect(lider.getByText("Recuperamos lo que escribiste")).toBeVisible();
    await expect(lider.getByLabel("Integrante 2: nombres")).toHaveValue("Beto Ruiz Mora");
    await lider.getByRole("button", { name: "Continuar" }).click();

    const comprobante = lider.getByLabel("Comprobante de pago");
    await comprobante.setInputFiles({ name: "pesado.png", mimeType: "image/png", buffer: Buffer.alloc(5.1 * 2 ** 20) });
    await lider.getByRole("button", { name: "Continuar" }).click();
    await expect(lider.getByRole("heading", { name: "3. El pago" })).toBeVisible();
    await expect(lider.locator("#numero-error")).toBeVisible();
    await lider.getByLabel("Número de comprobante").fill("PRUEBA-001");
    await escribirFecha(lider, "fecha_pago", HOY);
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
    await admin.goto("/admin/pagos");
    await admin.getByRole("link", { name: EQUIPO }).first().click();
    await expect(admin.getByRole("heading", { name: EQUIPO })).toBeVisible();
  }

  await test.step("se rechaza el pago con un motivo", async () => {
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
    await lider.getByLabel("Número de comprobante").fill("PRUEBA-002");
    await escribirFecha(lider, "fecha_pago", HOY);
    // Un programa con nombre de imagen: el navegador lo deja pasar, el servidor no
    await comprobante.setInputFiles({ name: "pago.png", mimeType: "image/png", buffer: Buffer.from("MZ\x90\0programa") });
    await enviar.click();
    await expect(lider.locator("#archivo-error")).toBeVisible();
    // Sin pasar por la página, el límite de tamaño también lo pone el servidor
    const pesado = await lider.request.post("/api/equipo/comprobante", {
      headers: { Origin: new URL(lider.url()).origin },
      multipart: {
        numero: "PRUEBA-002",
        fecha_pago: HOY,
        archivo: {
          name: "pago.png",
          mimeType: "image/png",
          buffer: Buffer.concat([PNG, Buffer.alloc(5.1 * 2 ** 20)]),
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
    await confirmar(admin, "Aprobar pago");
    await expect(admin.getByText("No quedan pagos por revisar.")).toBeVisible();
    await correo(LIDER, /está dentro/);
    await lider.goto("/equipo");
    await expect(lider.getByText("Tu equipo está dentro.")).toBeVisible();
  });

  await test.step("un aviso llega al panel del líder", async () => {
    await admin.goto("/admin/avisos");
    await admin.getByRole("button", { name: "+ Nuevo aviso" }).first().click();
    await admin.getByLabel("Título").fill("Aviso de prueba");
    await admin.getByLabel("Contenido").fill("Texto del aviso");
    await admin.getByRole("button", { name: "Publicar…" }).click();
    await confirmar(admin, "Publicar");
    await expect(admin.getByText("Aviso publicado.")).toBeVisible();
    await lider.reload();
    await expect(lider.getByRole("heading", { name: "Aviso de prueba" })).toBeVisible();
  });

  await test.step("el reto no se ve hasta que se libera", async () => {
    await admin.goto("/admin/reto");
    await admin.getByLabel("Título").fill("Reto secreto");
    await admin.getByLabel("Texto del reto").fill("Construyan algo útil");
    await admin.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(admin.getByText("Reto guardado.", { exact: true })).toBeVisible();
    await admin.getByLabel("Archivo nuevo").setInputFiles({ name: "bases.pdf", mimeType: "application/pdf", buffer: PDF });
    await admin.getByRole("button", { name: "Subir archivo" }).click();
    await expect(admin.getByText("Archivo subido.")).toBeVisible();
    await lider.goto("/equipo/reto");
    await expect(lider.getByRole("heading", { name: "El reto" })).toBeVisible();
    expect(await lider.content()).not.toContain("Reto secreto");

    await guardarFechas({
      inscripcion_cierra: minutos(-30),
      inicia: minutos(-10),
      entrega_cierra: minutos(120),
      termina: minutos(180),
    });
    await lider.reload();
    expect(await lider.content()).not.toContain("Reto secreto");
    await admin.goto("/admin/reto");
    await admin.getByRole("button", { name: "Publicar reto para los equipos" }).click();
    await confirmar(admin, "Publicar reto");
    await expect(admin.getByText(/^Reto publicado\./)).toBeVisible();
    await lider.reload();
    await expect(lider.getByRole("heading", { name: "Reto secreto" })).toBeVisible();
    const descarga = lider.waitForEvent("download");
    await lider.getByRole("link", { name: /bases\.pdf/ }).click();
    expect((await descarga).suggestedFilename()).toBe("bases.pdf");
    await correo(LIDER, /reto ya está disponible/);
  });

  await test.step("con la dirección de SkillProof visible se entrega allá y aquí no se recibe nada", async () => {
    const direccion = "https://skillproof.prueba.ec/e/hatari";
    const mostrar = async (visible: boolean, valor?: string) => {
      await admin.goto("/admin/contenido?grupo=Entrega%20del%20proyecto");
      const tarjeta = admin.locator("section", { has: admin.locator("#entrega_url") }).last();
      if (valor) await tarjeta.locator("#entrega_url").fill(valor);
      const visibleEnLaWeb = tarjeta.getByRole("switch", { name: "Visible en la web" });
      if ((await visibleEnLaWeb.isChecked()) !== visible) await tarjeta.getByText("Visible en la web").click();
      await admin.getByRole("button", { name: "Guardar cambios" }).click();
    };
    await mostrar(true, "http://sin-cifrar.prueba.ec");
    await expect(admin.getByText("Escribe un enlace completo que empiece con https://").first()).toBeVisible();
    await mostrar(true, direccion);
    await expect(admin.getByText("Cambios guardados.")).toBeVisible();

    await lider.goto("/equipo/entrega");
    await expect(lider.getByRole("link", { name: "Entregar en SkillProof" })).toHaveAttribute("href", direccion);
    await expect(lider.getByText(new RegExp(`^HS-\\d{4} ${EQUIPO}$`))).toBeVisible();
    await expect(lider.getByRole("button", { name: "Entregar" })).toHaveCount(0);
    const aqui = await lider.request.post("/api/equipo/entregas", {
      headers: { Origin: new URL(lider.url()).origin },
      multipart: { repositorio_url: "https://github.com/killa/lab", presentacion_url: "https://ejemplo.com/p" },
    });
    expect((await aqui.json()).codigo).toBe("entrega_externa");

    await admin.goto("/admin/entregas");
    await expect(admin.getByRole("link", { name: "Abrir SkillProof" })).toHaveAttribute("href", direccion);
    await expect(admin.getByRole("list", { name: "Correos por invitar" })).toContainText(LIDER);

    // Oculta, vuelve la entrega propia: es el respaldo
    await mostrar(false);
    await expect(admin.getByText("Cambios guardados.")).toBeVisible();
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
    await admin.getByRole("button", { name: /^Revisar/ }).first().click();
    await admin.getByLabel("Notas").fill("Revisada en la prueba");
    await admin.getByRole("checkbox", { name: "Revisada" }).check();
    await admin.getByRole("button", { name: "Guardar revisión" }).click();
    await expect(admin.getByText(`Revisión de ${EQUIPO} guardada.`)).toBeVisible();
  });

  await test.step("cerrado el plazo no se acepta otra entrega", async () => {
    await guardarFechas({ entrega_cierra: minutos(-1) });
    const tarde = await lider.request.post("/api/equipo/entregas", {
      headers: { Origin: new URL(lider.url()).origin },
      multipart: { repositorio_url: "https://github.com/killa/tarde", presentacion_url: "https://ejemplo.com/tarde" },
    });
    expect(tarde.status()).toBe(409);
    await lider.goto("/equipo/entrega");
    await expect(lider.getByRole("button", { name: "Entregar" })).toHaveCount(0);
  });

  /** Crea una cuenta y abre la invitación que llega por correo. */
  async function invitar(nombre: string, direccion: string, rol: string) {
    await admin.goto("/admin/cuentas");
    await admin.getByRole("button", { name: "+ Nueva cuenta" }).click();
    const ventana = admin.getByRole("dialog");
    await ventana.getByLabel("Nombre").fill(nombre);
    await ventana.getByLabel("Correo").fill(direccion);
    await elegir(admin, ventana, "Rol", rol);
    await admin.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(admin.getByText(/^Invitamos a/)).toBeVisible();
    const enlace = /\S+(\/cuenta\/clave#\S+)/.exec(await correo(direccion, /Crea tu contraseña/))![1];
    const persona = await abrir(browser, problemas);
    await persona.goto(enlace);
    await claveNueva(persona);
    await persona.getByRole("button", { name: "Guardar y entrar" }).click();
    await expect(persona).toHaveURL(/\/admin$/);
    return { persona, enlace };
  }
  const secciones = (pagina: Page) => pagina.getByRole("navigation", { name: "Secciones" }).first().getByRole("link");

  await test.step("un rol creado en el panel solo ve lo suyo y pide código", async () => {
    await admin.goto("/admin/roles/nuevo");
    await admin.getByLabel("Nombre del rol").fill("Mesa de ayuda");
    await admin.getByRole("checkbox", { name: "Ver los equipos y su contacto" }).check();
    await admin.getByText("Pedir un código por correo al entrar").click();
    await admin.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(admin).toHaveURL(/\/admin\/roles/);
    const { persona: mesa, enlace } = await invitar("Mesa Uno", "mesa@pruebas.ec", "Mesa de ayuda");
    await expect(secciones(mesa)).toHaveText(["Resumen", "Equipos"]);
    for (const ajena of ["cuentas", "contenido", "pagos", "auditoria"]) {
      await mesa.goto(`/admin/${ajena}`);
      await expect(mesa, ajena).not.toHaveURL(new RegExp(ajena));
    }
    for (const ruta of ["cuentas", "contenido", "auditoria"]) {
      expect((await mesa.request.get(`/api/admin/${ruta}`)).status(), ruta).toBe(403);
    }

    // El enlace sirve una vez, y después se entra con la contraseña y el código
    const otra = await abrir(browser, problemas);
    await otra.goto(enlace);
    await expect(otra.getByText("Pide otro desde")).toBeVisible();
    await otra.goto("/panel-de-pruebas");
    await otra.getByLabel("Correo").fill("mesa@pruebas.ec");
    await otra.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
    const desde = Date.now() - 1000;
    await otra.getByRole("button", { name: "Entrar", exact: true }).click();
    await otra.getByLabel("Código").fill(await codigo("mesa@pruebas.ec", desde));
    await otra.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(otra).toHaveURL(/\/admin$/);

    // Al desactivar la cuenta se cierran sus sesiones
    await admin.goto("/admin/cuentas");
    await admin.getByRole("button", { name: "Acciones de Mesa Uno" }).click();
    await admin.getByRole("menuitem", { name: /^Desactivar/ }).click();
    await confirmar(admin, "Desactivar");
    await expect.poll(async () => (await mesa.request.get("/api/admin/equipos")).status()).toBe(401);
  });

  await test.step("Finanzas y Organizador no entran a lo ajeno", async () => {
    const { persona: finanzas } = await invitar("Fina Uno", "finanzas@pruebas.ec", "Finanzas");
    await finanzas.goto("/admin/pagos");
    await expect(finanzas.getByRole("heading", { name: "Pagos por revisar" })).toBeVisible();
    const { persona: organiza } = await invitar("Orga Uno", "organiza@pruebas.ec", "Organizador");
    await organiza.goto("/admin/avisos");
    await expect(organiza.getByRole("heading", { name: "Avisos", exact: true })).toBeVisible();
    for (const persona of [finanzas, organiza]) {
      for (const ruta of ["cuentas", "auditoria"]) {
        await persona.goto(`/admin/${ruta}`);
        await expect(persona).not.toHaveURL(new RegExp(ruta));
        expect((await persona.request.get(`/api/admin/${ruta}`)).status()).toBe(403);
      }
    }
    expect((await organiza.request.get("/api/admin/parametros")).status()).toBe(403);
  });

  await test.step("salir cierra la sesión", async () => {
    await lider.goto("/equipo");
    await lider.getByRole("button", { name: "Salir" }).click();
    await expect(lider).toHaveURL(/\/$/);
    expect((await lider.request.get("/api/equipo")).status()).toBe(401);
  });

  // Se dejan abiertas las inscripciones para revisar las páginas
  await guardarFechas({
    termina: minutos(11 * DIA + 180),
    entrega_cierra: minutos(11 * DIA),
    inicia: minutos(10 * DIA),
    inscripcion_cierra: minutos(5 * DIA),
  });
  expect(problemas).toEqual([]);
});
