import { NextResponse } from "next/server";
import { z } from "zod";

/** Standart hata formatı (docs/API.md). */
export type ApiErrorBody = {
  error: string;
  details?: Record<string, string[]>;
};

export function apiError(
  error: string,
  status: number,
  details?: Record<string, string[]>,
): NextResponse<ApiErrorBody> {
  const body: ApiErrorBody = details ? { error, details } : { error };
  return NextResponse.json(body, { status });
}

/**
 * Servis / transaction içinden fırlatılan alan hatası.
 * Transaction rollback olduktan sonra Route Handler'da standart hata yanıtına çevrilir.
 */
export class ApiServiceError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiServiceError";
  }

  toResponse(): NextResponse<ApiErrorBody> {
    return apiError(this.message, this.status, this.details);
  }
}

/** ZodError -> 400 + alan bazlı details. */
export function handleZodError(err: z.ZodError): NextResponse<ApiErrorBody> {
  const details: Record<string, string[]> = {};
  for (const issue of err.issues) {
    const key = issue.path.length ? issue.path.join(".") : "_root";
    (details[key] ??= []).push(issue.message);
  }
  return apiError("Doğrulama hatası", 400, details);
}
