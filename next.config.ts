import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // better-sqlite3 es un módulo nativo: no debe pasar por el bundler.
  serverExternalPackages: ["better-sqlite3"],
  // El sitio se sirve detrás de un túnel (Cloudflare) y también por LAN.
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
  // Evita que Next confunda el proyecto con un lockfile de un directorio superior.
  outputFileTracingRoot: path.join(process.cwd()),
};

export default nextConfig;
