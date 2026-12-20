import Link from "next/link";
import { Badge } from "@/components/ui";

export interface AccessDeniedCardProps {
  requiredRoleLabel: string;
}

export function AccessDeniedCard({ requiredRoleLabel }: AccessDeniedCardProps) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xs dark:border-red-900/60 dark:bg-zinc-900">
      <div className="mx-auto mb-4 flex justify-center">
        <Badge variant="danger">403 — Yetkisiz Erişim</Badge>
      </div>
      <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
        Bu Sayfaya Erişim Yetkiniz Yok
      </h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Bu yönetim ekranı yalnızca <strong>{requiredRoleLabel}</strong> rolüne
        sahip kullanıcılar için açıktır.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link
          href="/"
          className="inline-flex h-10 items-center rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Ekipmanlara Dön
        </Link>
        <Link
          href="/login"
          className="inline-flex h-10 items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          Farklı Hesapla Giriş
        </Link>
      </div>
    </div>
  );
}
