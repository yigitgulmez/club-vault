import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Proje kuralları elle yönetilen AGENTS.md / CLAUDE.md dosyalarındadır;
  // `next dev`in bu dosyalara otomatik blok eklemesini engelle.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
