"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AccessDeniedCard, ROLE_META } from "@/components/layout";
import { Badge, Button, Input, Modal } from "@/components/ui";
import { ApiError, apiClient } from "@/lib/api-client";
import { unwrapList } from "@/lib/format";
import {
  assignPresidentSchema,
  createClubSchema,
} from "@/lib/validations/club";
import {
  zodErrorsToFieldErrors,
  type FieldErrors,
} from "@/lib/validations/error";
import type { AuthUser, ClubItem, UserSummary } from "@/types/api";

export default function AdminPanelPage() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [isCreateClubOpen, setIsCreateClubOpen] = useState(false);
  const [clubForm, setClubForm] = useState({
    name: "",
    description: "",
    presidentId: "",
  });
  const [clubFieldErrors, setClubFieldErrors] = useState<FieldErrors>({});
  const [clubModalError, setClubModalError] = useState<string | null>(null);
  const [isCreatingClub, setIsCreatingClub] = useState(false);

  const [assigningClub, setAssigningClub] = useState<ClubItem | null>(null);
  const [selectedPresidentId, setSelectedPresidentId] = useState<string>("");
  const [assignError, setAssignError] = useState<string | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);

  const loadAdminData = useCallback(async (search = "") => {
    setIsLoading(true);
    try {
      const userPath = search.trim()
        ? `/api/users?search=${encodeURIComponent(search.trim())}`
        : "/api/users";

      const [clubsData, usersData] = await Promise.all([
        apiClient.get<ClubItem[] | { clubs: ClubItem[] }>("/api/clubs"),
        apiClient.get<UserSummary[] | { users: UserSummary[] }>(userPath),
      ]);

      setClubs(unwrapList<ClubItem>(clubsData, "clubs"));
      setUsers(unwrapList<UserSummary>(usersData, "users"));
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof ApiError ? err.error : "Admin verileri yüklenemedi.",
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
        if (me.role === "ADMIN") {
          void loadAdminData();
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
  }, [loadAdminData]);

  const handleCreateClub = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setClubModalError(null);

    const payload = {
      name: clubForm.name,
      description: clubForm.description.trim() || undefined,
      presidentId: clubForm.presidentId || undefined,
    };

    const parsed = createClubSchema.safeParse(payload);
    if (!parsed.success) {
      setClubFieldErrors(zodErrorsToFieldErrors(parsed.error));
      return;
    }

    setClubFieldErrors({});
    setIsCreatingClub(true);
    try {
      await apiClient.post("/api/clubs", parsed.data);
      setFeedback({
        type: "success",
        message: `"${parsed.data.name}" kulübü oluşturuldu.`,
      });
      setIsCreateClubOpen(false);
      setClubForm({ name: "", description: "", presidentId: "" });
      await loadAdminData(userSearch);
    } catch (err) {
      if (err instanceof ApiError) {
        setClubModalError(err.error);
        if (err.details) {
          setClubFieldErrors(err.details);
        }
      } else {
        setClubModalError("Kulüp oluşturulamadı.");
      }
    } finally {
      setIsCreatingClub(false);
    }
  };

  const openAssignPresidentModal = (club: ClubItem) => {
    setAssigningClub(club);
    setSelectedPresidentId(club.presidentId ?? "");
    setAssignError(null);
  };

  const handleAssignPresident = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!assigningClub) {
      return;
    }

    setAssignError(null);
    const parsed = assignPresidentSchema.safeParse({
      presidentId: selectedPresidentId || null,
    });
    if (!parsed.success) {
      setAssignError("Geçerli bir kullanıcı seçin.");
      return;
    }

    setIsAssigning(true);
    try {
      await apiClient.patch(
        `/api/clubs/${assigningClub.id}/president`,
        parsed.data,
      );
      setFeedback({
        type: "success",
        message: `"${assigningClub.name}" kulübünün başkanı güncellendi.`,
      });
      setAssigningClub(null);
      await loadAdminData(userSearch);
    } catch (err) {
      setAssignError(
        err instanceof ApiError ? err.error : "Başkan ataması yapılamadı.",
      );
    } finally {
      setIsAssigning(false);
    }
  };

  const handleSearchUsers = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void loadAdminData(userSearch);
  };

  if (!authChecked) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        Yetki kontrol ediliyor...
      </div>
    );
  }

  if (!currentUser || currentUser.role !== "ADMIN") {
    return <AccessDeniedCard requiredRoleLabel="Admin" />;
  }

  const selectableUsers = users.filter((user) => user.role !== "ADMIN");

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Admin Yönetim Paneli
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Yeni kulüpler oluşturabilir ve kullanıcılara kulüp başkanı yetkisi
            atayabilirsiniz.
          </p>
        </div>

        <Button
          onClick={() => {
            setClubFieldErrors({});
            setClubModalError(null);
            setIsCreateClubOpen(true);
          }}
        >
          Yeni Kulüp Ekle
        </Button>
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
            Kulüpler ve Başkanlar
          </h2>
          <Badge variant="info">{clubs.length}</Badge>
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Kulüpler yükleniyor...
            </div>
          ) : clubs.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Henüz kulüp oluşturulmamış.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Kulüp Adı</th>
                    <th className="px-4 py-3 font-medium">Kulüp Başkanı</th>
                    <th className="px-4 py-3 text-right font-medium">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {clubs.map((club) => (
                    <tr
                      key={club.id}
                      className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {club.name}
                        </p>
                        {club.description && (
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            {club.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {club.president ? (
                          <div>
                            <p className="font-medium text-zinc-900 dark:text-zinc-100">
                              {club.president.firstName}{" "}
                              {club.president.lastName}
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                              {club.president.email}
                            </p>
                          </div>
                        ) : (
                          <Badge variant="warning">Başkan Atanmamış</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openAssignPresidentModal(club)}
                        >
                          {club.president ? "Başkanı Değiştir" : "Başkan Ata"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Kullanıcılar
            </h2>
            <Badge variant="default">{users.length}</Badge>
          </div>

          <form onSubmit={handleSearchUsers} className="flex gap-2">
            <Input
              placeholder="Ad, e-posta veya öğrenci no..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
            <Button type="submit" variant="outline">
              Ara
            </Button>
          </form>
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          {users.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Listelenecek kullanıcı bulunamadı.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Ad Soyad</th>
                    <th className="px-4 py-3 font-medium">E-posta</th>
                    <th className="px-4 py-3 font-medium">Öğrenci No</th>
                    <th className="px-4 py-3 font-medium">Rol</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {users.map((user) => {
                    const roleMeta = ROLE_META[user.role];
                    return (
                      <tr
                        key={user.id}
                        className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                      >
                        <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                          {user.firstName} {user.lastName}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {user.email}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                          {user.studentNumber || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={roleMeta.variant}>
                            {roleMeta.label}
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
        open={isCreateClubOpen}
        onClose={() => setIsCreateClubOpen(false)}
        title="Yeni Kulüp Oluştur"
        description="İsterseniz oluştururken doğrudan bir kulüp başkanı da atayabilirsiniz."
      >
        {clubModalError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            {clubModalError}
          </div>
        )}

        <form onSubmit={handleCreateClub} noValidate className="space-y-4">
          <Input
            label="Kulüp Adı"
            required
            placeholder="Örn. KOU Yazılım Kulübü"
            value={clubForm.name}
            onChange={(e) =>
              setClubForm((prev) => ({ ...prev, name: e.target.value }))
            }
            error={clubFieldErrors.name}
          />
          <Input
            label="Açıklama"
            placeholder="Kulüp açıklaması (opsiyonel)"
            value={clubForm.description}
            onChange={(e) =>
              setClubForm((prev) => ({ ...prev, description: e.target.value }))
            }
            error={clubFieldErrors.description}
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="create-club-president"
              className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Kulüp Başkanı (Opsiyonel)
            </label>
            <select
              id="create-club-president"
              value={clubForm.presidentId}
              onChange={(e) =>
                setClubForm((prev) => ({
                  ...prev,
                  presidentId: e.target.value,
                }))
              }
              className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <option value="">Başkan seçilmedi</option>
              {selectableUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.firstName} {user.lastName} ({user.email})
                </option>
              ))}
            </select>
            {clubFieldErrors.presidentId && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {clubFieldErrors.presidentId[0]}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setIsCreateClubOpen(false)}
            >
              Vazgeç
            </Button>
            <Button type="submit" isLoading={isCreatingClub}>
              Kulüp Oluştur
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(assigningClub)}
        onClose={() => setAssigningClub(null)}
        title={`Başkan Ata — ${assigningClub?.name ?? ""}`}
        description="Seçilen kullanıcıya CLUB_PRESIDENT rolü verilir; önceki başkanın rolü güncellenir."
      >
        {assignError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            {assignError}
          </div>
        )}

        <form onSubmit={handleAssignPresident} className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="assign-president-select"
              className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Kullanıcı Seçin
            </label>
            <select
              id="assign-president-select"
              value={selectedPresidentId}
              onChange={(e) => setSelectedPresidentId(e.target.value)}
              className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <option value="">Başkanlığı Kaldır</option>
              {selectableUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.firstName} {user.lastName} — {user.email}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAssigningClub(null)}>
              Vazgeç
            </Button>
            <Button type="submit" isLoading={isAssigning}>
              Kaydet
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
