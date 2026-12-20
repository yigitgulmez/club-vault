import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { ApiServiceError, apiError, handleZodError } from "@/lib/api-error";
import { requireUser } from "@/lib/auth/guards";
import { borrowEquipment, loanSelect } from "@/lib/loans";
import { prisma } from "@/lib/prisma";
import { createLoanSchema, loanQuerySchema } from "@/lib/validations";

/**
 * GET /api/loans?status=ACTIVE|RETURNED — Girişli:
 * yalnızca oturumdaki kullanıcının kendi ödünç kayıtları (IDOR korumalı).
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if (auth.response) return auth.response;

    const parsed = loanQuerySchema.safeParse({
      status: req.nextUrl.searchParams.get("status") || undefined,
    });
    if (!parsed.success) return handleZodError(parsed.error);
    const { status } = parsed.data;

    const loans = await prisma.loan.findMany({
      where: { userId: auth.user.id, ...(status ? { status } : {}) },
      select: loanSelect,
      orderBy: [{ borrowedAt: "desc" }],
    });

    return NextResponse.json(loans, { status: 200 });
  } catch (err) {
    unstable_rethrow(err);
    console.error("loans GET error", err);
    return apiError("Sunucu hatası", 500);
  }
}

/**
 * POST /api/loans — Girişli: ekipmanı ödünç alır (`dueDate = +7 gün`) ve
 * `LOAN_CREATED` bildirimi oluşturur. Ekipman müsait değilse `409`.
 * Ödünç her zaman oturumdaki kullanıcı adına oluşturulur.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if (auth.response) return auth.response;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError("Geçersiz istek gövdesi", 400);
    }

    const parsed = createLoanSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);

    const loan = await borrowEquipment(auth.user.id, parsed.data.equipmentId);
    return NextResponse.json(loan, { status: 201 });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof ApiServiceError) return err.toResponse();
    console.error("loans POST error", err);
    return apiError("Sunucu hatası", 500);
  }
}
