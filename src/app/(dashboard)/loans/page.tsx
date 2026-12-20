"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Modal } from "@/components/ui";
import { ApiError, apiClient } from "@/lib/api-client";
import {
  formatDateTr,
  getRemainingTimeMeta,
  LOAN_STATUS_META,
  unwrapList,
} from "@/lib/format";
import type { LoanItem } from "@/types/api";

export default function LoansPage() {
  const [loans, setLoans] = useState<LoanItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [returningLoanId, setReturningLoanId] = useState<string | null>(null);
  const [confirmingReturn, setConfirmingReturn] = useState<LoanItem | null>(
    null,
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadLoans = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await apiClient.get<LoanItem[] | { loans: LoanItem[] }>(
        "/api/loans",
      );
      setLoans(unwrapList<LoanItem>(data, "loans"));
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof ApiError
            ? err.error
            : "Ödünç kayıtları yüklenemedi.",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadTimer = window.setTimeout(() => {
      void loadLoans();
    }, 0);

    return () => {
      window.clearTimeout(loadTimer);
    };
  }, [loadLoans]);

  const activeLoans = useMemo(
    () => loans.filter((loan) => loan.status === "ACTIVE"),
    [loans],
  );
  const pastLoans = useMemo(
    () => loans.filter((loan) => loan.status === "RETURNED"),
    [loans],
  );

  const handleReturn = async (loan: LoanItem) => {
    setReturningLoanId(loan.id);
    setFeedback(null);

    try {
      await apiClient.patch(`/api/loans/${loan.id}/return`);
      setFeedback({
        type: "success",
        message: `"${loan.equipment?.name ?? "Ekipman"}" başarıyla iade edildi.`,
      });
      await loadLoans();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof ApiError
            ? err.error
            : "İade işlemi tamamlanamadı.",
      });
    } finally {
      setReturningLoanId(null);
      setConfirmingReturn(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Ödünç Geçmişim
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Aktif ödünçlerinizi kalan süreyle takip edebilir, istediğiniz zaman
            erken iade yapabilirsiniz.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-300 bg-white px-3.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          Ekipmanlara Dön
        </Link>
      </div>

      {feedback && (
        <div
          role="alert"
          className={[
            "rounded-xl border px-4 py-3 text-sm",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
          ].join(" ")}
        >
          {feedback.message}
        </div>
      )}

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Aktif Ödünçler
          </h2>
          <Badge variant="info">{activeLoans.length}</Badge>
        </div>

        {isLoading ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            Aktif ödünçler yükleniyor...
          </div>
        ) : activeLoans.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            Şu anda aktif bir ödünç kaydınız bulunmuyor.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {activeLoans.map((loan) => {
              const remaining = getRemainingTimeMeta(loan.dueDate);
              const isReturning = returningLoanId === loan.id;

              return (
                <article
                  key={loan.id}
                  className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                          {loan.equipment?.club?.name ?? "Kulüp Ekipmanı"}
                        </span>
                        <h3 className="mt-0.5 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                          {loan.equipment?.name ?? "Ekipman"}
                        </h3>
                        {loan.equipment?.serialNumber && (
                          <p className="font-mono text-xs text-zinc-400 dark:text-zinc-500">
                            SN: {loan.equipment.serialNumber}
                          </p>
                        )}
                      </div>
                      <Badge variant={remaining.variant} dot>
                        {remaining.label}
                      </Badge>
                    </div>

                    <dl className="grid grid-cols-2 gap-3 rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-800/50">
                      <div>
                        <dt className="text-zinc-500 dark:text-zinc-400">
                          Ödünç Tarihi
                        </dt>
                        <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                          {formatDateTr(loan.borrowedAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500 dark:text-zinc-400">
                          Son İade Tarihi
                        </dt>
                        <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                          {formatDateTr(loan.dueDate)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-4">
                    <Button
                      fullWidth
                      variant="outline"
                      disabled={isReturning}
                      onClick={() => setConfirmingReturn(loan)}
                    >
                      İade Et
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Geçmiş Ödünçler
          </h2>
          <Badge variant="default">{pastLoans.length}</Badge>
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          {pastLoans.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Henüz tamamlanmış (iade edilmiş) ödünç kaydınız yok.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Ekipman</th>
                    <th className="px-4 py-3 font-medium">Kulüp</th>
                    <th className="px-4 py-3 font-medium">Ödünç Tarihi</th>
                    <th className="px-4 py-3 font-medium">Son Tarih</th>
                    <th className="px-4 py-3 font-medium">İade Tarihi</th>
                    <th className="px-4 py-3 font-medium">Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {pastLoans.map((loan) => {
                    const statusMeta = LOAN_STATUS_META[loan.status];
                    return (
                      <tr
                        key={loan.id}
                        className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                      >
                        <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                          {loan.equipment?.name ?? "Ekipman"}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {loan.equipment?.club?.name ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {formatDateTr(loan.borrowedAt)}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {formatDateTr(loan.dueDate)}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {formatDateTr(loan.returnedAt)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={statusMeta.variant}>
                            {statusMeta.label}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <Modal
        open={Boolean(confirmingReturn)}
        onClose={() => {
          if (!returningLoanId) {
            setConfirmingReturn(null);
          }
        }}
        title="İadeyi Onayla"
        description="Ekipmanı iade ettiğinizde diğer üyeler için tekrar müsait duruma geçer."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              disabled={Boolean(returningLoanId)}
              onClick={() => setConfirmingReturn(null)}
            >
              Vazgeç
            </Button>
            <Button
              isLoading={
                Boolean(confirmingReturn) &&
                returningLoanId === confirmingReturn?.id
              }
              onClick={() => {
                if (confirmingReturn) {
                  void handleReturn(confirmingReturn);
                }
              }}
            >
              Onayla ve İade Et
            </Button>
          </>
        }
      >
        {confirmingReturn && (
          <div className="space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
            <p>
              <strong className="text-zinc-900 dark:text-zinc-100">
                Ekipman:
              </strong>{" "}
              {confirmingReturn.equipment?.name ?? "Ekipman"}
            </p>
            {confirmingReturn.equipment?.serialNumber && (
              <p>
                <strong className="text-zinc-900 dark:text-zinc-100">
                  Seri No:
                </strong>{" "}
                <span className="font-mono text-xs">
                  {confirmingReturn.equipment.serialNumber}
                </span>
              </p>
            )}
            <p>
              <strong className="text-zinc-900 dark:text-zinc-100">
                Kulüp:
              </strong>{" "}
              {confirmingReturn.equipment?.club?.name ?? "Kulüp Ekipmanı"}
            </p>
            <p>
              <strong className="text-zinc-900 dark:text-zinc-100">
                Son İade Tarihi:
              </strong>{" "}
              {formatDateTr(confirmingReturn.dueDate)}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
