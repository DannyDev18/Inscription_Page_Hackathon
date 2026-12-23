import { Corazon } from "@/components/tejido/Dibujos";
import { evento, visible } from "@/contenido/evento";

const LINEAS = [
  { texto: "Hatary", ancho: 140 },
  { texto: "Shunko", ancho: 136.2 },
  { texto: "Innovation", ancho: 94.2 },
];

export default function Portada() {
  const lugar = visible(evento.lugar);
  const organiza = visible(evento.organiza);

  return (
    <main className="grid min-h-dvh items-center gap-10 bg-coch px-5 py-10 text-papel sm:px-10 lg:grid-cols-[auto_1fr] lg:gap-16 lg:px-16">
      <div>
        <h1 className="titulo" aria-label="Hatary Shunko Innovation">
          {LINEAS.map(({ texto, ancho }) => (
            <span key={texto} aria-hidden="true" style={{ fontStretch: `${ancho}%` }}>
              {texto}
            </span>
          ))}
        </h1>
        <p className="mt-8 max-w-md text-xl">
          Estamos preparando la página. Pronto abrimos las inscripciones.
        </p>
        {lugar && <p className="mt-6 max-w-md">{lugar}</p>}
        {organiza && <p className="mt-1 max-w-md">Organiza: {organiza}</p>}
      </div>
      <Corazon className="mx-auto h-auto w-full max-w-sm lg:max-w-2xl" />
    </main>
  );
}
