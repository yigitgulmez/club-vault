import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { ApiServiceError, apiError, handleZodError } from "@/lib/api-error";
import { requireUser } from "@/lib/auth/guards";
import { uniqueViolationFields } from "@/lib/clubs";
import { prisma } from "@/lib/prisma";
import { createStockAlertSchema } from "@/lib/validations";

/**
 * POST /api/stock-alerts — Girişli: müsait olmayan ekipman için "Haber Ver" alarmı kurar.
 * Ekipman zaten `AVAILABLE` ise `400`. Alarm her zaman oturumdaki kullanıcı adına oluşturulur.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if (auth.response) return auth.response;
    const { user } = auth;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError("Geçersiz istek gövdesi", 400);
    }

    const parsed = createStockAlertSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    const { equipmentId } = parsed.data;

    const alert = await prisma.$transaction(async (tx) => {
      const equipment = await tx.equipment.findUnique({
        where: { id: equipmentId },
        select: { status: true },
      });
      if (!equipment) throw new ApiServiceError("Ekipman bulunamadı", 404);
      if (equipment.status === "AVAILABLE") {
        throw new ApiServiceError("Ekipman zaten müsait", 400, {
          equipmentId: ["Müsait ekipman için stok alarmı kurulamaz"],
        });
      }

      return tx.stockAlert.create({
        data: { userId: user.id, equipmentId },
        select: { id: true, equipmentId: true, createdAt: true },
      });
    });

    return NextResponse.json(alert, { status: 201 });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof ApiServiceError) return err.toResponse();
    if (uniqueViolationFields(err)) {
      return apiError("Bu ekipman için zaten stok alarmınız var", 409);
    }
    console.error("stock-alerts POST error", err);
    return apiError("Sunucu hatası", 500);
  }
}
