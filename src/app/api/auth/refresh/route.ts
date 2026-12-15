import { NextResponse, type NextRequest } from "next/server";
import { apiError } from "@/lib/api-error";
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from "@/lib/auth/cookies";
import { hashToken, verifyRefreshToken } from "@/lib/auth/jwt";
import { issueTokens } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

function unauthorized() {
  const res = apiError("Geçersiz veya süresi dolmuş oturum", 401);
  clearAuthCookies(res);
  return res;
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get(REFRESH_COOKIE)?.value;
  if (!token) return unauthorized();

  const payload = await verifyRefreshToken(token);
  if (!payload) return unauthorized();

  const tokenHash = hashToken(token);

  try {
    // Rotation: eski token sil + yenisini oluştur (atomik). Silme `count === 0`
    // ise token zaten kullanılmış/geçersizdir (reuse koruması).
    const tokens = await prisma.$transaction(async (tx) => {
      const deleted = await tx.refreshToken.deleteMany({
        where: { tokenHash, userId: payload.sub, expiresAt: { gt: new Date() } },
      });
      if (deleted.count === 0) return null;

      const user = await tx.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, role: true },
      });
      if (!user) return null;

      return issueTokens(user, tx);
    });

    if (!tokens) return unauthorized();

    const res = NextResponse.json({ message: "Oturum yenilendi" }, { status: 200 });
    setAuthCookies(res, tokens);
    return res;
  } catch (err) {
    console.error("refresh error", err);
    return apiError("Sunucu hatası", 500);
  }
}