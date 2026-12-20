import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/*
 * Uygulama içi bildirim yardımcıları (e-posta kapsam dışıdır).
 * `tx` parametresi alan fonksiyonlar bir `prisma.$transaction` içinden çağrılmalıdır.
 */

type EquipmentRef = { id: string; name: string };

/**
 * Kulübe yeni ekipman eklendiğinde üyelere `NEW_STOCK` bildirimi gönderir.
 * Kulüp üyeliği modeli olmadığı için ödünç alabilen tüm kullanıcılar (`MEMBER`,
 * `CLUB_PRESIDENT`) bilgilendirilir; ekipmanı ekleyen kullanıcı hariç tutulur.
 */
export async function notifyNewStock(
  tx: Prisma.TransactionClient,
  equipment: EquipmentRef,
  club: { name: string },
  excludeUserId: string,
): Promise<number> {
  const recipients = await tx.user.findMany({
    where: { role: { in: ["MEMBER", "CLUB_PRESIDENT"] }, NOT: { id: excludeUserId } },
    select: { id: true },
  });
  if (recipients.length === 0) return 0;

  const { count } = await tx.notification.createMany({
    data: recipients.map((user) => ({
      userId: user.id,
      equipmentId: equipment.id,
      type: "NEW_STOCK" as const,
      title: "Yeni ekipman eklendi",
      message: `${club.name} kulübüne yeni ekipman eklendi: ${equipment.name}`,
    })),
  });
  return count;
}

const HOUR_MS = 60 * 60 * 1000;

/** Son teslim hatırlatmaları: en acil olandan en az acile (48s / 24s / 1s). */
const DUE_REMINDERS: ReadonlyArray<{
  type: NotificationType;
  withinMs: number;
  title: string;
  message: (equipmentName: string) => string;
}> = [
  {
    type: "DUE_LAST_HOUR",
    withinMs: HOUR_MS,
    title: "Teslim için son saat",
    message: (name) => `${name} ekipmanını iade etmek için son 1 saatiniz kaldı`,
  },
  {
    type: "DUE_TODAY",
    withinMs: 24 * HOUR_MS,
    title: "Teslim günü geldi",
    message: (name) => `${name} ekipmanını bugün iade etmeniz gerekiyor`,
  },
  {
    type: "DUE_SOON_2_DAYS",
    withinMs: 48 * HOUR_MS,
    title: "Teslime 2 gün kaldı",
    message: (name) => `${name} ekipmanını iade etmenize 2 gün kaldı`,
  },
];

/**
 * Lazy check: kullanıcının aktif ödünçleri için süresi gelen hatırlatmaları oluşturur.
 * Her ödünç için yalnızca şu anki en acil hatırlatma eklenir; aynı veya daha acil
 * bir hatırlatma zaten varsa tekrar oluşturulmaz. Süresi geçmiş ödünçler atlanır.
 */
export async function createDueReminders(userId: string, now = new Date()): Promise<number> {
  const loans = await prisma.loan.findMany({
    where: {
      userId,
      status: "ACTIVE",
      dueDate: { gt: now, lte: new Date(now.getTime() + 48 * HOUR_MS) },
    },
    select: {
      id: true,
      dueDate: true,
      equipmentId: true,
      equipment: { select: { name: true } },
      notifications: {
        where: { type: { in: DUE_REMINDERS.map((r) => r.type) } },
        select: { type: true },
      },
    },
  });

  const data: Prisma.NotificationCreateManyInput[] = [];
  for (const loan of loans) {
    const remainingMs = loan.dueDate.getTime() - now.getTime();
    const index = DUE_REMINDERS.findIndex((r) => remainingMs <= r.withinMs);
    if (index === -1) continue;

    // Bu hatırlatma veya daha acil olanı zaten gönderildiyse atla.
    const sentTypes = new Set(loan.notifications.map((n) => n.type));
    if (DUE_REMINDERS.slice(0, index + 1).some((r) => sentTypes.has(r.type))) continue;

    const reminder = DUE_REMINDERS[index];
    data.push({
      userId,
      loanId: loan.id,
      equipmentId: loan.equipmentId,
      type: reminder.type,
      title: reminder.title,
      message: reminder.message(loan.equipment.name),
    });
  }

  if (data.length === 0) return 0;
  const { count } = await prisma.notification.createMany({ data });
  return count;
}

/**
 * Ekipman tekrar `AVAILABLE` olduğunda bekleyen `StockAlert` abonelerine
 * `BACK_IN_STOCK` bildirimi oluşturur ve karşılanan alarmları siler.
 * Aynı transaction içinde çalıştığı için bildirim + alarm temizliği atomiktir.
 */
export async function notifyBackInStock(
  tx: Prisma.TransactionClient,
  equipment: EquipmentRef,
): Promise<number> {
  const alerts = await tx.stockAlert.findMany({
    where: { equipmentId: equipment.id },
    select: { id: true, userId: true },
  });
  if (alerts.length === 0) return 0;

  await tx.notification.createMany({
    data: alerts.map((alert) => ({
      userId: alert.userId,
      equipmentId: equipment.id,
      type: "BACK_IN_STOCK" as const,
      title: "Ekipman tekrar müsait",
      message: `Haber ver dediğiniz ekipman tekrar müsait: ${equipment.name}`,
    })),
  });

  // Yalnızca bildirim gönderilen alarmlar silinir (bu arada eklenen yeni alarm korunur).
  const { count } = await tx.stockAlert.deleteMany({
    where: { id: { in: alerts.map((alert) => alert.id) } },
  });
  return count;
}
