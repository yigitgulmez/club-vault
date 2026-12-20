import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { apiError, handleZodError } from "@/lib/api-error";
import { requireUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { stockAlertParamSchema } from "@/lib/validations";

type RouteContext = { params: Promise<{ equipmentId: string }> };

/** DELETE /api/stock-alerts/[equipmentId] — Girişli: yalnızca kendi stok alarmını iptal eder. */
export async function DELETE(req: NextRequest, { params }: RouteContext) {
  try {
    const auth = await requireUser(req);
    if (auth.response) return auth.response;

    const parsedParams = stockAlertParamSchema.safeParse(await params);
    if (!parsedParams.success) return handleZodError(parsedParams.error);

    // IDOR: filtre her zaman oturumdaki kullanıcıyla sınırlandırılır.
    const { count } = await prisma.stockAlert.deleteMany({
      where: { userId: auth.user.id, equipmentId: parsedParams.data.equipmentId },
    });
    if (count === 0) return apiError("Stok alarmı bulunamadı", 404);

    return NextResponse.json({ message: "Stok alarmı iptal edildi" }, { status: 200 });
  } catch (err) {
    unstable_rethrow(err);
    console.error("stock-alerts DELETE error", err);
    return apiError("Sunucu hatası", 500);
  }
}
