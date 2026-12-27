# Authentication UI — Login, Registration & Session Access

| Metadata         | Nilai                              |
| ---------------- | ---------------------------------- |
| Slug             | `auth-ui`                          |
| Status           | `IN_PROGRESS`                      |
| Lane             | `Lane A`                           |
| Owner            | `SIDQI (Frontend / Lane A)`        |
| Reviewer         | `DINO / KANEKA`                    |
| Branch / PR      | `feat/auth-guard`                  |
| Referensi PRD/FR | `prd/03-fr-customer.md` (`FR-010`) |
| Dibuat           | `2026-11-24`                       |
| Diperbarui       | `2026-12-17`                       |

## 1. Masalah dan Outcome

Sebelumnya storefront ZCorté belum memiliki halaman `/login` dan `/register` untuk otentikasi pembeli atau owner. Akses fitur akun, checkout resmi (`FR-007`), serta area owner `/admin` memerlukan kredensial login yang sah. Selain itu, diperlukan desain khusus login dan register bertema editorial luxury 50/50 split-screen tanpa Header dan Footer storefront agar pengunjung dapat fokus sepenuhnya pada proses autentikasi.

Outcome yang dicapai:

1. **Isolasi Layout via Route Groups:** Storefront dipindahkan ke route group `(storefront)` dengan `Header`, `Footer`, dan `CartDrawer`. Halaman autentikasi dipindahkan ke route group `(auth)` dengan layout clean tanpa Header dan Footer.
2. **50/50 Editorial Split Layout (`AuthSplitLayout`):**
   - Kolom kiri (Desktop `md:block`): Visual fashion editorial beresolusi tinggi (`campaign-main-1.jpeg` untuk login, `campaign-outdoor-mist.jpeg` untuk register), dark gradient luxury overlay, ZCorté wordmark, editorial eyebrow, display headline, dan brand tagline.
   - Kolom kanan: Navigasi cepat "← Back to store", form autentikasi berpusat secara ergonomis dan minimalis tanpa border kartu kaku.
3. Halaman `/login` (Sign In) bertema editorial ZCorté khusus `CUSTOMER` dengan input email, password, toggle visibility, dan tombol _"Customer Demo"_ untuk kenyamanan demonstrasi kompetisi.
4. Halaman terpisah `/admin/login` bertema gelap **Owner Studio** khusus `OWNER` (`src/app/(auth)/admin/login/page.tsx`) dengan tombol _"Owner Demo"_, tanpa tautan registrasi publik, dan penegakan role ketat di `loginAction`, `src/auth.ts`, serta `src/proxy.ts`.
5. Halaman `/register` (Create Account) dengan validasi nama lengkap, email unik, nomor telepon Indonesia (`+62`/`08`), dan password minimal 10 karakter sesuai `FR-010`.
6. Server Actions `loginAction`, `registerAction`, dan `logoutAction` pada `src/actions/auth.actions.ts` yang memverifikasi kredensial database PostgreSQL melalui Prisma dan `bcryptjs`.
7. Sesi Auth.js berbasis JWT dengan cookie HTTP-only dan masa aktif maksimal 7 hari.
8. Guard server untuk autentikasi dan role `OWNER`, proxy untuk early redirect, serta rate limit PostgreSQL untuk login dan registrasi.
9. Pemenuhan aturan Clean Code `NFR-06` (seluruh file berukuran ≤ 250 baris).

## 2. Scope

### In Scope (Task Frontend #7 — `FR-010`)

- Route groups `(storefront)` dan `(auth)` untuk isolasi navigasi/layout.
- Komponen `AuthSplitLayout.tsx` di `src/components/organisms/Auth/`.
- Halaman `/login` (`src/app/(auth)/login/page.tsx`), `/admin/login` (`src/app/(auth)/admin/login/page.tsx`), dan `/register` (`src/app/(auth)/register/page.tsx`).
- Organisms `LoginForm.tsx` dan `RegisterForm.tsx` di `src/components/organisms/Auth/`.
- Hook interaksi `useAuthViewModel.ts` dengan penanganan `callbackUrl`, toggle visibility, dan quick fill demo credentials.
- Server Action `auth.actions.ts` dan sesi Auth.js berbasis JWT dengan cookie HTTP-only maksimal 7 hari.
- Guard server `requireUser`/`requireRole` dan proxy redirect untuk `/account` serta `/admin`.
- Rate limit PostgreSQL untuk percobaan login dan registrasi; hanya kegagalan autentikasi yang dihitung dan login berhasil mereset bucket.
- Validasi Zod/Regex format nomor telepon Indonesia dan panjang password minimal 10 karakter.

