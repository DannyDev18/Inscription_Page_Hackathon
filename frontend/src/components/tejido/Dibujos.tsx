import { corazon, faja, type Tejido, type Trazo } from "./tejido";

function Trazos({ trazos }: { trazos: Trazo[] }) {
  return trazos.map(({ d, hilo, color }) => <path key={`${hilo} ${color}`} d={d} stroke={color} />);
}

function Lienzo({
  tejido,
  etiqueta,
  className,
  children,
}: {
  tejido: Tejido;
  etiqueta: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <svg
      role="img"
      aria-label={etiqueta}
      className={className}
      viewBox={`-4 -4 ${tejido.ancho + 8} ${tejido.alto + 8}`}
      fill="none"
      strokeWidth={5.5}
      strokeLinecap="round"
    >
      {children}
    </svg>
  );
}

const porFilas = (tejido: Tejido) =>
  tejido.filas.map(({ indice, trazos }) => (
    <g key={indice} data-fila={indice}>
      <Trazos trazos={trazos} />
    </g>
  ));

export function Faja({
  nombre,
  integrantes,
  className,
}: {
  nombre: string;
  integrantes: number;
  className?: string;
}) {
  const tejido = faja(nombre, integrantes);
  return (
    <Lienzo tejido={tejido} etiqueta={`Faja del equipo ${nombre}`} className={className}>
      {porFilas(tejido)}
    </Lienzo>
  );
}

/** Con separarHilos agrupa por hilo, para poder moverlos uno por uno. */
export function Corazon({ separarHilos, className }: { separarHilos?: number; className?: string }) {
  const tejido = corazon(separarHilos);
  return (
    <Lienzo tejido={tejido} etiqueta="Corazón tejido con hilos de colores" className={className}>
      {separarHilos
        ? Array.from({ length: separarHilos }, (_, hilo) => (
            <g key={hilo} data-hilo={hilo}>
              {tejido.filas.map(({ indice, trazos }) => (
                <Trazos key={indice} trazos={trazos.filter((trazo) => trazo.hilo === hilo)} />
              ))}
            </g>
          ))
        : porFilas(tejido)}
    </Lienzo>
  );
}
