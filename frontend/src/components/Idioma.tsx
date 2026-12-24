"use client";

import type { ReactNode } from "react";
import { I18nProvider } from "react-aria-components";

/** Los componentes con calendario y listas hablan español aunque el navegador esté en otro idioma. */
export function Idioma({ children }: { children: ReactNode }) {
  return <I18nProvider locale="es-EC">{children}</I18nProvider>;
}
