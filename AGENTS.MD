# ClubVault — Agent & Proje Kuralları

## 1. Proje Özeti
**ClubVault**, üniversite öğrenci kulüplerinin laboratuvar ve donanım envanterini yönettiği, rol tabanlı ve güvenli bir ekipman ödünç alma/takip platformudur.

## 2. Teknoloji Yığını (Kesin Kurallar)
- **Framework:** Next.js (App Router, TypeScript)
- **Runtime & Paket Yöneticisi:** Sadece `bun` ve `bunx` kullan. (`npm`, `yarn`, `pnpm` KULLANMA)
- **Veritabanı:** Neon (PostgreSQL) + Prisma ORM
- **Validasyon:** Zod (Tüm API input'ları ve form verileri için zorunlu)
- **Şifreleme:** Argon2id (bcrypt veya düz metin KULLANMA)
- **Auth:** JWT (Access Token + Refresh Token) — `HttpOnly`, `Secure`, `SameSite=Lax` Cookie içinde.

## 3. Veritabanı ve Prisma Kuralları
Şema 5 tablodan oluşur: `User`, `Club`, `Equipment`, `Loan`, `RefreshToken`.
- Tüm ID'ler `UUID` olmak zorundadır (tahmin edilebilir integer ID yasak).
- `User` tablosunda `firstName` (`String`), `lastName` (`String`) ve `studentNumber` (`String? @unique`) alanları bulunur.
- **Kritik İş Mantığı (Transaction):**
  - **Ödünç Alma:** `prisma.$transaction` içinde aynı anda `Loan` kaydı (`ACTIVE`) açılmalı ve `Equipment.status` -> `BORROWED` yapılmalıdır.
  - **İade Etme:** `prisma.$transaction` içinde `Loan.returnedAt = now()`, `Loan.status = RETURNED` ve `Equipment.status = AVAILABLE` yapılmalıdır.
- `Equipment` silme kuralı `Loan` üzerinde `onDelete: Restrict` olmalıdır (hareket geçmişi bozulamaz).

## 4. Güvenlik ve Auth Kuralları
- **Kayıt Kuralları (Zod):** Öğrenci kaydında yalnızca geçerli öğrenci e-postası (`.edu.tr` uzantılı) ve rakamlardan oluşan `studentNumber` kabul edilir. `ADMIN` hesabı `prisma/seed.ts` ile oluşturulur.
- **Access Token:** Kısa ömürlü (15 dk), stateless JWT.
- **Refresh Token Rotation (Zorunlu):** `/api/auth/refresh` çağrıldığında `prisma.$transaction` içinde eski `RefreshToken` veritabanından silinir, yerine yeni bir Refresh Token üretilip hash'i DB'ye kaydedilir ve her iki yeni token Cookie olarak set edilir.
- **Logout:** Veritabanındaki ilgili `RefreshToken` kaydı silinir ve Cookie'ler temizlenir.
- **IDOR Koruması (Kritik):**
  - `CLUB_PRESIDENT` yalnızca kendi başkanı olduğu kulübün (`Club.presidentId === user.id`) ekipmanlarını ekleyebilir, güncelleyebilir veya silebilir.
  - `MEMBER` yalnızca kendi ödünç kayıtlarını görebilir/yönetebilir.
  - Yetki kontrolleri her zaman sunucu tarafında (Route Handler / Middleware) yapılır; istemciden gelen `userId` veya `role` bilgisine asla güvenilmez.

## 5. Roller
- `ADMIN`: Kulüp oluşturur, kullanıcılara `CLUB_PRESIDENT` yetkisi atar, tüm sistemi görür.
- `CLUB_PRESIDENT`: Sadece kendi kulübünün envanterini yönetir + normal üye gibi ekipman ödünç alabilir.
- `MEMBER`: Müsait ekipmanları listeler, ödünç alır, iade eder ve kendi geçmişini görür.

## 6. Klasör Yapısı
- `prisma/` — `schema.prisma` ve `seed.ts`
- `src/app/api/` — Next.js Route Handlers (`auth`, `clubs`, `equipment`, `loans`) [Backend]
- `src/app/(auth)/` — `login`, `register` sayfaları [Frontend]
- `src/app/(dashboard)/` — ana panel (ödünç alma), `loans`, `club`, `admin` sayfaları [Frontend]
- `src/components/` — `ui/` ve `layout/` (Navbar, Sidebar) [Frontend]
- `src/lib/prisma.ts` — Prisma Client singleton [Backend]
- `src/lib/auth/` — `jwt.ts`, `password.ts` (Argon2id), `cookies.ts` [Backend]
- `src/lib/validations/` — Paylaşılan Zod şemaları [Ortak Kontrat]
- `src/lib/api-client.ts` — Frontend API yardımcısı (401 durumunda refresh atan yapı) [Frontend]
- `src/middleware.ts` — Rota koruma ve JWT doğrulama [Backend]

## 7. Git & GitHub İş Akışı
- `main` branch'ine doğrudan commit/push ATMA.
- **Kural:** `1 Issue = 1 Branch = 1 PR`.
- **Branch İsimlendirme:** `<feat|fix|chore>/<issue-no>-<kisa-aciklama>` (Örn: `feat/2-auth-api`).
- PR açıklamasına ilgili issue'yu kapatması için mutlaka `Closes #<issue-no>` ekle.
- Değişiklikleri küçük, okunabilir ve tek bir sorumluluğa odaklı tut.

## 8. Mimari / API Kuralları
- **API Sözleşmesi:** Tüm endpoint yolları, yetki kuralları ve standart hata formatı için `docs/API.md` dosyasını referans al; buradaki kontratın dışına çıkma.