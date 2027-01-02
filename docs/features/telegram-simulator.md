# Telegram Simulator Backend

| Metadata         | Nilai                                              |
| ---------------- | -------------------------------------------------- |
| Slug             | `telegram-simulator`                               |
| Status           | `DONE`                                             |
| Lane             | Lane C                                             |
| Owner            | ZeroCode                                           |
| Reviewer         | Lane B                                             |
| Branch / PR      | `feat/telegram-simulator-backend`                  |
| Referensi PRD/FR | `prd/05-fr-innovation-telegram.md`, FR-041, FR-042 |
| Dibuat           | 2026-12-30                                         |
| Diperbarui       | 2026-12-30                                         |

## 1. Masalah dan Outcome

Owner membutuhkan monitoring Telegram Simulator yang memakai data runtime PostgreSQL dan menyimpan notifikasi penting secara idempotent. Outcome: laporan simulator konsisten dengan dashboard, sedangkan event pembayaran dan stok tersedia di inbox `NotificationLog` tanpa duplikasi.

## 2. Scope

### In Scope

- Routing `/sales_today`, `/summary`, `/low_stock`, dan `/recent_orders` melalui `ReportService`.
- Pembacaan low-stock dan recent orders melalui repository server.
- Persistensi `ORDER_PAID` dan `LOW_STOCK`/`OUT_OF_STOCK` ke `NotificationLog` dengan dedupe key.
- Inbox notifikasi terbatas pada owner yang sedang login.
- Regression test untuk routing report dan persistensi notifikasi.

### Out of Scope

- Telegram webhook R1, account linking, dan provider Telegram eksternal.
- Aksi tulis melalui Telegram.
- Perubahan schema atau migration.

### 2.3 Kontrak Bersama yang Disentuh

- [x] Tidak ada kontrak bersama yang berubah
- [ ] `prisma/schema.prisma`
- [ ] `ErrorCode` / `ActionResult`
- [ ] `AuthContext` / guard peran
- [ ] Environment variables
- [ ] Design tokens atau komponen lintas lane

## 3. User Story dan Acceptance Criteria

**User story:** Sebagai Owner, saya ingin menjalankan laporan monitoring dan melihat notifikasi pembayaran/stok, sehingga kondisi toko dapat dipantau dari simulator secara konsisten dan aman.

- [x] Command laporan memakai `ReportService`, bukan query Prisma langsung di simulator.
- [x] `ORDER_PAID` dan alert stok disimpan ke `NotificationLog` dengan dedupe key.
- [x] Inbox hanya membaca notifikasi owner terkait.
- [x] Owner authorization tetap diterapkan pada action dan service.
- [x] Metadata command tidak menyimpan secret atau credential.

## 4. Alur Pengguna

Owner membuka `/admin/telegram`, menjalankan command melalui Server Action, lalu simulator memanggil `telegramSimulatorService` dan `ReportService`. Event pembayaran dipersist setelah transaksi pembayaran commit. Sinkronisasi alert stok menggunakan upsert berdasarkan recipient dan dedupe key.

## 5. Desain Teknis

### 5.1 Pemetaan Frontend MVVM

| Lapisan            | File/Modul                                   | Tanggung jawab                             |
| ------------------ | -------------------------------------------- | ------------------------------------------ |
| Model/DTO          | `src/models/types/report.ts`                 | DTO report low-stock dan recent orders     |
| ViewModel          | `src/hooks/useTelegramSimulatorViewModel.ts` | State console dan inbox existing           |
| View               | `src/components/organisms/Admin/Telegram/*`  | Render simulator existing                  |
| Server composition | `src/actions/telegram-simulator.actions.ts`  | Owner guard, action boundary, revalidation |

### 5.2 Komposisi Komponen

Tidak ada Compound Component baru. UI simulator existing sudah memiliki batas state dan komposisi yang cukup.

### 5.3 Alur Backend

```text
Server Action → Telegram Simulator Service → Report Service → Repository → Prisma → PostgreSQL
Payment Service → Notification Service → Prisma → PostgreSQL
```

