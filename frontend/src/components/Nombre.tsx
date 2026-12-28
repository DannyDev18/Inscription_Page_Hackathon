import { enLineas, separarNumero } from "./teclas";

/** El nombre del evento escrito como su logo: letra ancha, en dos líneas y con la edición en amarillo. */
export function Nombre({ texto, className = "" }: { texto: string; className?: string }) {
  const lineas = enLineas(texto);
  return (
    <span className={`inline-block leading-none font-black tracking-tight [font-stretch:118%] ${className}`}>
      {lineas.map((linea, i) => {
        const [palabras, numero] = separarNumero(linea);
        return (
          <span key={i} className="block whitespace-nowrap">
            {palabras}
            {numero && <span className="text-ambar">{numero}</span>}
            {numero && <span aria-hidden="true" className="ml-[0.1em] inline-block h-[0.13em] w-[0.55em] bg-ambar" />}{" "}
          </span>
        );
      })}
    </span>
  );
}
