"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { apiClient } from "@/lib/api-client";
import type { AuthUser } from "@/types/api";

export default function AuthLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let cancelled = false;

    apiClient
      .get<AuthUser>("/api/auth/me", { skipAuthRefresh: true })
      .then((user) => {
        if (!cancelled && user?.id) {
          router.replace("/");
        }
      })
      .catch(() => {
        // Giriş yapmamış kullanıcı /login veya /register sayfasında kalır.
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingSession(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white/90 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white shadow-xs">
              CV
            </span>
            <span className="text-base">ClubVault</span>
          </Link>

          <div className="flex items-center gap-2 text-sm">
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Giriş Yap
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-500"
            >
              Kayıt Ol
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        {checkingSession ? (
          <div className="text-sm text-zinc-500 dark:text-zinc-400">
            Oturum kontrol ediliyor...
          </div>
        ) : (
          <div className="w-full max-w-md">{children}</div>
        )}
      </main>
    </div>
  );
}
