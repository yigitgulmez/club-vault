import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { apiError, handleZodError } from "@/lib/api-error";
import { requireRole, requireUser } from "@/lib/auth/guards";
import {
  ClubServiceError,
  clubConflictResponse,
  clubSelect,
  setClubPresident,
  uniqueViolationFields,
} from "@/lib/clubs";
import { prisma } from "@/lib/prisma";
import { createClubSchema } from "@/lib/validations";

/** GET /api/clubs — Girişli: tüm kulüpler + başkan özeti. */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if (auth.response) return auth.response;

    const clubs = await prisma.club.findMany({
      select: clubSelect,
      orderBy: { name: "asc" },
    });
    return NextResponse.json(clubs, { status: 200 });
  } catch (err) {
    unstable_rethrow(err); // Next.js iç sinyalleri (prerender bail-out vb.) yutulmaz.
    console.error("clubs GET error", err);
    return apiError("Sunucu hatası", 500);
  }
}

/** POST /api/clubs — ADMIN: kulüp oluşturur (opsiyonel başkan ataması ile). */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(req, ["ADMIN"]);
    if (auth.response) return auth.response;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError("Geçersiz istek gövdesi", 400);
    }

    const parsed = createClubSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    const { name, description, presidentId } = parsed.data;

    const club = await prisma.$transaction(async (tx) => {
      const existing = await tx.club.findUnique({ where: { name }, select: { id: true } });
      if (existing) {
        throw new ClubServiceError("Bu isimde bir kulüp zaten var", 409, {
          name: ["Bu isimde bir kulüp zaten var"],
        });
      }

      const created = await tx.club.create({
        data: { name, description: description || null },
        select: { id: true },
      });
      if (presidentId) await setClubPresident(tx, created.id, presidentId);

      return tx.club.findUniqueOrThrow({ where: { id: created.id }, select: clubSelect });
    });

    return NextResponse.json(club, { status: 201 });
  } catch (err) {
    if (err instanceof ClubServiceError) return err.toResponse();
    const fields = uniqueViolationFields(err);
    if (fields) return clubConflictResponse(fields);
    console.error("clubs POST error", err);
    return apiError("Sunucu hatası", 500);
  }
}
