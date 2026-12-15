"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Input } from "@/components/ui";
import { ApiError, apiClient } from "@/lib/api-client";
import { EQUIPMENT_STATUS_META, unwrapList } from "@/lib/format";
import type { ClubItem, EquipmentItem, EquipmentStatus } from "@/types/api";

const AUTO_REFRESH_MS = 30_000;

export default function CatalogPage() {
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [equipmentList, setEquipmentList] = useState<EquipmentItem[]>([]);
  const [selectedClubId, setSelectedClubId] = useState<string>("");
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [busyEquipmentId, setBusyEquipmentId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    message: string;
  } | null>(null);

  const loadEquipment = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) {
        setIsLoading(true);
      }

      const params = new URLSearchParams();
      if (selectedClubId) {
        params.set("clubId", selectedClubId);
      }
      if (selectedStatus) {
        params.set("status", selectedStatus);
      }
      const query = params.toString();
      const path = query ? `/api/equipment?${query}` : "/api/equipment";

      try {
        const data = await apiClient.get<
          EquipmentItem[] | { equipment: EquipmentItem[] }
        >(path);
        setEquipmentList(unwrapList<EquipmentItem>(data, "equipment"));
      } catch (err) {
        setFeedback({
          type: "error",
          message:
            err instanceof ApiError
              ? err.error
              : "Ekipman listesi yüklenemedi.",
        });
      } finally {
        setIsLoading(false);
      }
    },
    [selectedClubId, selectedStatus],
  );

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<ClubItem[] | { clubs: ClubItem[] }>("/api/clubs")
      .then((data) => {
        if (!cancelled) {
          setClubs(unwrapList<ClubItem>(data, "clubs"));
        }
      })
      .catch(() => {
        // Kulüp filtresi yüklenemezse ekipman listesi hata mesajı gösterecektir.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const loadTimer = window.setTimeout(() => {
      void loadEquipment(true);
    }, 0);

    const handleFocus = () => {
      void loadEquipment(false);
    };

    const intervalId = window.setInterval(() => {
      void loadEquipment(false);
    }, AUTO_REFRESH_MS);

    window.addEventListener("focus", handleFocus);
    return () => {
      window.clearTimeout(loadTimer);
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [loadEquipment]);

  const filteredEquipment = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    if (!normalized) {
      return equipmentList;
    }

    return equipmentList.filter((item) => {
      const nameMatch = item.name.toLowerCase().includes(normalized);
      const serialMatch =
        item.serialNumber?.toLowerCase().includes(normalized) ?? false;
      const clubMatch =
        (item.club?.name ?? item.clubName ?? "")
          .toLowerCase()
          .includes(normalized);
      return nameMatch || serialMatch || clubMatch;
    });
  }, [equipmentList, searchQuery]);

  const handleBorrow = async (equipment: EquipmentItem) => {
    setBusyEquipmentId(equipment.id);
    setFeedback(null);

    try {
      await apiClient.post("/api/loans", { equipmentId: equipment.id });
      setFeedback({
        type: "success",
        message: `"${equipment.name}" 7 günlüğüne adınıza ödünç alındı. Süre dolmadan Ödünç Geçmişim sayfasından iade edebilirsiniz.`,
      });
      await loadEquipment(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFeedback({
          type: "warning",
          message:
            err.error ||
            "Bu ekipman az önce başka bir üye tarafından ödünç alındı.",
        });
        await loadEquipment(false);
      } else {
        setFeedback({
          type: "error",
          message:
            err instanceof ApiError
              ? err.error
              : "Ödünç alma işlemi gerçekleştirilemedi.",
        });
      }
    } finally {
      setBusyEquipmentId(null);
    }
  };

  const handleToggleStockAlert = async (equipment: EquipmentItem) => {
    setBusyEquipmentId(equipment.id);
    setFeedback(null);
    const hasAlert = Boolean(equipment.hasStockAlert);

    try {
      if (hasAlert) {
        await apiClient.delete(`/api/stock-alerts/${equipment.id}`);
      } else {
        await apiClient.post("/api/stock-alerts", {
          equipmentId: equipment.id,
        });
      }

      setEquipmentList((prev) =>
        prev.map((item) =>
          item.id === equipment.id
            ? { ...item, hasStockAlert: !hasAlert }
            : item,
        ),
      );
      setFeedback({
        type: "success",
        message: hasAlert
          ? `"${equipment.name}" için stok bildirimi iptal edildi.`
          : `"${equipment.name}" stoğa döndüğünde uygulama içi bildirim alacaksınız.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof ApiError
            ? err.error
            : "Stok bildirimi güncellenemedi.",
      });
    } finally {
      setBusyEquipmentId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Kulüp Ekipmanları
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Müsait ekipmanları tek tıkla 7 günlüğüne ödünç alabilir,
            müsait olmayanlar için stok bildirimi açabilirsiniz.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadEquipment(true)}
          >
            Listeyi Yenile
          </Button>
          <Link
            href="/loans"
            className="inline-flex h-8 items-center rounded-md bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Ödünç Geçmişim
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={[
            "rounded-xl border px-4 py-3 text-sm",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
              : feedback.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
          ].join(" ")}
        >
          {feedback.message}
        </div>
      )}

      <div className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-xs sm:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-900">
        <Input
          label="Ekipman veya Seri No Ara"
          placeholder="Örn. Kamera, Raspberry Pi..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="club-filter"
            className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Kulüp Filtresi
          </label>
          <select
            id="club-filter"
            value={selectedClubId}
            onChange={(e) => setSelectedClubId(e.target.value)}
            className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="">Tüm Kulüpler</option>
            {clubs.map((club) => (
              <option key={club.id} value={club.id}>
                {club.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="status-filter"
            className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Durum Filtresi
          </label>
          <select
            id="status-filter"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="">Tüm Durumlar</option>
            {(["AVAILABLE", "BORROWED", "MAINTENANCE"] as EquipmentStatus[]).map(
              (status) => (
                <option key={status} value={status}>
                  {EQUIPMENT_STATUS_META[status].label}
                </option>
              ),
            )}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          Ekipmanlar yükleniyor...
        </div>
      ) : filteredEquipment.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Seçili filtrelere uygun ekipman bulunamadı.
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Filtreleri temizleyerek tüm kulüp ekipmanlarını görebilirsiniz.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEquipment.map((equipment) => {
            const statusMeta = EQUIPMENT_STATUS_META[equipment.status];
            const clubLabel =
              equipment.club?.name ?? equipment.clubName ?? "Kulüp Ekipmanı";
            const isBusy = busyEquipmentId === equipment.id;

            return (
              <article
                key={equipment.id}
                className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                      {clubLabel}
                    </span>
                    <Badge variant={statusMeta.variant} dot>
                      {statusMeta.label}
                    </Badge>
                  </div>

                  <div>
                    <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {equipment.name}
                    </h2>
                    {equipment.serialNumber && (
                      <p className="mt-0.5 font-mono text-xs text-zinc-400 dark:text-zinc-500">
                        SN: {equipment.serialNumber}
                      </p>
                    )}
                    {equipment.description && (
                      <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {equipment.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  {equipment.status === "AVAILABLE" ? (
                    <Button
                      fullWidth
                      isLoading={isBusy}
                      onClick={() => void handleBorrow(equipment)}
                    >
                      Ödünç Al (7 Gün)
                    </Button>
                  ) : (
                    <Button
                      fullWidth
                      variant={equipment.hasStockAlert ? "secondary" : "outline"}
                      isLoading={isBusy}
                      onClick={() => void handleToggleStockAlert(equipment)}
                    >
                      {equipment.hasStockAlert
                        ? "Stok Bildirimi Açık (İptal Et)"
                        : "Stok Gelince Haber Ver"}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
