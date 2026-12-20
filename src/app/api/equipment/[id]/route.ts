import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { ApiServiceError, apiError, handleZodError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import {
  emptyToNull,
  equipmentPrismaErrorResponse,
  equipmentSelect,
  getOwnedEquipment,
} from "@/lib/equipment";
import { notifyBackInStock } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { equipmentIdParamSchema, updateEquipmentSchema } from "@/lib/validations";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * PATCH /api/equipment/[id] — CLUB_PRESIDENT (kendi kulübü):
 * alanları günceller ve `AVAILABLE` <-> `MAINTENANCE` geçişlerini yönetir.
 * `MAINTENANCE` -> `AVAILABLE` geçişinde `BACK_IN_STOCK` bildirimleri oluşturulur ve
 * karşılanan `StockAlert` kayıtları aynı transaction içinde silinir.
 */
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const auth = await requireRole(req, ["CLUB_PRESIDENT"]);
    if (auth.response) return auth.response;
    const { user } = auth;

    const parsedParams = equipmentIdParamSchema.safeParse(await params);
    if (!parsedParams.success) return handleZodError(parsedParams.error);
    const equipmentId = parsedParams.data.id;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError("Geçersiz istek gövdesi", 400);
    }

    const parsed = updateEquipmentSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    const { name, description, serialNumber, status } = parsed.data;

    const equipment = await prisma.$transaction(async (tx) => {
      const existing = await getOwnedEquipment(tx, equipmentId, user.id);

      const statusChanges = status !== undefined && status !== existing.status;
      if (statusChanges && existing.status === "BORROWED") {
        throw new ApiServiceError("Ödünçteki ekipmanın durumu değiştirilemez", 409, {
          status: ["Ekipman iade edilmeden durumu değiştirilemez"],
        });
      }

      const data: Prisma.EquipmentUpdateManyMutationInput = {
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description: emptyToNull(description) } : {}),
        ...(serialNumber !== undefined ? { serialNumber: emptyToNull(serialNumber) } : {}),
        ...(statusChanges ? { status } : {}),
      };

      if (Object.keys(data).length > 0) {
        // Durum değişiyorsa koşullu güncelleme: arada ödünç alınma vb. yarış durumlarında 409.
        const { count } = await tx.equipment.updateMany({
          where: { id: equipmentId, ...(statusChanges ? { status: existing.status } : {}) },
          data,
        });
        if (count === 0) {
          throw new ApiServiceError("Ekipmanın durumu değişti, lütfen tekrar deneyin", 409);
        }
      }

      const updated = await tx.equipment.findUniqueOrThrow({
        where: { id: equipmentId },
        select: equipmentSelect,
      });

      if (statusChanges && existing.status === "MAINTENANCE" && status === "AVAILABLE") {
        await notifyBackInStock(tx, updated);
      }

      return updated;
    });

    return NextResponse.json(equipment, { status: 200 });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof ApiServiceError) return err.toResponse();
    const known = equipmentPrismaErrorResponse(err);
    if (known) return known;
    console.error("equipment PATCH error", err);
    return apiError("Sunucu hatası", 500);
  }
}

/**
 * DELETE /api/equipment/[id] — CLUB_PRESIDENT (kendi kulübü):
 * Ödünç geçmişi olan ekipman silinemez (`Loan` -> `Equipment` `onDelete: Restrict`, `409`).
 */
export async function DELETE(req: NextRequest, { params }: RouteContext) {
  try {
    const auth = await requireRole(req, ["CLUB_PRESIDENT"]);
    if (auth.response) return auth.response;
    const { user } = auth;

    const parsedParams = equipmentIdParamSchema.safeParse(await params);
    if (!parsedParams.success) return handleZodError(parsedParams.error);
    const equipmentId = parsedParams.data.id;

    await prisma.$transaction(async (tx) => {
      await getOwnedEquipment(tx, equipmentId, user.id);

      const loanCount = await tx.loan.count({ where: { equipmentId } });
      if (loanCount > 0) {
        throw new ApiServiceError("Ödünç geçmişi olan ekipman silinemez", 409, {
          equipment: [`Bu ekipmanın ${loanCount} ödünç kaydı var; bunun yerine bakıma alabilirsiniz`],
        });
      }

      await tx.equipment.delete({ where: { id: equipmentId } });
    });

    return NextResponse.json({ message: "Ekipman silindi" }, { status: 200 });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof ApiServiceError) return err.toResponse();
    // Yarış durumunda DB'deki Restrict kısıtı P2003 ile 409'a çevrilir.
    const known = equipmentPrismaErrorResponse(err);
    if (known) return known;
    console.error("equipment DELETE error", err);
    return apiError("Sunucu hatası", 500);
  }
}
