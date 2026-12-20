import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { ApiServiceError, apiError, handleZodError } from "@/lib/api-error";
import { requireRole, requireUser } from "@/lib/auth/guards";
import { emptyToNull, equipmentPrismaErrorResponse, equipmentSelect } from "@/lib/equipment";
import { notifyNewStock } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { createEquipmentSchema, equipmentQuerySchema } from "@/lib/validations";

/**
 * GET /api/equipment?clubId=...&status=...&search=... — Girişli:
 * filtrelenmiş ekipman listesi + kulüp/başkan özeti + `hasStockAlert`.
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if (auth.response) return auth.response;
    const { user } = auth;

    const searchParams = req.nextUrl.searchParams;
    const parsed = equipmentQuerySchema.safeParse({
      clubId: searchParams.get("clubId") || undefined,
      status: searchParams.get("status") || undefined,
      search: searchParams.get("search") || undefined,
    });
    if (!parsed.success) return handleZodError(parsed.error);
    const { clubId, status, search } = parsed.data;

    const where: Prisma.EquipmentWhereInput = {
      ...(clubId ? { clubId } : {}),
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
              { serialNumber: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const items = await prisma.equipment.findMany({
      where,
      select: {
        ...equipmentSelect,
        // Yalnızca giriş yapan kullanıcının alarmı (başkalarının alarmları sızdırılmaz).
        stockAlerts: { where: { userId: user.id }, select: { id: true } },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    const equipment = items.map(({ stockAlerts, ...item }) => ({
      ...item,
      hasStockAlert: stockAlerts.length > 0,
    }));

    return NextResponse.json(equipment, { status: 200 });
  } catch (err) {
    unstable_rethrow(err); // Next.js iç sinyalleri (prerender bail-out vb.) yutulmaz.
    console.error("equipment GET error", err);
    return apiError("Sunucu hatası", 500);
  }
}

/**
 * POST /api/equipment — CLUB_PRESIDENT: kendi kulübüne ekipman ekler ve
 * aynı transaction içinde üyelere `NEW_STOCK` bildirimi oluşturur.
 * Kulüp istemciden alınmaz; DB'de `club.presidentId === user.id` olan kulüp kullanılır.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(req, ["CLUB_PRESIDENT"]);
    if (auth.response) return auth.response;
    const { user } = auth;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError("Geçersiz istek gövdesi", 400);
    }

    const parsed = createEquipmentSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    const { name, description, serialNumber } = parsed.data;

    const equipment = await prisma.$transaction(async (tx) => {
      const club = await tx.club.findUnique({
        where: { presidentId: user.id },
        select: { id: true, name: true, presidentId: true },
      });
      if (!club || club.presidentId !== user.id) {
        throw new ApiServiceError("Yönettiğiniz bir kulüp bulunamadı", 403);
      }

      const created = await tx.equipment.create({
        data: {
          name,
          description: emptyToNull(description) ?? null,
          serialNumber: emptyToNull(serialNumber) ?? null,
          clubId: club.id,
        },
        select: equipmentSelect,
      });

      await notifyNewStock(tx, created, club, user.id);
      return created;
    });

    return NextResponse.json(equipment, { status: 201 });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof ApiServiceError) return err.toResponse();
    const known = equipmentPrismaErrorResponse(err);
    if (known) return known;
    console.error("equipment POST error", err);
    return apiError("Sunucu hatası", 500);
  }
}
