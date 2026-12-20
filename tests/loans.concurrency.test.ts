import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiServiceError } from "@/lib/api-error";
import { borrowEquipment, LOAN_DURATION_MS, returnLoan } from "@/lib/loans";
import { prisma } from "@/lib/prisma";

/*
 * Entegrasyon testi: `.env` içindeki DATABASE_URL veritabanında geçici kayıtlar
 * oluşturur ve test sonunda hepsini siler. Çalıştırma: `bun test`
 */

const tag = crypto.randomUUID().slice(0, 8);
const ids = { users: [] as string[], clubId: "", equipmentId: "" };

async function createUser(suffix: string) {
  const user = await prisma.user.create({
    data: {
      firstName: "Test",
      lastName: suffix,
      email: `loan-test-${tag}-${suffix}@test.edu.tr`,
      studentNumber: `9${Date.now()}${Math.floor(Math.random() * 1000)}`,
      passwordHash: "not-a-real-hash",
    },
    select: { id: true },
  });
  ids.users.push(user.id);
  return user.id;
}

function statusOf(result: PromiseSettledResult<unknown>) {
  if (result.status === "fulfilled") return 201;
  return result.reason instanceof ApiServiceError ? result.reason.status : 500;
}

beforeAll(async () => {
  const club = await prisma.club.create({ data: { name: `Loan Test Club ${tag}` } });
  ids.clubId = club.id;
  const equipment = await prisma.equipment.create({
    data: { name: `Test Kamera ${tag}`, clubId: club.id },
  });
  ids.equipmentId = equipment.id;
});

afterAll(async () => {
  await prisma.notification.deleteMany({ where: { userId: { in: ids.users } } });
  await prisma.stockAlert.deleteMany({ where: { userId: { in: ids.users } } });
  await prisma.loan.deleteMany({ where: { equipmentId: ids.equipmentId } });
  if (ids.equipmentId) await prisma.equipment.delete({ where: { id: ids.equipmentId } });
  if (ids.clubId) await prisma.club.delete({ where: { id: ids.clubId } });
  await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
  await prisma.$disconnect();
});

describe("loans", () => {
  test(
    "concurrent double borrow: exactly one succeeds, the other gets 409",
    async () => {
      const [userA, userB] = await Promise.all([createUser("a"), createUser("b")]);

      const results = await Promise.allSettled([
        borrowEquipment(userA, ids.equipmentId),
        borrowEquipment(userB, ids.equipmentId),
      ]);
      const statuses = results.map(statusOf).sort();
      console.log("concurrent borrow statuses:", statuses);
      expect(statuses).toEqual([201, 409]);

      const activeLoans = await prisma.loan.findMany({
        where: { equipmentId: ids.equipmentId, status: "ACTIVE" },
      });
      expect(activeLoans).toHaveLength(1);

      const loan = activeLoans[0];
      expect(loan.dueDate.getTime() - loan.borrowedAt.getTime()).toBe(LOAN_DURATION_MS);

      const equipment = await prisma.equipment.findUniqueOrThrow({
        where: { id: ids.equipmentId },
      });
      expect(equipment.status).toBe("BORROWED");

      const created = await prisma.notification.count({
        where: { loanId: loan.id, type: "LOAN_CREATED", userId: loan.userId },
      });
      expect(created).toBe(1);
    },
    30_000,
  );

  test(
    "return: IDOR blocked, early return frees equipment and notifies stock alerts",
    async () => {
      const loan = await prisma.loan.findFirstOrThrow({
        where: { equipmentId: ids.equipmentId, status: "ACTIVE" },
      });
      const otherUserId = ids.users.find((id) => id !== loan.userId)!;

      // Diğer kullanıcı "Haber Ver" alarmı kurar.
      await prisma.stockAlert.create({
        data: { userId: otherUserId, equipmentId: ids.equipmentId },
      });

      // IDOR: başkasının ödüncü iade edilemez (404).
      const idor = await returnLoan(otherUserId, loan.id).catch((e) => e);
      expect(idor).toBeInstanceOf(ApiServiceError);
      expect((idor as ApiServiceError).status).toBe(404);

      // Sahibi erken iade eder.
      const returned = await returnLoan(loan.userId, loan.id);
      expect(returned.status).toBe("RETURNED");
      expect(returned.returnedAt).toBeInstanceOf(Date);
      expect(returned.equipment.status).toBe("AVAILABLE");

      expect(
        await prisma.notification.count({
          where: { userId: otherUserId, equipmentId: ids.equipmentId, type: "BACK_IN_STOCK" },
        }),
      ).toBe(1);
      expect(await prisma.stockAlert.count({ where: { equipmentId: ids.equipmentId } })).toBe(0);

      // İkinci iade: 409.
      const again = await returnLoan(loan.userId, loan.id).catch((e) => e);
      expect((again as ApiServiceError).status).toBe(409);
    },
    30_000,
  );
});
