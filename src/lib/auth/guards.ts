import type { NextRequest, NextResponse } from "next/server";
import { apiError, type ApiErrorBody } from "@/lib/api-error";
import type { Role } from "./jwt";
import { getSessionUser, type SessionUser } from "./session";

/*
 * Route Handler yetki yardımcıları.
 * Rol her zaman DB'den okunur (getSessionUser); token'daki role güvenilmez.
 */

type GuardResult =
  | { user: SessionUser; response?: never }
  | { user?: never; response: NextResponse<ApiErrorBody> };

/** Oturum zorunlu: yoksa `401`. */
export async function requireUser(req: NextRequest): Promise<GuardResult> {
  const user = await getSessionUser(req);
  if (!user) return { response: apiError("Oturum açmanız gerekiyor", 401) };
  return { user };
}

/** Oturum + rol zorunlu: oturum yoksa `401`, rol uygun değilse `403`. */
export async function requireRole(
  req: NextRequest,
  roles: readonly Role[],
): Promise<GuardResult> {
  const result = await requireUser(req);
  if (result.response) return result;
  if (!roles.includes(result.user.role)) {
    return { response: apiError("Bu işlem için yetkiniz yok", 403) };
  }
  return result;
}
