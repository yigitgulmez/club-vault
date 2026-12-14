# ClubVault — API Endpoint Şeması

Tüm API yanıtları JSON formatındadır. Yetkilendirme `HttpOnly` Cookie üzerinden yapılır.

## Standart Hata Formatı

Tüm `4xx` ve `5xx` yanıtları aşağıdaki yapıda döner:

```json
{
  "error": "Kısa ve anlaşılır hata mesajı",
  "details": {
    "email": ["Sadece .edu.tr uzantılı mail kabul edilir"]
  }
}
```
*(Not: `details` alanı sadece alan bazlı validasyon hatalarında bulunur.)*

---

## 1. Auth (`/api/auth`)

| Metot | Endpoint | Yetki | Gönderilen Veri (Body) | Başarılı Yanıt |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Herkes | `firstName`, `lastName`, `email`, `studentNumber`, `password` | `201` — Kullanıcı bilgisi + Cookie set |
| `POST` | `/api/auth/login` | Herkes | `email`, `password` | `200` — Kullanıcı bilgisi + Cookie set |
| `POST` | `/api/auth/refresh` | Refresh Cookie | *(Boş)* | `200` — Yeni Access & Refresh Cookie (Rotation) |
| `POST` | `/api/auth/logout` | Girişli | *(Boş)* | `200` — DB'den token silinir, Cookie temizlenir |
| `GET` | `/api/auth/me` | Girişli | — | `200` — `id`, `firstName`, `lastName`, `email`, `role`, `presidedClub?` |

---

## 2. Kulüp ve Kullanıcı Yönetimi (`/api/clubs`, `/api/users`)

| Metot | Endpoint | Yetki | Gönderilen Veri (Body / Query) | Başarılı Yanıt |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/clubs` | Girişli | — | `200` — Tüm kulüpler ve başkan bilgisi |
| `POST` | `/api/clubs` | `ADMIN` | `name`, `description?`, `presidentId?` | `201` — Oluşturulan kulüp |
| `PATCH` | `/api/clubs/[id]/president` | `ADMIN` | `presidentId` (`string \| null`) | `200` — Güncel kulüp (eski/yeni başkan rolleri güncellenir) |
| `GET` | `/api/users` | `ADMIN` | `?search=...` *(opsiyonel)* | `200` — Kullanıcı listesi (başkan atama ekranı için) |

---

## 3. Ekipman Envanteri (`/api/equipment`)

| Metot | Endpoint | Yetki | Gönderilen Veri (Body / Query) | Başarılı Yanıt |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/equipment` | Girişli | `?clubId=...&status=AVAILABLE\|BORROWED\|MAINTENANCE` | `200` — Ekipman listesi + kulüp adı + `hasStockAlert` |
| `POST` | `/api/equipment` | `CLUB_PRESIDENT` | `name`, `description?`, `serialNumber?` | `201` — Ekipman ekler + üyelere `NEW_STOCK` bildirimi |
| `PATCH` | `/api/equipment/[id]` | `CLUB_PRESIDENT` *(kendi kulübü)* | `name?`, `description?`, `serialNumber?`, `status?` (`AVAILABLE` / `MAINTENANCE`) | `200` — Bakımdan çıkarsa `BACK_IN_STOCK` tetikler |
| `DELETE` | `/api/equipment/[id]` | `CLUB_PRESIDENT` *(kendi kulübü)* | — | `200` — *(Ödünç geçmişi varsa `409 Conflict`)* |

---

## 4. Ödünç Alma ve İade (`/api/loans`)

| Metot | Endpoint | Yetki | Gönderilen Veri (Body / Query) | Başarılı Yanıt |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/loans` | Girişli | `?status=ACTIVE\|RETURNED` *(opsiyonel)* | `200` — Yalnızca giriş yapan üyenin kendi ödünçleri |
| `POST` | `/api/loans` | Girişli | `equipmentId` | `201` — `dueDate = +7 gün`, `LOAN_CREATED` bildirimi *(az önce alındıysa `409 Conflict`)* |
| `PATCH` | `/api/loans/[id]/return` | Girişli *(kendi kaydı)* | — | `200` — `RETURNED`, ekipman `AVAILABLE` + `BACK_IN_STOCK` tetikler |

---

## 5. Bildirimler ve Stok Alarmları (`/api/notifications`, `/api/stock-alerts`)

| Metot | Endpoint | Yetki | Gönderilen Veri (Body) | Başarılı Yanıt |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Girişli | — | `200` — 48s/24s/1s lazy check sonrası bildirim listesi + `unreadCount` |
| `PATCH` | `/api/notifications/[id]/read` | Girişli *(kendi bildirimi)* | — | `200` — Tek bildirimi okundu yapar |
| `PATCH` | `/api/notifications/read-all` | Girişli | — | `200` — Tüm bildirimleri okundu yapar |
| `POST` | `/api/stock-alerts` | Girişli | `equipmentId` | `201` — *(Ekipman zaten `AVAILABLE` ise `400 Bad Request`)* |
| `DELETE` | `/api/stock-alerts/[equipmentId]` | Girişli | — | `200` — Stok alarmını iptal eder |