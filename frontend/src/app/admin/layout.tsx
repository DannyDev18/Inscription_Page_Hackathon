import type { Metadata } from "next";

export const metadata: Metadata = { title: "Administración", robots: { index: false, follow: false } };

export default function Admin({ children }: { children: React.ReactNode }) {
  return children;
}
