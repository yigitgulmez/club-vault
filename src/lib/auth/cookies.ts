import type { NextResponse } from "next/server";
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_SECONDS } from "./jwt";

import { ACCESS_COOKIE, REFRESH_COOKIE } from "./constants";

export { ACCESS_COOKIE, REFRESH_COOKIE };

function baseOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function setAuthCookies(
  res: NextResponse,
  tokens: { accessToken: string; refreshToken: string },
): void {
  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, baseOptions(ACCESS_TOKEN_TTL_SECONDS));
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, baseOptions(REFRESH_TOKEN_TTL_SECONDS));
}

export function clearAuthCookies(res: NextResponse): void {
  res.cookies.set(ACCESS_COOKIE, "", baseOptions(0));
  res.cookies.set(REFRESH_COOKIE, "", baseOptions(0));
}