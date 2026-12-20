import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { apiError, handleZodError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { publicUserSelect } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { listUsersQuerySchema } from "@/lib/validations";

/** GET /api/users?search=... — ADMIN: kullanıcı listesi (başkan atama ekranı için). */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireRole(req, ["ADMIN"]);
    if (auth.response) return auth.response;

    const parsed = listUsersQuerySchema.safeParse({
      search: req.nextUrl.searchParams.get("search") ?? undefined,
    });
    if (!parsed.success) return handleZodError(parsed.error);
    const { search } = parsed.data;

    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { firstName: { contains: search, mode: "insensitive" } },
            { lastName: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { studentNumber: { contains: search, mode: "insensitive" } },
          ],
        }
      : {};

    // publicUserSelect: passwordHash vb. hassas alanlar asla dönmez.
    const users = await prisma.user.findMany({
      where,
      select: {
        ...publicUserSelect,
        createdAt: true,
        presidedClub: { select: { id: true, name: true } },
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    });

    return NextResponse.json(users, { status: 200 });
  } catch (err) {
    unstable_rethrow(err); // Next.js iç sinyalleri (prerender bail-out vb.) yutulmaz.
    console.error("users GET error", err);
    return apiError("Sunucu hatası", 500);
  }
}