### Out of Scope

- Google OAuth provider (sesuai PRD `prd/07-mvp-prototype-plan.md §Z.1`, tidak termasuk dalam R0).
- Reset password via email transaksional (direncanakan untuk R2).

### 2.3 Kontrak Bersama yang Disentuh

- [ ] Tidak ada kontrak bersama yang berubah
- [x] `prisma/schema.prisma` (`RateLimitBucket` digunakan oleh auth rate limit)
- [x] `ErrorCode` / `ActionResult`
- [x] `AuthContext` / guard peran
- [x] Environment variables (`src/config/env.ts`, `.env.example`)
- [ ] Design tokens (`src/app/globals.css`)

## 3. User Story dan Acceptance Criteria

**User story:** Sebagai pengunjung (Visitor) atau pemilik (Owner), saya ingin masuk ke akun ZCorté saya atau mendaftar akun baru melalui form yang aman dan mudah digunakan, sehingga saya dapat melakukan checkout, melihat pesanan, atau mengelola toko.

- [x] Given halaman `/login`, when pengguna mengklik tombol "Customer Demo", then field email dan password otomatis terisi kredensial seed `CUSTOMER` yang valid (tanpa tombol "Owner Demo").
- [x] Given halaman `/admin/login`, when pengguna mengklik tombol "Owner Demo", then field email dan password otomatis terisi kredensial seed `OWNER` yang valid.
- [x] Given akun `OWNER` mencoba login lewat `/login` atau akun `CUSTOMER` lewat `/admin/login`, when submit dijalankan, then ditolak dengan pesan portal yang sesuai dan sesi tidak diterbitkan.
- [x] Given form registrasi, when pengguna memasukkan password kurang dari 10 karakter, then muncul pesan error inline "Password must be at least 10 characters long".
- [x] Given kredensial yang valid saat login, when submit berhasil, then sesi Auth.js berbasis JWT dibuat dan pengguna diarahkan ke `callbackUrl` yang telah disanitasi atau dashboard portal masing-masing.
- [x] Given login gagal, when percobaan mencapai batas, then request berikutnya ditolak dengan error rate limit yang aman.
- [x] Given login berhasil, when bucket kegagalan tersedia, then bucket rate limit login dihapus.
- [x] Given aturan Clean Code `NFR-06`, when ukuran file diperiksa, then seluruh berkas auth ≤ 250 baris.

## 4. Desain Teknis (Pemetaan Frontend MVVM)

| Lapisan            | File/Modul                                                                   | Tanggung jawab                                                                           |
| ------------------ | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Model/Database     | `prisma/schema.prisma` (`User`, `RateLimitBucket`)                           | Model persistence akun dan bucket rate limit                                             |
| Server Boundary    | `src/actions/auth.actions.ts`, `src/auth.ts`                                 | Validasi input, verifikasi bcrypt, Auth.js credentials sign-in, dan hasil action         |
| Domain Rules       | `src/models/domain/authPortalRules.ts`                                       | Aturan murni portal auth (`customer` / `admin`), validasi role, dan sanitasi callbackUrl |
| ViewModel          | `src/hooks/useAuthViewModel.ts`                                              | State form, toggle password, quick fill demo, sanitasi redirect, error handling inline   |
| View (Organisms)   | `src/components/organisms/Auth/{AuthSplitLayout,LoginForm,RegisterForm}.tsx` | Komposisi antarmuka split portal terang/gelap, form login/register, dan alert aksesibel  |
| Server composition | `src/app/(auth)/{login,admin/login,register}/page.tsx`                       | Layout page, metadata (`noindex` pada `/admin/login`), dan Schema.org Breadcrumb JSON-LD |

## 5. Hasil Validasi

| Pemeriksaan         | Hasil  | Catatan                                            |
| ------------------- | ------ | -------------------------------------------------- |
| `pnpm lint`         | `PASS` | 0 error, 0 warning                                 |
| `pnpm format:check` | `PASS` | Seluruh file terformat rapi sesuai Prettier        |
| `pnpm typecheck`    | `PASS` | Lulus `tsc --noEmit` tanpa error                   |
| Batas ukuran file   | `PASS` | Seluruh berkas auth ≤ 250 baris (sesuai `NFR-06`)  |
| `pnpm build`        | `PASS` | Next.js 16 (Turbopack) build production berhasil   |
| `pnpm test`         | `PASS` | 3 unit test rate-limit key berhasil                |
| Manual auth flow    | `PASS` | Customer Demo berhasil setelah bucket auth direset |
