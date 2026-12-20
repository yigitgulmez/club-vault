"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { apiClient } from "@/lib/api-client";
import type { AuthUser, NotificationItem } from "@/types/api";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";

export interface DashboardShellProps {
  children: ReactNode;
  initialUser?: AuthUser | null;
  initialNotifications?: NotificationItem[];
}

export function DashboardShell({
  children,
  initialUser = null,
  initialNotifications,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [fetchedUser, setFetchedUser] = useState<AuthUser | null>(null);
  const [loggedOut, setLoggedOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const user = loggedOut ? null : (initialUser ?? fetchedUser);

  useEffect(() => {
    if (initialUser) {
      return;
    }

    let cancelled = false;

    const loadCurrentUser = () => {
      apiClient
        .get<AuthUser>("/api/auth/me")
        .then((me) => {
          if (!cancelled) {
            setLoggedOut(false);
            setFetchedUser(me);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setFetchedUser(null);
          }
        });
    };

    loadCurrentUser();

    window.addEventListener("clubvault-auth-change", loadCurrentUser);
    return () => {
      cancelled = true;
      window.removeEventListener("clubvault-auth-change", loadCurrentUser);
    };
  }, [initialUser, pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Navbar
        user={user}
        initialNotifications={initialNotifications}
        onOpenSidebar={() => setMobileOpen(true)}
        onLoggedOut={() => {
          setLoggedOut(true);
          setFetchedUser(null);
        }}
      />
      <div className="flex flex-1">
        <Sidebar
          user={user}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
