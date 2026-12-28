import { describe, expect, it } from "vitest";
import { type EstadoEvaluacion, momento, textoAlerta } from "./Evaluacion";

const base: EstadoEvaluacion = {
  activa: true,
  plazo_cerrado: true,
  por_congelar: 0,
  sin_codigo: [],
  pendientes: 0,
  enviadas: 0,
  calificadas: 0,
  fallidas: 0,
  omitir_fallidas: false,
  iniciada_en: null,
  cerrada_en: null,
  terminada_en: null,
  enlace: null,
  ultimo_error: null,
};
const HORA = "2027-02-05T20:05:00Z";

describe("momento de la evaluación", () => {
  it("antes de enviar", () => {
    expect(momento({ ...base, plazo_cerrado: false }, 3)).toEqual({
      texto: "Podrás enviar las entregas a SkillProof cuando pase la hora límite.",
      acciones: [],
      trabajando: false,
    });
    expect(momento({ ...base, por_congelar: 2 }, 3)).toMatchObject({
      texto: "Guardando el código de los equipos. Faltan 2.",
      acciones: [],
      trabajando: true,
    });
    expect(momento(base, 3)).toMatchObject({ acciones: ["iniciar"], trabajando: false });
    expect(momento(base, 0)).toMatchObject({ texto: "Ninguna entrega tiene código para enviar.", acciones: [] });
  });

  it("mientras se envía y se califica", () => {
    const enviando = { ...base, iniciada_en: HORA, pendientes: 2, enviadas: 3 };
    expect(momento(enviando, 5)).toMatchObject({ texto: "Enviadas 3 de 5.", acciones: [], trabajando: true });
    const calificando = { ...base, iniciada_en: HORA, cerrada_en: HORA, enviadas: 1, calificadas: 4 };
    expect(momento(calificando, 5)).toMatchObject({
      texto: "SkillProof está analizando el código. Calificadas 4 de 5.",
      acciones: [],
      trabajando: true,
    });
  });

  it("si algo falla, decide una persona", () => {
    const conFallas = { ...base, iniciada_en: HORA, enviadas: 4, fallidas: 1 };
    expect(momento(conFallas, 5)).toEqual({
      texto: "1 entrega no se pudo enviar.",
      acciones: ["reintentar", "continuar"],
      trabajando: false,
    });
    // Sin ninguna enviada no hay con qué continuar
    expect(momento({ ...conFallas, enviadas: 0 }, 5)).toMatchObject({ acciones: ["reintentar"] });
    // Una vez decidido, no se ofrece otra vez
    expect(momento({ ...conFallas, omitir_fallidas: true }, 5)).toEqual({
      texto: "Cerrando el envío con 4 entregas. Las que fallaron las revisa el jurado.",
      acciones: [],
      trabajando: true,
    });
  });

  it("al terminar", () => {
    const fin = { ...base, iniciada_en: HORA, cerrada_en: HORA, terminada_en: HORA, calificadas: 5 };
    expect(momento(fin, 5)).toEqual({ texto: "Análisis terminado.", acciones: ["consultar"], trabajando: false });
  });
});

it("una alerta pide revisar y nunca afirma que hubo copia", () => {
  const alerta = { codigo: "HS-0004", senal: "shared_code", puntaje: 0.72, texto: "Código parecido al de" };
  expect(textoAlerta(alerta)).toBe("Código parecido al de HS-0004 (72 %). Revísalo antes de decidir.");
});
