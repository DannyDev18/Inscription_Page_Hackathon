import type { ReactNode } from "react";

const PIEZAS = /(\*\*[^*]+\*\*|https:\/\/[^\s<>"]+[^\s<>".,;:)])/g;

function enLinea(texto: string): ReactNode[] {
  return texto.split(PIEZAS).map((pieza, i) => {
    if (pieza.startsWith("**") && pieza.endsWith("**") && pieza.length > 4) return <strong key={i}>{pieza.slice(2, -2)}</strong>;
    if (pieza.startsWith("https://"))
      return (
        <a key={i} href={pieza} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-4">
          {pieza}
        </a>
      );
    return pieza;
  });
}

/** Formato simple: "# título", "- elemento", "**negrita**" y enlaces https. Nunca interpreta HTML. */
export function TextoConFormato({ texto }: { texto: string }) {
  const bloques: ReactNode[] = [];
  let lista: string[] = [];
  let parrafo: string[] = [];
  const cerrar = () => {
    if (parrafo.length)
      bloques.push(
        <p key={bloques.length} className="whitespace-pre-line">
          {enLinea(parrafo.join("\n"))}
        </p>,
      );
    if (lista.length)
      bloques.push(
        <ul key={bloques.length} className="list-disc space-y-1 pl-6">
          {lista.map((elemento, i) => (
            <li key={i}>{enLinea(elemento)}</li>
          ))}
        </ul>,
      );
    [lista, parrafo] = [[], []];
  };
  for (const linea of texto.split("\n")) {
    const titulo = /^#{1,3}\s+(.+)/.exec(linea);
    const elemento = /^\s*[-*]\s+(.+)/.exec(linea);
    if (titulo || !linea.trim() || (elemento ? parrafo.length : lista.length)) cerrar();
    if (titulo)
      bloques.push(
        <h2 key={bloques.length} className="pt-2 text-xl font-bold">
          {enLinea(titulo[1])}
        </h2>,
      );
    else if (elemento) lista.push(elemento[1]);
    else if (linea.trim()) parrafo.push(linea);
  }
  cerrar();
  return <div className="space-y-4 break-words">{bloques}</div>;
}
