import type { Prisma, PrismaClient } from "@prisma/client";
import { ApiServiceError } from "@/lib/api-error";
import { notifyBackInStock } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

/*
 * Ödünç alma / iade servisleri (AGENTS.md Bölüm 3 — kritik transaction'lar).
 * Route Handler'lardan ve testlerden çağrılır; hatalar `ApiServiceError` olarak fırlatılır.
 */

/** Sabit ödünç süresi: 7 gün (erken iade serbest). */
export const LOAN_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export const loanSelect = {
  id: true,
  status: true,
  borrowedAt: true,
  dueDate: true,
  returnedAt: true,
  equipment: {
    select: {
      id: true,
      name: true,
      serialNumber: true,
      status: true,
      club: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.LoanSelect;

type Db = Pick<PrismaClient, "$transaction">;

/**
 * Ekipmanı ödünç alır. Ekipman `AVAILABLE` -> `BORROWED` geçişi koşullu `updateMany`
 * ile atomik yapılır; eşzamanlı isteklerde yalnızca biri kazanır, diğeri `409` alır.
 * Ekipman yoksa `404`.
 */
export async function borrowEquipment(
  userId: string,
  equipmentId: string,
  db: Db = prisma,
) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.equipment.updateMany({
      where: { id: equipmentId, status: "AVAILABLE" },
      data: { status: "BORROWED" },
    });

    if (count === 0) {
      const equipment = await tx.equipment.findUnique({
        where: { id: equipmentId },
        select: { status: true },
      });
      if (!equipment) throw new ApiServiceError("Ekipman bulunamadı", 404);
      throw new ApiServiceError("Ekipman şu anda ödünç alınamaz", 409, {
        equipmentId: [
          equipment.status === "MAINTENANCE"
            ? "Ekipman bakımda"
            : "Ekipman az önce başka biri tarafından ödünç alındı",
        ],
      });
    }

    const now = new Date();
    const loan = await tx.loan.create({
      data: {
        equipmentId,
        userId,
        status: "ACTIVE",
        borrowedAt: now,
        dueDate: new Date(now.getTime() + LOAN_DURATION_MS),
      },
      select: loanSelect,
    });

    await tx.notification.create({
      data: {
        userId,
        loanId: loan.id,
        equipmentId,
        type: "LOAN_CREATED",
        title: "Ödünç alındı",
        message: `${loan.equipment.name} ekipmanını ödünç aldınız. Son teslim: ${loan.dueDate.toLocaleDateString("tr-TR")}`,
      },
    });

    return loan;
  });
}

/**
 * Ödünç kaydını iade eder (erken iade dahil). IDOR: yalnızca kaydın sahibi iade
 * edebilir; başkasına ait kayıt için `404` döner (varlığı sızdırılmaz).
 * Zaten iade edilmişse `409`. Ekipman `AVAILABLE` olur ve `BACK_IN_STOCK`
 * bildirimleri + karşılanan `StockAlert` temizliği aynı transaction içinde yapılır.
 */
export async function returnLoan(userId: string, loanId: string, db: Db = prisma) {
  return db.$transaction(async (tx) => {
    const existing = await tx.loan.findFirst({
      where: { id: loanId, userId },
      select: { status: true, equipmentId: true },
    });
    if (!existing) throw new ApiServiceError("Ödünç kaydı bulunamadı", 404);

    // Koşullu güncelleme: eşzamanlı iki iade isteğinde yalnızca biri geçer.
    const { count } = await tx.loan.updateMany({
      where: { id: loanId, userId, status: "ACTIVE" },
      data: { status: "RETURNED", returnedAt: new Date() },
    });
    if (count === 0) {
      throw new ApiServiceError("Bu ödünç zaten iade edilmiş", 409);
    }

    const released = await tx.equipment.updateMany({
      where: { id: existing.equipmentId, status: "BORROWED" },
      data: { status: "AVAILABLE" },
    });

    const loan = await tx.loan.findUniqueOrThrow({ where: { id: loanId }, select: loanSelect });

    if (released.count > 0) {
      await notifyBackInStock(tx, loan.equipment);
    }

    return loan;
  });
}
