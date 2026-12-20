import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ACCESS_COOKIE } from "./cookies";
import {
  REFRESH_TOKEN_TTL_SECONDS,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  type Role,
} from "./jwt";

export const publicUserSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  studentNumber: true,
  role: true,
} as const;

/**
 * Access + Refresh token üretir. Refresh token'ın SHA-256 hash'i DB'ye yazılır.
 * `tx` verilirse (ör. rotation) aynı transaction içinde çalışır.
 */
export async function issueTokens(
  user: { id: string; role: Role },
  db: Pick<typeof prisma, "refreshToken"> = prisma,
): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = await signAccessToken({ sub: user.id, role: user.role });
  const refreshToken = await signRefreshToken(user.id);
  await db.refreshToken.create({
    data: {
      tokenHash: hashToken(refreshToken),
      userId: user.id,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
    },
  });
  return { accessToken, refreshToken };
}

/**
 * İsteğin access cookie'sinden oturumu doğrular ve güncel kullanıcıyı döner.
 * Rol her zaman DB'den okunur (token'daki role güvenilmez). Oturum yoksa `null`.
 */
export async function getSessionUser(req: NextRequest) {
  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  const payload = await verifyAccessToken(token);
  if (!payload) return null;

  return prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      ...publicUserSelect,
      presidedClub: { select: { id: true, name: true } },
    },
  });
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;