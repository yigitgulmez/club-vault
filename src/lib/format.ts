import type { BadgeVariant } from "@/components/ui";
import type { EquipmentStatus, LoanStatus } from "@/types/api";

export const EQUIPMENT_STATUS_META: Record<
  EquipmentStatus,
  { label: string; variant: BadgeVariant }
> = {
  AVAILABLE: { label: "Müsait", variant: "success" },
  BORROWED: { label: "Ödünçte", variant: "danger" },
  MAINTENANCE: { label: "Bakımda", variant: "warning" },
};

export const LOAN_STATUS_META: Record<
  LoanStatus,
  { label: string; variant: BadgeVariant }
> = {
  ACTIVE: { label: "Aktif", variant: "info" },
  RETURNED: { label: "İade Edildi", variant: "success" },
};

export function formatDateTr(isoDate?: string | null): string {
  if (!isoDate) {
    return "—";
  }
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function getRemainingTimeMeta(dueDateIso: string): {
  label: string;
  variant: BadgeVariant;
} {
  const dueMs = new Date(dueDateIso).getTime();
  if (Number.isNaN(dueMs)) {
    return { label: "Bilinmiyor", variant: "default" };
  }

  const diffMs = dueMs - Date.now();
  if (diffMs <= 0) {
    return { label: "Süresi doldu", variant: "danger" };
  }

  const totalHours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (totalHours <= 24) {
    return { label: `Son ${totalHours} saat`, variant: "danger" };
  }

  const remainingDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (remainingDays <= 2) {
    return { label: `${remainingDays} gün kaldı`, variant: "warning" };
  }

  return { label: `${remainingDays} gün kaldı`, variant: "info" };
}

export function unwrapList<T>(data: unknown, key: string): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }
  if (
    typeof data === "object" &&
    data !== null &&
    Array.isArray((data as Record<string, unknown>)[key])
  ) {
    return (data as Record<string, unknown>)[key] as T[];
  }
  return [];
}
