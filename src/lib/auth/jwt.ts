import { createHash, randomUUID } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 dk
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 gün

export type Role = "ADMIN" | "CLUB_PRESIDENT" | "MEMBER";

export type AccessTokenPayload = { sub: string; role: Role };
export type RefreshTokenPayload = { sub: string; jti: string };

function getKey(name: "JWT_ACCESS_SECRET" | "JWT_REFRESH_SECRET"): Uint8Array {
  const secret = process.env[name];
  if (!secret) throw new Error(`${name} ortam değişkeni tanımlı değil.`);
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(payload: AccessTokenPayload): Promise<string> {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(getKey("JWT_ACCESS_SECRET"));
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getKey("JWT_ACCESS_SECRET"), {
      algorithms: ["HS256"],
    });
    if (!payload.sub || typeof payload.role !== "string") return null;
    return { sub: payload.sub, role: payload.role as Role };
  } catch {
    return null;
  }
}

export async function signRefreshToken(userId: string): Promise<string> {
  // jti: aynı saniyede üretilen token'ların hash'inin benzersiz olmasını sağlar.
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TOKEN_TTL_SECONDS}s`)
    .sign(getKey("JWT_REFRESH_SECRET"));
}

export async function verifyRefreshToken(token: string): Promise<RefreshTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getKey("JWT_REFRESH_SECRET"), {
      algorithms: ["HS256"],
    });
    if (!payload.sub || !payload.jti) return null;
    return { sub: payload.sub, jti: payload.jti };
  } catch {
    return null;
  }
}

/** DB'de saklanacak SHA-256 hash (hex). Ham token asla saklanmaz. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}