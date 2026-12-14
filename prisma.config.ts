import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma CLI Node üzerinde çalıştığı için `.env` dosyasını (varsa) yerleşik
// `process.loadEnvFile` ile yüklüyoruz; ek `dotenv` paketine gerek yok.
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "bun prisma/seed.ts",
  },
  datasource: {
    // `env()` yerine process.env: `validate` / `generate` gibi DB gerektirmeyen
    // komutlar `.env` olmadan da (örn. CI) çalışabilsin.
    url: process.env.DATABASE_URL ?? "",
  },
});
