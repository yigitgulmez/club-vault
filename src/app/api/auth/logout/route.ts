import { NextResponse, type NextRequest } from "next/server";
import { apiError } from "@/lib/api-error";
import { REFRESH_COOKIE, clearAuthCookies } from "@/lib/auth/cookies";
import { hashToken } from "@/lib/auth/jwt";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(REFRESH_COOKIE)?.value;

  try {
    if (token) {
      await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(token) } });
    }
  } catch (err) {
    console.error("logout error", err);
    return apiError("Sunucu hatası", 500);
  }

  const res = NextResponse.json({ message: "Çıkış yapıldı" }, { status: 200 });
  clearAuthCookies(res);
  return res;
}