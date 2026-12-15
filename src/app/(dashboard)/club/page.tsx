"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AccessDeniedCard } from "@/components/layout";
import { Badge, Button, Input, Modal } from "@/components/ui";
import { ApiError, apiClient } from "@/lib/api-client";
import { EQUIPMENT_STATUS_META, unwrapList } from "@/lib/format";
import {
  createEquipmentSchema,
  updateEquipmentSchema,
} from "@/lib/validations/equipment";
import {
  zodErrorsToFieldErrors,
  type FieldErrors,
} from "@/lib/validations/error";
import type { AuthUser, EquipmentItem } from "@/types/api";

export default function ClubManagementPage() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [equipmentList, setEquipmentList] = useState<EquipmentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipmentItem | null>(null);
  const [formValues, setFormValues] = useState({
    name: "",
    description: "",
    serialNumber: "",
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deletingItem, setDeletingItem] = useState<EquipmentItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadClubEquipment = useCallback(async (clubId: string) => {
    setIsLoading(true);
    try {
      const data = await apiClient.get<
        EquipmentItem[] | { equipment: EquipmentItem[] }
      >(`/api/equipment?clubId=${encodeURIComponent(clubId)}`);
      setEquipmentList(unwrapList<EquipmentItem>(data, "equipment"));
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof ApiError
            ? err.error
            : "Kulüp ekipmanları yüklenemedi.",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    apiClient
      .get<AuthUser>("/api/auth/me")
      .then((me) => {
        if (cancelled) {
          return;
        }
        setCurrentUser(me);
        setAuthChecked(true);
        if (me.role === "CLUB_PRESIDENT" && me.presidedClub?.id) {
          void loadClubEquipment(me.presidedClub.id);
        } else {
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCurrentUser(null);
          setAuthChecked(true);
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadClubEquipment]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormValues({ name: "", description: "", serialNumber: "" });
    setFieldErrors({});
    setModalError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (item: EquipmentItem) => {
    setEditingItem(item);
    setFormValues({
      name: item.name,
      description: item.description ?? "",
      serialNumber: item.serialNumber ?? "",
    });
    setFieldErrors({});
    setModalError(null);
    setIsFormOpen(true);
  };

  const handleSaveEquipment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setModalError(null);

    const payload = {
      name: formValues.name,
      description: formValues.description.trim() || undefined,
      serialNumber: formValues.serialNumber.trim() || undefined,
    };

    const schema = editingItem ? updateEquipmentSchema : createEquipmentSchema;
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      setFieldErrors(zodErrorsToFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    setIsSaving(true);
    try {
      if (editingItem) {
        await apiClient.patch(`/api/equipment/${editingItem.id}`, parsed.data);
        setFeedback({
          type: "success",
          message: `"${payload.name}" güncellendi.`,
        });
      } else {
        await apiClient.post("/api/equipment", parsed.data);
        setFeedback({
          type: "success",
          message: `"${payload.name}" envantere eklendi ve üyelere yeni stok bildirimi gönderildi.`,
        });
      }

      setIsFormOpen(false);
      if (currentUser?.presidedClub?.id) {
        await loadClubEquipment(currentUser.presidedClub.id);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setModalError(err.error);
        if (err.details) {
          setFieldErrors(err.details);
        }
      } else {
        setModalError("Ekipman kaydedilemedi.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleMaintenance = async (item: EquipmentItem) => {
    if (item.status === "BORROWED") {
      return;
    }

    const nextStatus =
      item.status === "MAINTENANCE" ? "AVAILABLE" : "MAINTENANCE";
    setTogglingId(item.id);
    setFeedback(null);

    try {
      await apiClient.patch(`/api/equipment/${item.id}`, { status: nextStatus });
      setFeedback({
        type: "success",
        message:
          nextStatus === "MAINTENANCE"
            ? `"${item.name}" bakıma alındı.`
            : `"${item.name}" bakımdan çıkarılıp müsait duruma getirildi.`,
      });
      if (currentUser?.presidedClub?.id) {
        await loadClubEquipment(currentUser.presidedClub.id);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof ApiError
            ? err.error
            : "Ekipman durumu güncellenemedi.",
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteEquipment = async () => {
    if (!deletingItem) {
      return;
    }

    setIsDeleting(true);
    setFeedback(null);
    try {
      await apiClient.delete(`/api/equipment/${deletingItem.id}`);
      setFeedback({
        type: "success",
        message: `"${deletingItem.name}" envanterden silindi.`,
      });
      setDeletingItem(null);
      if (currentUser?.presidedClub?.id) {
        await loadClubEquipment(currentUser.presidedClub.id);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof ApiError
            ? err.error
            : "Ekipman silinemedi (ödünç geçmişi olabilir).",
      });
      setDeletingItem(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        Yetki kontrol ediliyor...
      </div>
    );
  }

  if (!currentUser || currentUser.role !== "CLUB_PRESIDENT") {
    return <AccessDeniedCard requiredRoleLabel="Kulüp Başkanı" />;
  }

  if (!currentUser.presidedClub) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        Hesabınıza henüz bir kulüp atanmamış görünüyor. Admin tarafından kulüp
        ataması yapılmasını bekleyin.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Kulüp Envanter Yönetimi
            </h1>
            <Badge variant="info">{currentUser.presidedClub.name}</Badge>
          </div>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Yalnızca başkanı olduğunuz kulübün ekipmanlarını ekleyebilir,
            düzenleyebilir ve bakıma alabilirsiniz.
          </p>
        </div>

        <Button onClick={openCreateModal}>Yeni Ekipman Ekle</Button>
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

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Kulüp ekipmanları yükleniyor...
          </div>
        ) : equipmentList.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Kulübünüze ait henüz ekipman eklenmemiş. Sağ üstten ilk ekipmanı
            ekleyebilirsiniz.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Ekipman</th>
                  <th className="px-4 py-3 font-medium">Seri No</th>
                  <th className="px-4 py-3 font-medium">Durum</th>
                  <th className="px-4 py-3 text-right font-medium">
                    İşlemler
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {equipmentList.map((item) => {
                  const statusMeta = EQUIPMENT_STATUS_META[item.status];
                  const isBorrowed = item.status === "BORROWED";

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {item.name}
                        </p>
                        {item.description && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                            {item.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                        {item.serialNumber || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusMeta.variant} dot>
                          {statusMeta.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(item)}
                          >
                            Düzenle
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBorrowed}
                            isLoading={togglingId === item.id}
                            onClick={() => void handleToggleMaintenance(item)}
                          >
                            {item.status === "MAINTENANCE"
                              ? "Bakımdan Çıkar"
                              : "Bakıma Al"}
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={isBorrowed}
                            onClick={() => setDeletingItem(item)}
                          >
                            Sil
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? "Ekipmanı Düzenle" : "Yeni Ekipman Ekle"}
        description={
          editingItem
            ? "Ekipman bilgilerini güncelleyin."
            : "Eklenen yeni ekipman tüm üyelere stok bildirimi gönderir."
        }
      >
        {modalError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            {modalError}
          </div>
        )}

        <form onSubmit={handleSaveEquipment} noValidate className="space-y-4">
          <Input
            label="Ekipman Adı"
            required
            placeholder="Örn. Sony Alpha A7 III"
            value={formValues.name}
            onChange={(e) =>
              setFormValues((prev) => ({ ...prev, name: e.target.value }))
            }
            error={fieldErrors.name}
          />
          <Input
            label="Seri Numarası"
            placeholder="Örn. SN-2026-001 (opsiyonel)"
            value={formValues.serialNumber}
            onChange={(e) =>
              setFormValues((prev) => ({
                ...prev,
                serialNumber: e.target.value,
              }))
            }
            error={fieldErrors.serialNumber}
          />
          <Input
            label="Açıklama"
            placeholder="Kısa teknik bilgi (opsiyonel)"
            value={formValues.description}
            onChange={(e) =>
              setFormValues((prev) => ({
                ...prev,
                description: e.target.value,
              }))
            }
            error={fieldErrors.description}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsFormOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" isLoading={isSaving}>
              {editingItem ? "Güncelle" : "Ekle"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        title="Ekipmanı Sil"
        description="Ödünç geçmişi bulunan ekipmanlar hareket geçmişi korunması nedeniyle silinemez."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeletingItem(null)}>
              İptal
            </Button>
            <Button
              variant="danger"
              isLoading={isDeleting}
              onClick={() => void handleDeleteEquipment()}
            >
              Kalıcı Olarak Sil
            </Button>
          </>
        }
      >
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          <strong>{deletingItem?.name}</strong> ekipmanını silmek istediğinize
          emin misiniz?
        </p>
      </Modal>
    </div>
  );
}
