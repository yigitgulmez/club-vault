import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { apiError } from "@/lib/api-error";
import { requireUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

/** PATCH /api/notifications/read-all — Girişli: kendi tüm bildirimlerini okundu yapar. */
export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if (auth.response) return auth.response;

    const { count } = await prisma.notification.updateMany({
      where: { userId: auth.user.id, isRead: false },
      data: { isRead: true },
    });

    return NextResponse.json({ message: "Tüm bildirimler okundu", updated: count }, { status: 200 });
  } catch (err) {
    unstable_rethrow(err);
    console.error("notifications read-all PATCH error", err);
    return apiError("Sunucu hatası", 500);
  }
}
