import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { apiError, handleZodError } from "@/lib/api-error";
import { setAuthCookies } from "@/lib/auth/cookies";
import { hashPassword } from "@/lib/auth/password";
import { issueTokens, publicUserSelect } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Geçersiz istek gövdesi", 400);
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) return handleZodError(parsed.error as z.ZodError);
  const { firstName, lastName, email, studentNumber, password } = parsed.data;

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { studentNumber }] },
    select: { email: true },
  });
  if (existing) {
    return existing.email === email
      ? apiError("Bu e-posta zaten kayıtlı", 409, { email: ["Bu e-posta zaten kayıtlı"] })
      : apiError("Bu öğrenci numarası zaten kayıtlı", 409, {
          studentNumber: ["Bu öğrenci numarası zaten kayıtlı"],
        });
  }

  try {
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: { firstName, lastName, email, studentNumber, passwordHash }, // role: MEMBER (default)
      select: publicUserSelect,
    });
    const tokens = await issueTokens(user);
    const res = NextResponse.json(user, { status: 201 });
    setAuthCookies(res, tokens);
    return res;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return apiError("E-posta veya öğrenci numarası zaten kayıtlı", 409);
    }
    console.error("register error", err);
    return apiError("Sunucu hatası", 500);
  }
}