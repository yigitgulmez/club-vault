import { Prisma } from "@prisma/client";
import { apiError } from "@/lib/api-error";

/*
 * Kulüp yönetimi için ortak seçimler ve transaction yardımcıları.
 * Başkan atama/değiştirme işlemi her zaman `prisma.$transaction` içinde çalıştırılmalıdır.
 */

/** Başkan özeti: hassas alanlar (passwordHash vb.) asla seçilmez. */
export const presidentSummarySelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} as const;

export const clubSelect = {
  id: true,
  name: true,
  description: true,
  presidentId: true,
  createdAt: true,
  updatedAt: true,
  president: { select: presidentSummarySelect },
} satisfies Prisma.ClubSelect;

/** Transaction içinden fırlatılır; rollback sonrası standart hata yanıtına çevrilir. */
export class ClubServiceError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ClubServiceError";
  }

  toResponse() {
    return apiError(this.message, this.status, this.details);
  }
}

/**
 * Kulübün başkanını atomik olarak atar / değiştirir / kaldırır (`presidentId: null`).
 * - Yeni başkan `MEMBER` ise `CLUB_PRESIDENT` yapılır (`ADMIN` rolü asla düşürülmez).
 * - Eski başkan başka bir kulübün başkanı değilse ve `CLUB_PRESIDENT` ise `MEMBER` yapılır.
 * Mutlaka bir `prisma.$transaction` içinden çağrılmalıdır.
 */
export async function setClubPresident(
  tx: Prisma.TransactionClient,
  clubId: string,
  newPresidentId: string | null,
): Promise<void> {
  const club = await tx.club.findUnique({
    where: { id: clubId },
    select: { id: true, presidentId: true },
  });
  if (!club) throw new ClubServiceError("Kulüp bulunamadı", 404);

  const previousPresidentId = club.presidentId;
  if (previousPresidentId === newPresidentId) return; // Değişiklik yok.

  if (newPresidentId) {
    const user = await tx.user.findUnique({
      where: { id: newPresidentId },
      select: { id: true },
    });
    if (!user) {
      throw new ClubServiceError("Kullanıcı bulunamadı", 400, {
        presidentId: ["Bu ID ile kayıtlı bir kullanıcı yok"],
      });
    }

    const otherClub = await tx.club.findFirst({
      where: { presidentId: newPresidentId, NOT: { id: clubId } },
      select: { name: true },
    });
    if (otherClub) {
      throw new ClubServiceError("Bu kullanıcı zaten başka bir kulübün başkanı", 409, {
        presidentId: [`Kullanıcı zaten "${otherClub.name}" kulübünün başkanı`],
      });
    }
  }

  await tx.club.update({
    where: { id: clubId },
    data: { presidentId: newPresidentId },
  });

  if (newPresidentId) {
    // ADMIN rolü korunur; yalnızca MEMBER yükseltilir.
    await tx.user.updateMany({
      where: { id: newPresidentId, role: "MEMBER" },
      data: { role: "CLUB_PRESIDENT" },
    });
  }

  if (previousPresidentId) {
    const stillPresides = await tx.club.count({
      where: { presidentId: previousPresidentId },
    });
    if (stillPresides === 0) {
      // ADMIN rolü korunur; yalnızca CLUB_PRESIDENT düşürülür.
      await tx.user.updateMany({
        where: { id: previousPresidentId, role: "CLUB_PRESIDENT" },
        data: { role: "MEMBER" },
      });
    }
  }
}

/**
 * Prisma unique ihlali (P2002) ise ihlal edilen alan adlarını döner (bilinmiyorsa boş dizi),
 * değilse `null`. Driver adapter'larda hedef bilgisi her zaman bulunmayabilir.
 */
export function uniqueViolationFields(err: unknown): string[] | null {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") {
    return null;
  }
  const target = err.meta?.target;
  if (Array.isArray(target)) return target.map(String);
  if (typeof target === "string") return [target];
  return [];
}

/** Kulüp tablosundaki unique ihlalini (yarış durumu) standart `409` yanıtına çevirir. */
export function clubConflictResponse(fields: string[]) {
  const joined = fields.join(",");
  if (joined.includes("presidentId")) {
    return apiError("Bu kullanıcı zaten başka bir kulübün başkanı", 409, {
      presidentId: ["Bu kullanıcı zaten başka bir kulübün başkanı"],
    });
  }
  if (joined.includes("name")) {
    return apiError("Bu isimde bir kulüp zaten var", 409, {
      name: ["Bu isimde bir kulüp zaten var"],
    });
  }
  return apiError("Kulüp adı veya başkan zaten kullanımda", 409);
}
