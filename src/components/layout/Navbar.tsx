"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button } from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import type { AuthUser, NotificationItem } from "@/types/api";
import {
  getNavItemsForRole,
  isNavItemActive,
  ROLE_META,
} from "./nav-items";
import { NotificationBell } from "./NotificationBell";

export interface NavbarProps {
  user: AuthUser | null;
  initialNotifications?: NotificationItem[];
  onOpenSidebar?: () => void;
  onLoggedOut?: () => void;
}

export function Navbar({
  user,
  initialNotifications,
  onOpenSidebar,
  onLoggedOut,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const navItems = getNavItemsForRole(user?.role);
  const roleMeta = user ? ROLE_META[user.role] : null;

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await apiClient.post("/api/auth/logout", undefined, {
        skipAuthRefresh: true,
      });
    } catch {
      // Logout çağrısı ağ/oturum hatası verse bile kullanıcı giriş sayfasına yönlendirilir.
    } finally {
      setIsLoggingOut(false);
      onLoggedOut?.();
      router.push("/login");
      router.refresh();
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/90">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {user && onOpenSidebar && (
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="Menüyü aç"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 md:hidden dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
          )}

          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white shadow-xs">
              CV
            </span>
            <span className="text-base">ClubVault</span>
          </Link>

          {navItems.length > 0 && (
            <nav
              aria-label="Üst menü"
              className="ml-4 hidden items-center gap-1 lg:flex"
            >
              {navItems.map((item) => {
                const active = isNavItemActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={[
                      "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
                    ].join(" ")}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {user ? (
            <>
              <NotificationBell
                enabled
                initialNotifications={initialNotifications}
              />

              <div className="hidden items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 sm:flex dark:border-zinc-800 dark:bg-zinc-900">
                <div className="text-right">
                  <p className="text-xs font-semibold leading-tight text-zinc-900 dark:text-zinc-100">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">
                    {user.email}
                  </p>
                </div>
                {roleMeta && (
                  <Badge variant={roleMeta.variant}>{roleMeta.label}</Badge>
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                isLoading={isLoggingOut}
              >
                Çıkış Yap
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Giriş Yap
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500"
              >
                Kayıt Ol
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
