import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { apiError } from "@/lib/api-error";
import { requireUser } from "@/lib/auth/guards";
import { createDueReminders } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/notifications — Girişli: 48s/24s/1s lazy check sonrası
 * yalnızca kendi bildirimleri + `unreadCount`.
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if (auth.response) return auth.response;
    const userId = auth.user.id;

    await createDueReminders(userId);

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          isRead: true,
          loanId: true,
          equipmentId: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return NextResponse.json({ notifications, unreadCount }, { status: 200 });
  } catch (err) {
    unstable_rethrow(err);
    console.error("notifications GET error", err);
    return apiError("Sunucu hatası", 500);
  }
}
