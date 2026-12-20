import { NextResponse, type NextRequest } from "next/server";
import { apiError } from "@/lib/api-error";
import { getSessionUser } from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) return apiError("Oturum açmanız gerekiyor", 401);
    return NextResponse.json(user, { status: 200 });
  } catch (err) {
    console.error("me error", err);
    return apiError("Sunucu hatası", 500);
  }
}