- Boundary dan authorization: `src/actions/telegram-simulator.actions.ts` dengan `requireRole(Role.OWNER)`.
- Service/use case: `report.service.ts`, `telegram-simulator.service.ts`, `telegram-notification.service.ts`.
- Transaction boundary: pembayaran tetap commit lebih dahulu; notifikasi dicatat setelah commit agar kegagalan notifikasi tidak membatalkan transaksi.
- Idempotency: `NotificationLog` unique pada `(recipientKey, dedupeKey)` dan `upsert`.
- Audit: setiap command simulator tetap membuat `AuditLog` channel `SIMULATOR`.

### 5.4 Data dan Migration

Tidak ada perubahan model, constraint, index, migration, atau backfill. Runtime tetap membaca PostgreSQL melalui Prisma.

### 5.5 Kontrak API/Action

| Kontrak                          | Input          | Output sukses                           | Error yang diharapkan              |
| -------------------------------- | -------------- | --------------------------------------- | ---------------------------------- |
| `simulatorRunCommandAction`      | command string | `{ success: true, data: { reply } }`    | unauthorized, validation, internal |
| `getTelegramSimulatorDataAction` | none           | owner data + owner-scoped notifications | unauthorized, internal             |

## 6. Security dan Privacy

- Hanya Owner dapat menjalankan action dan report service.
- Inbox difilter dengan `recipientKey` owner server-side.
- Tidak ada identitas owner yang diterima dari payload client.
- Metadata audit menyimpan command untuk auditability existing; tidak menyimpan token/password.

## 7. Performance, Cache, dan Reliability

- Query report memakai `select` dan limit tervalidasi.
- Query independen pada summary tetap berjalan paralel.
- Deduplikasi memakai unique constraint existing.
- Notifikasi dipanggil setelah transaksi bisnis commit.

## 8. Error dan Edge Cases

- Report kosong menghasilkan pesan stabil dari formatter.
- Limit report di luar 1–100 ditolak.
- Owner tanpa notifikasi menerima inbox kosong.
- Event notifikasi berulang tidak membuat row kedua.
- Kegagalan pencatatan notifikasi tidak membatalkan pembayaran existing.

## 9. Test Plan

### Unit

- [ ] Routing command mendelegasikan report ke `ReportService`.
- [ ] `ORDER_PAID` memakai recipient dan dedupe key yang benar.
- [ ] Inbox notification owner-scoped.

### Integration

- [ ] Report output simulator konsisten dengan `ReportService` dan database PostgreSQL existing.
- [ ] Authorization Owner/non-Owner existing tetap diuji.

### E2E dan UI

- [ ] Command console dan inbox simulator existing.
- [ ] Responsive, keyboard, focus, dan accessibility existing.

## 10. File Terdampak

- `src/models/types/report.ts` — DTO report simulator.
- `src/server/repositories/report.repository.ts` — query recent orders.
- `src/server/services/report.service.ts` — use case low-stock/recent orders.
- `src/server/services/telegram-simulator.service.ts` — delegation command.
- `src/server/services/telegram-notification.service.ts` — owner-scoped inbox.
- `src/actions/telegram-simulator.actions.ts` — meneruskan owner ID ke inbox.
- `tests/unit/services/*` — regression coverage.

## 11. Hasil Validasi

| Pemeriksaan         | Hasil  | Catatan               |
| ------------------- | ------ | --------------------- |
| `pnpm lint`         | `PASS` |                       |
| `pnpm format:check` | `PASS` |                       |
| `pnpm typecheck`    | `PASS` |                       |
| Test relevan        | `PASS` | `33 files, 159 tests` |
| `pnpm build`        | `PASS` |                       |

## 12. Keputusan dan Risiko Tersisa

- Report service memakai repository inventory existing untuk menghindari duplikasi query low-stock.
- Command `/orders` dan `/pending_orders` dipertahankan sebagai compatibility alias/command existing.
- Telegram transport R1 belum termasuk scope.
