import { Prisma } from "@prisma/client";
import { ApiServiceError, apiError } from "@/lib/api-error";
import { presidentSummarySelect, uniqueViolationFields } from "@/lib/clubs";

/*
 * Ekipman envanteri için ortak seçimler, IDOR kontrolü ve hata eşlemeleri.
 */

export const equipmentSelect = {
  id: true,
  name: true,
  description: true,
  serialNumber: true,
  status: true,
  clubId: true,
  createdAt: true,
  updatedAt: true,
  club: {
    select: {
      id: true,
      name: true,
      president: { select: presidentSummarySelect },
    },
  },
} satisfies Prisma.EquipmentSelect;

/**
 * Ekipmanı getirir ve IDOR kontrolü yapar: yalnızca ekipmanın kulübünün başkanı
 * (`club.presidentId === userId`) işlem yapabilir. Yoksa `404`, yetki yoksa `403`.
 */
export async function getOwnedEquipment(
  tx: Prisma.TransactionClient,
  equipmentId: string,
  userId: string,
) {
  const equipment = await tx.equipment.findUnique({
    where: { id: equipmentId },
    select: { id: true, name: true, status: true, club: { select: { presidentId: true } } },
  });
  if (!equipment) throw new ApiServiceError("Ekipman bulunamadı", 404);
  if (equipment.club.presidentId !== userId) {
    throw new ApiServiceError("Bu ekipmanı yönetme yetkiniz yok", 403);
  }
  return equipment;
}

/** Bilinen Prisma hatalarını (unique / FK restrict) standart yanıta çevirir; değilse `null`. */
export function equipmentPrismaErrorResponse(err: unknown) {
  const fields = uniqueViolationFields(err);
  if (fields) {
    return apiError("Bu seri numarası zaten kullanımda", 409, {
      serialNumber: ["Bu seri numarası zaten kullanımda"],
    });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
    return apiError("Ödünç geçmişi olan ekipman silinemez", 409);
  }
  return null;
}

/** Boş string'i `null`'a çevirir (opsiyonel metin alanlarını temizlemek için). */
export function emptyToNull(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  return value === "" ? null : value;
}
