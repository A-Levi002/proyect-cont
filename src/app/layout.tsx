import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./site.css";
import "./panel.css";

export const metadata: Metadata = {
  title: {
    default: "Pollería El Buen Sabor · Pollo a la broaster en Cochabamba",
    template: "%s · Pollería El Buen Sabor",
  },
  description:
    "Pollo a la broaster recién hecho en Cochabamba. Pollos El Dorado: pedidos para llevar y atención en local. Av. Reducto, entre Loa y Cochabamba.",
  icons: {
    icon: "/img/logo-pollo.jpg",
    shortcut: "/img/logo-pollo.jpg",
    apple: "/img/logo-pollo.jpg",
  },
};

export const viewport: Viewport = {
  themeColor: "#2e9bd6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Anton&family=Figtree:wght@400;500;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
