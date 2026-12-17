import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE } from "@/lib/auth/constants";
import type { Role } from "@/lib/auth/jwt";

/*
 * Edge Runtime uyumlu route koruması.
 * - Prisma veya `node:crypto` import EDİLMEZ (yalnızca `jose` + edge-safe sabitler).
 * - Buradaki rol kontrolü yalnızca sayfa yönlendirmesi içindir (token'daki role göre).
 *   API'ler için yetkili (DB tabanlı) rol/IDOR kontrolleri Route Handler'larda yapılır.
 */

const ROLES: readonly Role[] = ["ADMIN", "CLUB_PRESIDENT", "MEMBER"];

const PUBLIC_API_ROUTES = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/refresh",
  "/api/auth/logout",
]);

const AUTH_PAGES = new Set(["/login", "/register"]);

/** Sayfa prefix'i → erişebilecek roller. */
const ROLE_PROTECTED_PAGES: ReadonlyArray<{ prefix: string; roles: readonly Role[] }> = [
  { prefix: "/admin", roles: ["ADMIN"] },
  { prefix: "/club", roles: ["CLUB_PRESIDENT", "ADMIN"] },
];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function normalizePath(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

async function getAccessRole(req: NextRequest): Promise<Role | null> {
  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!token || !secret) return null;

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: ["HS256"],
    });
    if (!payload.sub || typeof payload.role !== "string") return null;
    return ROLES.includes(payload.role as Role) ? (payload.role as Role) : null;
  } catch {
    return null;
  }
}

function redirectTo(req: NextRequest, pathname: string): NextResponse {
  const url = req.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
}

export async function middleware(req: NextRequest) {
  const pathname = normalizePath(req.nextUrl.pathname);

  // API route'ları
  if (matchesPrefix(pathname, "/api")) {
    if (PUBLIC_API_ROUTES.has(pathname)) return NextResponse.next();

    const role = await getAccessRole(req);
    if (!role) {
      return NextResponse.json({ error: "Yetkisiz erişim" }, { status: 401 });
    }
    return NextResponse.next();
  }

  const role = await getAccessRole(req);

  // Giriş / kayıt sayfaları: oturum açıksa ana sayfaya yönlendir.
  if (AUTH_PAGES.has(pathname)) {
    return role ? redirectTo(req, "/") : NextResponse.next();
  }

  // Diğer tüm sayfalar korumalı.
  if (!role) return redirectTo(req, "/login");

  const rule = ROLE_PROTECTED_PAGES.find((r) => matchesPrefix(pathname, r.prefix));
  if (rule && !rule.roles.includes(role)) return redirectTo(req, "/");

  return NextResponse.next();
}

export const config = {
  matcher: [
    // _next/static, _next/image, favicon.ico ve public klasöründeki statik görseller hariç her şey.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
