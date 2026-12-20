import type { ApiErrorPayload } from "@/types/api";

export class ApiError extends Error {
  readonly status: number;
  readonly error: string;
  readonly details?: Record<string, string[]>;

  constructor(
    status: number,
    message: string,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.error = message;
    this.details = details;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** True olduğunda 401 yanıtında otomatik token yenileme denenmez. */
  skipAuthRefresh?: boolean;
}

const DEFAULT_ERROR_MESSAGES: Record<number, string> = {
  400: "Geçersiz istek verisi.",
  401: "Oturumunuz sona erdi. Lütfen tekrar giriş yapın.",
  403: "Bu işlem için yetkiniz bulunmuyor.",
  404: "İstenen kayıt bulunamadı.",
  409: "İşlem çakışması oluştu. Lütfen sayfayı yenileyip tekrar deneyin.",
  429: "Çok fazla istek gönderildi. Lütfen biraz bekleyin.",
};

const REFRESH_EXCLUDED_PATHS = [
  "/api/auth/refresh",
  "/api/auth/login",
  "/api/auth/register",
];

// Eşzamanlı 401 yanıtlarında refresh token rotation yarışını önlemek için tek Promise paylaşılır.
let activeRefreshPromise: Promise<boolean> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeDetails(
  rawDetails: unknown,
): Record<string, string[]> | undefined {
  if (!isRecord(rawDetails)) {
    return undefined;
  }

  const normalized: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(rawDetails)) {
    if (Array.isArray(messages)) {
      const validMessages = messages.filter(
        (item): item is string => typeof item === "string" && item.length > 0,
      );
      if (validMessages.length > 0) {
        normalized[field] = validMessages;
      }
    } else if (typeof messages === "string" && messages.length > 0) {
      normalized[field] = [messages];
    }
  }

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

export async function parseApiError(response: Response): Promise<ApiError> {
  const fallbackMessage =
    DEFAULT_ERROR_MESSAGES[response.status] ??
    "Beklenmeyen bir sunucu hatası oluştu.";

  try {
    const data: unknown = await response.json();
    if (isRecord(data)) {
      const payload = data as Partial<ApiErrorPayload>;
      const message =
        typeof payload.error === "string" && payload.error.trim().length > 0
          ? payload.error
          : fallbackMessage;
      const details = normalizeDetails(payload.details);
      return new ApiError(response.status, message, details);
    }
  } catch {
    // Yanıt JSON değilse ham sistem detayı yerine güvenli varsayılan mesaj döndürülür.
  }

  return new ApiError(response.status, fallbackMessage);
}

export async function refreshSession(): Promise<boolean> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    try {
      const response = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
        },
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

function shouldAttemptRefresh(path: string, skipAuthRefresh?: boolean): boolean {
  if (skipAuthRefresh) {
    return false;
  }
  return !REFRESH_EXCLUDED_PATHS.some((excluded) => path.startsWith(excluded));
}

function buildFetchInit(options: ApiRequestOptions): RequestInit {
  const { body, headers: customHeaders, skipAuthRefresh, ...rest } = options;
  void skipAuthRefresh;
  const headers = new Headers(customHeaders);
  headers.set("Accept", "application/json");

  let preparedBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (
      typeof body === "string" ||
      body instanceof FormData ||
      body instanceof URLSearchParams ||
      body instanceof Blob
    ) {
      preparedBody = body;
    } else {
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      preparedBody = JSON.stringify(body);
    }
  }

  return {
    ...rest,
    headers,
    body: preparedBody,
    credentials: "include",
  };
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const fetchInit = buildFetchInit(options);
  let response = await fetch(path, fetchInit);

  if (
    response.status === 401 &&
    shouldAttemptRefresh(path, options.skipAuthRefresh)
  ) {
    const refreshed = await refreshSession();
    if (refreshed) {
      response = await fetch(path, fetchInit);
    }
  }

  if (!response.ok) {
    throw await parseApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const apiClient = {
  get: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "POST", body }),
  patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PATCH", body }),
  put: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PUT", body }),
  delete: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "DELETE" }),
};
