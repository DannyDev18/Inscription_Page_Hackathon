import { ANCHO, COLOR_TECLA, conLetraOscura, palabras, pulsaciones, TECLAS, tonoDe } from "./teclas";

const LADO = 60;
const HUECO = 6;

/** El teclado de los afiches. `texto` deja encendidas las teclas con que se escribe. Es un adorno: no se anuncia. */
export function Teclado({ texto = "", className }: { texto?: string; className?: string }) {
  const encendidas = new Set(pulsaciones(texto));
  return (
    <svg
      aria-hidden="true"
      viewBox={`-16 -16 ${ANCHO * LADO + 26} ${5 * LADO + 34}`}
      className={className}
      textAnchor="middle"
      fontWeight={600}
    >
      <rect x={-16} y={-16} width={ANCHO * LADO + 26} height={5 * LADO + 34} rx={22} className="fill-noche" />
      <rect
        x={-15}
        y={-15}
        width={ANCHO * LADO + 24}
        height={5 * LADO + 32}
        rx={21}
        strokeWidth={2}
        className="fill-none stroke-brillo/50"
      />
      {TECLAS.map(({ id, texto: letra, x, y, ancho }) => {
        const caja = { x: x * LADO, y: y * LADO, width: ancho * LADO - HUECO, height: LADO - HUECO, rx: 9 };
        const rotulo = {
          x: caja.x + caja.width / 2,
          y: caja.y + 34,
          fontSize: letra.length === 1 ? 22 : 13,
        };
        const encendida = encendidas.has(id);
        return (
          <g key={id}>
            <rect {...caja} y={caja.y + 5} className="fill-indigo" />
            <g data-tecla={id}>
              <rect {...caja} strokeWidth={1.5} className="fill-marino stroke-brillo/60" />
              <text {...rotulo} className="fill-claro/80">
                {letra}
              </text>
              <g data-luz={id} data-encendida={encendida || undefined} opacity={encendida ? 1 : 0}>
                <rect {...caja} fill={COLOR_TECLA[tonoDe(id)]} />
                <text {...rotulo} className={conLetraOscura(tonoDe(id)) ? "fill-noche" : "fill-claro"}>
                  {letra}
                </text>
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** El nombre de un equipo escrito en teclas, con la inicial de cada palabra encendida. */
export function Placa({ nombre }: { nombre: string }) {
  return (
    <div role="img" aria-label={`Placa del equipo ${nombre}`} className="flex flex-wrap gap-x-6 gap-y-3 font-semibold">
      {palabras(nombre).map((letras, i) => (
        <span key={i} className="flex flex-wrap gap-1.5">
          {letras.map((letra, j) => (
            <span
              key={j}
              className={`tecla-nueva inline-flex h-11 min-w-10 items-center justify-center rounded-lg px-2 text-xl sm:h-13 sm:min-w-12 sm:text-2xl ${
                j === 0
                  ? "bg-ambar text-noche shadow-[0_5px_0_color-mix(in_srgb,var(--ambar)_65%,#000)]"
                  : "border border-brillo/60 bg-marino text-claro shadow-[0_5px_0_var(--indigo)]"
              }`}
            >
              {letra}
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}
