import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { ApiServiceError, apiError, handleZodError } from "@/lib/api-error";
import { requireUser } from "@/lib/auth/guards";
import { returnLoan } from "@/lib/loans";
import { loanIdParamSchema } from "@/lib/validations";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * PATCH /api/loans/[id]/return — Girişli (kendi kaydı): ödüncü iade eder.
 * Ekipman `AVAILABLE` olur, `BACK_IN_STOCK` bildirimleri gönderilir.
 * Başkasına ait kayıt için `404`, zaten iade edilmişse `409`.
 */
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const auth = await requireUser(req);
    if (auth.response) return auth.response;

    const parsedParams = loanIdParamSchema.safeParse(await params);
    if (!parsedParams.success) return handleZodError(parsedParams.error);

    const loan = await returnLoan(auth.user.id, parsedParams.data.id);
    return NextResponse.json(loan, { status: 200 });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof ApiServiceError) return err.toResponse();
    console.error("loan return PATCH error", err);
    return apiError("Sunucu hatası", 500);
  }
}
