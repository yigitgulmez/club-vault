# ClubVault — Agent & Project Rules

## 1. Project Summary
**ClubVault** is a role-based, secure equipment lending and inventory tracking platform for university student clubs.

## 2. Tech Stack (Strict)
- **Framework:** Next.js (App Router, TypeScript)
- **Runtime & Package Manager:** Use `bun` and `bunx` ONLY (NO `npm`, `yarn`, `pnpm`).
- **Database:** Neon (PostgreSQL) + Prisma ORM
- **Validation:** Zod (required for all API inputs and forms)
- **Password Hashing:** Argon2id via `Bun.password` (NO bcrypt or plaintext)
- **Auth:** JWT (Access + Refresh Token) stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies.

## 3. Database & Prisma Rules
7 tables: `User`, `Club`, `Equipment`, `Loan`, `RefreshToken`, `Notification`, `StockAlert`.
- All IDs must be `UUID` (no sequential integer IDs).
- `User` includes `firstName` (`String`), `lastName` (`String`), and `studentNumber` (`String? @unique`).
- **Critical Transactions:**
  - **Borrow:** Inside `prisma.$transaction`, atomically run `equipment.updateMany({ where: { id, status: "AVAILABLE" }, data: { status: "BORROWED" } })`. If `count === 0`, return `409 Conflict`. Create `Loan` (`ACTIVE`) with `dueDate = now + 7 days` (early return allowed).
  - **Return:** Inside `prisma.$transaction`, set `Loan.returnedAt = now()`, `Loan.status = RETURNED`, and `Equipment.status = AVAILABLE`. Trigger `BACK_IN_STOCK` notifications for `StockAlert` subscribers and clear those alerts.
- `Loan` → `Equipment` relation uses `onDelete: Restrict` (lending history cannot be deleted).
- Notifications are **in-app only** (email is future scope; do not implement).

## 4. Security & Auth Rules
- **Registration (Zod):** Accept only `.edu.tr` emails and numeric `studentNumber`. Default `ADMIN` is created via `prisma/seed.ts`.
- **Access Token:** Short-lived (15m), stateless JWT.
- **Refresh Token Rotation (Mandatory):** On `/api/auth/refresh`, inside `prisma.$transaction`, delete the old `RefreshToken`, create and store the hash of a new one, and set both new cookies.
- **Logout:** Delete the `RefreshToken` from DB and clear auth cookies.
- **IDOR Protection (Critical):**
  - `CLUB_PRESIDENT` may only manage equipment belonging to their own club (`Club.presidentId === user.id`).
  - `MEMBER` may only view/return their own loans and read their own notifications.
  - Always enforce auth/role checks server-side (Route Handler / Middleware); never trust client-supplied `userId` or `role`.

## 5. Roles
- `ADMIN`: Creates clubs, assigns/changes `CLUB_PRESIDENT`, lists users, full system visibility.
- `CLUB_PRESIDENT`: Manages own club's inventory + can borrow equipment like a `MEMBER`.
- `MEMBER`: Browses equipment, borrows/returns items, sets stock alerts, views own history.

## 6. Folder Structure
- `prisma/` — `schema.prisma`, `seed.ts`
- `src/app/api/` — Route Handlers (`auth`, `clubs`, `users`, `equipment`, `loans`, `notifications`, `stock-alerts`) [Backend]
- `src/app/(auth)/` — `login`, `register` [Frontend]
- `src/app/(dashboard)/` — main lending view, `loans`, `club`, `admin` [Frontend]
- `src/components/` — `ui/`, `layout/` (Navbar, Sidebar) [Frontend]
- `src/lib/prisma.ts` — Prisma Client singleton [Backend]
- `src/lib/auth/` — `jwt.ts`, `password.ts`, `cookies.ts` [Backend]
- `src/lib/validations/` — Shared Zod schemas [Shared Contract]
- `src/lib/api-client.ts` — Frontend API client (auto-refresh on `401`) [Frontend]
- `src/middleware.ts` — Route protection & JWT verification [Backend]

## 7. Git & GitHub Workflow
- Never commit/push directly to `main`.
- **Rule:** `1 Issue = 1 Branch = 1 PR`.
- **Branch Naming:** `<feat|fix|chore>/<issue-no>-<short-desc>` (e.g., `feat/3-db-seed`).
- Include `Closes #<issue-no>` in the PR description.
- Keep changes small, readable, and single-purpose.

## 8. Architecture & API Contract
- Follow `docs/API.md` strictly for all routes, permissions, and the standard error format (`{ "error": string, "details"?: Record<string, string[]> }`).

## 9. Encoding & File Rules
- Always create and save all source files (`*.ts`, `*.tsx`, `*.json`, `*.md`, etc.) using **UTF-8 (without BOM)** encoding.
- Write Turkish characters (`ç, ğ, ı, İ, ö, ş, ü`) directly as valid UTF-8. When writing files via PowerShell, explicitly use `-Encoding utf8` (or prefer Node/Bun file-writing APIs).