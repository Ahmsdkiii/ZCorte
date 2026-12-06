# Telegram Simulator UI & Owner Monitoring Console (`FR-041`, `FR-042`)

| Metadata         | Nilai                                                    |
| ---------------- | -------------------------------------------------------- |
| Slug             | `telegram-simulator-ui`                                  |
| Status           | `IN_PROGRESS`                                            |
| Lane             | `Lane C / Owner Ops`                                     |
| Owner            | `SIDQI (Frontend Lead)`                                  |
| Reviewer         | `DINO / KANEKA`                                          |
| Branch / PR      | `feat/telegram-simulator-ui`                             |
| Referensi PRD/FR | `prd/05-fr-innovation-telegram.md`, `prd/12-telegram.md` |
| Dibuat           | `2026-12-06`                                             |
| Diperbarui       | `2026-12-06`                                             |

## 1. Masalah dan Outcome

Owner memerlukan pusat simulasi Telegram Bot R0 di `/admin/telegram` untuk menguji perintah monitoring read-only (`/sales_today`, `/summary`, `/low_stock`, `/recent_orders`, `/orders`, `/order <nomor>`, `/pending_orders`, `/top_products`, `/dashboard`, `/help`) dan memeriksa inbox notifikasi otomatis (`NotificationLog`) tanpa membutuhkan bot Telegram eksternal.

Outcome yang dicapai:

1. Rute terproteksi `/admin/telegram` (dijaga `proxy.ts`, `(owner)/layout.tsx`, dan `requireRole(Role.OWNER)` pada setiap Server Action).
2. Console perintah interaktif dengan chip cepat, log respons `role="log" aria-live="polite"`, angka real-time dari PostgreSQL, minimisasi data pelanggan (tanpa alamat lengkap/telepon), serta pencatatan ke `audit_logs` (`channel: SIMULATOR`).
3. Inbox notifikasi otomatis dari `notification_logs` lengkap dengan filter tipe dan tombol **Scan Live Alerts** yang idempoten lewat `(recipientKey, dedupeKey)`.
4. Tautan langsung **Telegram Bot** di `AdminSidebar` dan unit test formatter Vitest.

## 2. Acceptance Criteria

- [x] Non-owner tidak dapat mengakses `/admin/telegram` maupun memanggil action simulator.
- [x] Perintah `/sales_today`, `/summary`, `/low_stock`, `/recent_orders`, `/order <nomor>`, dan `/help` mengembalikan angka nyata dari PostgreSQL.
- [x] Setiap perintah dicatat di `audit_logs` dengan `channel: "SIMULATOR"`.
- [x] Tombol **Scan Live Alerts** bersifat idempoten dan tidak menduplikasi notifikasi pada `(recipientKey, dedupeKey)`.
- [x] Unit test `telegramFormatter.test.ts` lolos dan seluruh berkas $\le 250$ baris (`NFR-06`).
