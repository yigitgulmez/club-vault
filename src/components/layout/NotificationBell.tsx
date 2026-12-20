"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, type BadgeVariant } from "@/components/ui";
import { ApiError, apiClient } from "@/lib/api-client";
import type {
  NotificationItem,
  NotificationsResponse,
  NotificationType,
} from "@/types/api";

interface NotificationMeta {
  label: string;
  variant: BadgeVariant;
}

const NOTIFICATION_META: Record<NotificationType, NotificationMeta> = {
  LOAN_CREATED: { label: "Ödünç Alındı", variant: "info" },
  DUE_SOON_2_DAYS: { label: "2 Gün Kaldı", variant: "warning" },
  DUE_TODAY: { label: "Son Gün", variant: "warning" },
  DUE_LAST_HOUR: { label: "Son Saat", variant: "danger" },
  NEW_STOCK: { label: "Yeni Ekipman", variant: "info" },
  BACK_IN_STOCK: { label: "Stokta", variant: "success" },
};

function formatRelativeTime(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) {
    return "";
  }

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) {
    return "Az önce";
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} dk önce`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} sa önce`;
  }

  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} gün önce`;
}

export interface NotificationBellProps {
  /** Kullanıcı oturum açtığında true olmalıdır; misafir durumda istek atılmaz. */
  enabled?: boolean;
  /** Önizleme veya SSR için başlangıç bildirimleri (verilirse API çağrısı yapılmaz). */
  initialNotifications?: NotificationItem[];
}

export function NotificationBell({
  enabled = true,
  initialNotifications,
}: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    initialNotifications ?? [],
  );
  const [unreadCount, setUnreadCount] = useState(() =>
    (initialNotifications ?? []).filter((item) => !item.isRead).length,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isPreviewMode = initialNotifications !== undefined;

  const fetchNotifications = useCallback(async () => {
    if (!enabled || isPreviewMode) {
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await apiClient.get<NotificationsResponse>(
        "/api/notifications",
      );
      const list = Array.isArray(data?.notifications) ? data.notifications : [];
      const count =
        typeof data?.unreadCount === "number"
          ? data.unreadCount
          : list.filter((item) => !item.isRead).length;

      setNotifications(list);
      setUnreadCount(count);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.error);
      } else {
        setErrorMessage("Bildirimler yüklenemedi.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [enabled, isPreviewMode]);

  useEffect(() => {
    if (!enabled || isPreviewMode) {
      return;
    }

    const loadTimer = window.setTimeout(() => {
      void fetchNotifications();
    }, 0);

    const handleFocus = () => {
      void fetchNotifications();
    };

    window.addEventListener("focus", handleFocus);
    return () => {
      window.clearTimeout(loadTimer);
      window.removeEventListener("focus", handleFocus);
    };
  }, [enabled, isPreviewMode, fetchNotifications]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      void fetchNotifications();
    }
  };

  const handleMarkAsRead = async (notification: NotificationItem) => {
    if (notification.isRead) {
      return;
    }

    const previousNotifications = notifications;
    const previousUnreadCount = unreadCount;

    setNotifications((prev) =>
      prev.map((item) =>
        item.id === notification.id ? { ...item, isRead: true } : item,
      ),
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    if (isPreviewMode) {
      return;
    }

    try {
      await apiClient.patch(`/api/notifications/${notification.id}/read`);
    } catch (err) {
      setNotifications(previousNotifications);
      setUnreadCount(previousUnreadCount);
      setErrorMessage(
        err instanceof ApiError
          ? err.error
          : "Bildirim okundu olarak işaretlenemedi.",
      );
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0 || isMarkingAll) {
      return;
    }

    const previousNotifications = notifications;
    const previousUnreadCount = unreadCount;

    setIsMarkingAll(true);
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);

    if (isPreviewMode) {
      setIsMarkingAll(false);
      return;
    }

    try {
      await apiClient.patch("/api/notifications/read-all");
    } catch (err) {
      setNotifications(previousNotifications);
      setUnreadCount(previousUnreadCount);
      setErrorMessage(
        err instanceof ApiError
          ? err.error
          : "Bildirimler okundu işaretlenemedi.",
      );
    } finally {
      setIsMarkingAll(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={
          unreadCount > 0
            ? `Bildirimler (${unreadCount} okunmamış)`
            : "Bildirimler"
        }
        aria-expanded={isOpen}
        aria-haspopup="true"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
      >
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
          />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white ring-2 ring-white dark:ring-zinc-950">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Bildirim listesi"
          className="absolute right-0 mt-2 w-80 origin-top-right rounded-xl border border-zinc-200 bg-white shadow-lg sm:w-96 dark:border-zinc-800 dark:bg-zinc-900 z-50"
        >
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Bildirimler
              </h3>
              {unreadCount > 0 && (
                <Badge variant="danger">{unreadCount} yeni</Badge>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                disabled={isMarkingAll}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-500 disabled:opacity-50 dark:text-indigo-400 cursor-pointer"
              >
                Tümünü okundu işaretle
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
            {isLoading && notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                Bildirimler yükleniyor...
              </div>
            ) : errorMessage ? (
              <div className="px-4 py-6 text-center">
                <p className="text-sm text-red-600 dark:text-red-400">
                  {errorMessage}
                </p>
                <button
                  type="button"
                  onClick={() => void fetchNotifications()}
                  className="mt-2 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                >
                  Tekrar dene
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                Henüz bildiriminiz bulunmuyor.
              </div>
            ) : (
              notifications.map((notification) => {
                const meta = NOTIFICATION_META[notification.type] ?? {
                  label: notification.type,
                  variant: "default" as BadgeVariant,
                };
                const timeLabel = formatRelativeTime(notification.createdAt);

                return (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => void handleMarkAsRead(notification)}
                    className={[
                      "flex w-full flex-col gap-1.5 px-4 py-3 text-left transition-colors cursor-pointer",
                      notification.isRead
                        ? "bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800/60"
                        : "bg-indigo-50/50 hover:bg-indigo-50 dark:bg-indigo-950/20 dark:hover:bg-indigo-950/40",
                    ].join(" ")}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <div className="flex items-center gap-1.5">
                        {timeLabel && (
                          <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                            {timeLabel}
                          </span>
                        )}
                        {!notification.isRead && (
                          <span
                            className="h-2 w-2 rounded-full bg-indigo-600 dark:bg-indigo-400"
                            title="Okunmamış"
                          />
                        )}
                      </div>
                    </div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {notification.title}
                    </p>
                    <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {notification.message}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
