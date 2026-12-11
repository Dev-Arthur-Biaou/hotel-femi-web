import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/fraunces";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hotel Fêmi — Réservation en ligne, Savè (Bénin)",
  description: "Réservez votre chambre à l'Hotel Fêmi de Savè : nuit, journée, demi-journée ou à l'heure. Confirmation rapide par l'hôtel.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="grain min-h-screen antialiased">{children}</body>
    </html>
  );
}
