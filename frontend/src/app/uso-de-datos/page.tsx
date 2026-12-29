import type { Metadata } from "next";
import { Marco } from "@/components/Marco";
import { Mensaje } from "@/components/ui";
import { leerEvento } from "@/lib/api/servidor";

export const metadata: Metadata = { title: "Uso de los datos" };

export default async function UsoDeDatos() {
  const textos = (await leerEvento())?.textos ?? {};
  const { datos_responsable: responsable, datos_base_legal: base, datos_plazo: plazo, datos_evaluacion: evaluacion } = textos;
  const porConfirmar = "La organización todavía no lo publica.";

  const secciones: [string, React.ReactNode][] = [
    ["Quién es el responsable", responsable ?? porConfirmar],
    [
      "Qué datos pedimos",
      "Del líder: nombres y apellidos, correo y celular. De los demás integrantes: solo nombres y apellidos. Del equipo: universidad, semestre, y el comprobante, el número y la fecha del pago. No pedimos cédula, fecha de nacimiento ni datos de salud.",
    ],
    ["Para qué los usamos", "Para inscribir al equipo, verificar el pago, comunicarnos con el líder y registrar el ingreso al evento."],
    ["Base legal", base ?? porConfirmar],
    ["Cuánto tiempo los guardamos", plazo ?? porConfirmar],
    [
      "Quién los ve",
      "Las personas de la organización, según su función. Los comprobantes solo los ven quienes revisan pagos. Intervienen el servidor donde se aloja la página, Cloudflare, por donde pasa el tráfico, y el proveedor que envía los correos.",
    ],
    ...(evaluacion ? ([["Entrega y evaluación del proyecto", evaluacion]] as [string, React.ReactNode][]) : []),
    ["Si no los entregas o son incorrectos", "No podremos inscribir a tu equipo, confirmar el pago o avisarte de los cambios."],
    [
      "Tus derechos",
      "Puedes pedir acceso a tus datos, corregirlos, eliminarlos, oponerte a su uso, limitarlo, llevártelos y retirar tu permiso. El líder puede corregir los datos y retirar al equipo desde su panel. Para lo demás, escribe al responsable: responderá en un máximo de 15 días.",
    ],
    [
      "Decisiones automáticas y reclamos",
      "No tomamos decisiones automáticas sobre las personas. Si no estás de acuerdo con la respuesta, puedes reclamar ante la Superintendencia de Protección de Datos Personales.",
    ],
  ];

  return (
    <Marco>
      <h1 className="mb-6 text-3xl font-bold">Uso de los datos</h1>
      {(!responsable || !base || !plazo) && (
        <Mensaje>Este texto es un borrador: falta la aprobación de la organización.</Mensaje>
      )}
      <div className="mt-6 space-y-6">
        {secciones.map(([titulo, texto]) => (
          <section key={titulo}>
            <h2 className="text-xl font-bold">{titulo}</h2>
            <p className="whitespace-pre-line">{texto}</p>
          </section>
        ))}
      </div>
    </Marco>
  );
}
