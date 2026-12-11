import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: __dirname },
  // Dossier distinct : évite le cache Next verrouillé par Windows dans cet espace de travail.
  distDir: ".next-hotel-femi-check",
};

export default nextConfig;
