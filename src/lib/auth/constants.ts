/**
 * Edge-safe auth sabitleri. Bu dosya `node:crypto`, Prisma vb. Node'a özgü
 * bağımlılık İÇERMEMELİDİR; `src/middleware.ts` (Edge Runtime) tarafından import edilir.
 */
export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";
