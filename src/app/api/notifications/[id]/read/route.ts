import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { apiError, handleZodError } from "@/lib/api-error";
import { requireUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { notificationIdParamSchema } from "@/lib/validations";

type RouteContext = { params: Promise<{ id: string }> };

/** PATCH /api/notifications/[id]/read — Girişli: yalnızca kendi bildirimini okundu yapar. */
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const auth = await requireUser(req);
    if (auth.response) return auth.response;

    const parsedParams = notificationIdParamSchema.safeParse(await params);
    if (!parsedParams.success) return handleZodError(parsedParams.error);

    // IDOR: başkasına ait bildirim için de 404 döner (varlığı sızdırılmaz).
    const { count } = await prisma.notification.updateMany({
      where: { id: parsedParams.data.id, userId: auth.user.id },
      data: { isRead: true },
    });
    if (count === 0) return apiError("Bildirim bulunamadı", 404);

    return NextResponse.json({ message: "Bildirim okundu olarak işaretlendi" }, { status: 200 });
  } catch (err) {
    unstable_rethrow(err);
    console.error("notification read PATCH error", err);
    return apiError("Sunucu hatası", 500);
  }
}
