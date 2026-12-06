# Feature: Unified Editorial Notifications (SweetAlert2)

## 1. Tujuan & Scope

Menyatukan seluruh notifikasi aksi pengguna (berhasil, gagal, peringatan, informasi, dan konfirmasi aksi sensitif seperti pembatalan pesanan serta penghapusan alamat) menggunakan **SweetAlert2** yang dikustomisasi mengikuti design system landing page **ZCorté**.

## 2. Arsitektur & Design Tokens

- **Dependency:** `sweetalert2` (MIT, ~29 KB gzipped, zero runtime dependencies, built-in TypeScript types).
- **Theme Stylesheet:** `src/styles/sweetalert-zcorte.css` (diimpor oleh `src/app/globals.css`) menggunakan CSS variables landing page:
  - Surface: `--surface-raised` (`#f7f7f4`), border `--line` (`#d0d2d0`), sudut tajam `0px`.
  - Tipografi: `--font-display` (`Archivo`, uppercase, wide tracking) untuk judul dan `--font-body` (`Geist`) untuk pesan.
  - Status accent border: `--color-status-success` (`#166534`), `--color-status-error` (`#991b1b`), `--color-status-warning` (`#854d0e`), dan `--ink` (`#272b2c`).
  - Tombol: `buttonsStyling: false` dengan class monokrom `--button` / `--button-hover` / `--button-text` dan varian destruktif.
  - Aksesibilitas: menghormati `prefers-reduced-motion`.
- **Helper Terpusat:** `src/lib/notify.ts` mengekspor `notify.success`, `notify.error`, `notify.warning`, `notify.info`, dan `notify.confirm`.

## 3. Titik Integrasi

- **Storefront & Auth:** `useAuthViewModel`, `useProductDetailViewModel`, `WishlistProvider`, `WishlistGridView`, `useCheckoutViewModel`, `useChatAssistantViewModel`.
- **Customer Account & Orders:** `useAccountViewModel` (termasuk konfirmasi hapus alamat), `useOrderDetailViewModel` (termasuk konfirmasi pembatalan order `PENDING`).
- **Owner Admin Panel:** `useAdminViewModel`, `AdminInventoryView`, `AdminSettingsView`, `useTelegramSimulatorViewModel`.

## 4. Verifikasi

- Unit test: `pnpm exec vitest run tests/unit/lib/notify.test.ts`
- Quality gates: `pnpm format:check && pnpm lint && pnpm typecheck`
- Kepatuhan `NFR-06`: seluruh file baru/modifikasi ≤ 250 baris.
