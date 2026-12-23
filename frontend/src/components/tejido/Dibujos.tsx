import { celdasFaja, corazon, enTramos, faja, type Tejido, type Trazo } from "./tejido";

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

/** Banda decorativa en tramos, para tejerla a lo ancho. */
export function FajaPorTramos({ nombre, tramos, className }: { nombre: string; tramos: number; className?: string }) {
  const partes = enTramos(celdasFaja(nombre, 5), tramos);
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox={`0 0 ${partes[0].ancho} ${partes[0].alto}`}
      fill="none"
      strokeWidth={5.5}
      strokeLinecap="round"
    >
      {partes.map((parte, i) => (
        <g key={i} data-tramo={i}>
          {parte.filas.map(({ indice, trazos }) => (
            <Trazos key={indice} trazos={trazos} />
          ))}
        </g>
      ))}
    </svg>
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
