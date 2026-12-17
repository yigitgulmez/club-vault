import { NextResponse, type NextRequest } from "next/server";
import { apiError, handleZodError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import {
  ClubServiceError,
  clubConflictResponse,
  clubSelect,
  setClubPresident,
  uniqueViolationFields,
} from "@/lib/clubs";
import { prisma } from "@/lib/prisma";
import { assignPresidentSchema, clubIdParamSchema } from "@/lib/validations";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * PATCH /api/clubs/[id]/president — ADMIN: başkan atar / değiştirir / kaldırır.
 * Eski ve yeni başkanın rolleri aynı transaction içinde güncellenir.
 */
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const auth = await requireRole(req, ["ADMIN"]);
    if (auth.response) return auth.response;

    const parsedParams = clubIdParamSchema.safeParse(await params);
    if (!parsedParams.success) return handleZodError(parsedParams.error);
    const clubId = parsedParams.data.id;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError("Geçersiz istek gövdesi", 400);
    }

    const parsed = assignPresidentSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    const { presidentId } = parsed.data;

    const club = await prisma.$transaction(async (tx) => {
      await setClubPresident(tx, clubId, presidentId);
      return tx.club.findUniqueOrThrow({ where: { id: clubId }, select: clubSelect });
    });

    return NextResponse.json(club, { status: 200 });
  } catch (err) {
    if (err instanceof ClubServiceError) return err.toResponse();
    const fields = uniqueViolationFields(err);
    if (fields) return clubConflictResponse(fields);
    console.error("club president PATCH error", err);
    return apiError("Sunucu hatası", 500);
  }
}
