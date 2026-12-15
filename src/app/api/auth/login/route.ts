import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiError, handleZodError } from "@/lib/api-error";
import { setAuthCookies } from "@/lib/auth/cookies";
import { verifyPassword } from "@/lib/auth/password";
import { issueTokens, publicUserSelect } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Geçersiz istek gövdesi", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return handleZodError(parsed.error as z.ZodError);
  const { email, password } = parsed.data;

  try {
    const found = await prisma.user.findUnique({
      where: { email },
      select: { ...publicUserSelect, passwordHash: true },
    });
    const ok = found ? await verifyPassword(password, found.passwordHash) : false;
    if (!found || !ok) return apiError("E-posta veya şifre hatalı", 401);

    // passwordHash yanıta asla girmez.
    const { passwordHash: _omit, ...user } = found;
    void _omit;
    const tokens = await issueTokens(user);
    const res = NextResponse.json(user, { status: 200 });
    setAuthCookies(res, tokens);
    return res;
  } catch (err) {
    console.error("login error", err);
    return apiError("Sunucu hatası", 500);
  }
}