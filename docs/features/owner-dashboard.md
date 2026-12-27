# Dashboard Analitik Owner & `ReportService`

| Metadata         | Nilai                                                                                                                                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Slug             | `owner-dashboard`                                                                                                                                                                                                 |
| Status           | `IN_PROGRESS`                                                                                                                                                                                                     |
| Lane             | Lane B                                                                                                                                                                                                            |
| Owner            | Belum ditetapkan                                                                                                                                                                                                  |
| Reviewer         | Reviewer lintas lane (Lane C)                                                                                                                                                                                     |
| Branch / PR      | `feat/owner-report-service / TBD`                                                                                                                                                                                 |
| Referensi PRD/FR | [`prd/04-fr-owner.md`](../../prd/04-fr-owner.md), FR-020; FR-041; [`prd/12-telegram.md`](../../prd/12-telegram.md) R.3, R.8; [`prd/15-quality-security-testing.md`](../../prd/15-quality-security-testing.md) U.9 |
| Dibuat           | 2026-12-27                                                                                                                                                                                                        |
| Diperbarui       | 2026-12-27                                                                                                                                                                                                        |

## 1. Masalah dan Outcome

Dashboard dan Simulator Telegram menghitung penjualan dari status/tanggal `Order`, sehingga pembayaran, refund, periode kalender WIB, dan laporan lintas kanal dapat berbeda. Satu `ReportService` berbasis pembayaran PostgreSQL menjadi sumber kebenaran dashboard dan command laporan Telegram.

## 2. Scope

### In Scope

- Periode `today`, `7d`, dan `30d` berbasis hari kalender `Asia/Jakarta`, pembanding sama panjang, serta agregasi berdasarkan `Payment.status` dan `paidAt`.
- Dashboard Owner: KPI berperiode, jumlah refund tertunda terpisah, grafik harian 7/30 hari dengan zero-fill, label/empty state aksesibel.
- Pemindahan query KPI dari `admin.actions.ts` ke `ReportService`.
- Command Telegram `/sales_today`, `/sales_week`, `/sales_month`, `/summary`, dan `/dashboard` menggunakan `ReportService`.
- Unit tests aturan periode WIB/zero-fill dan integration tests PostgreSQL terhadap pembayaran/status otorisasi dan kesamaan angka.

### Out of Scope

- Perubahan schema/migration, Route Handler baru, inventory task, perombakan `useAdminViewModel.ts`, dan library chart baru.
- Perubahan command Telegram selain pemakaian laporan bersama yang terkait.

### 2.3 Kontrak Bersama yang Disentuh

- [x] Tidak ada kontrak bersama yang berubah
- [ ] `prisma/schema.prisma`
- [ ] `ErrorCode` / `ActionResult`
- [ ] `AuthContext` / guard peran
- [ ] Environment variables
- [ ] Design tokens atau komponen lintas lane

## 3. User Story dan Acceptance Criteria

**User story:** Sebagai Owner, saya ingin melihat angka penjualan dan tren yang konsisten dengan Simulator Telegram, sehingga keputusan operasional memakai satu sumber kebenaran.

- [x] PAID dihitung dari `Payment.amount` dan `Payment.paidAt`; REFUNDED dikeluarkan; REFUND_PENDING dilaporkan terpisah.
- [x] AOV adalah omzet / jumlah Payment PAID, dibulatkan; status order PROCESSING/SHIPPED tidak mengubah eligibility pembayaran.
- [x] `today`, `7d`, `30d` menggunakan hari kalender WIB termasuk hari ini, dengan periode sebelumnya berukuran sama.
- [x] Grafik memilih tepat 7 atau 30 hari, mengisi hari tanpa penjualan dengan 0.
- [x] Pilihan periode KPI dan pilihan grafik bekerja tanpa state tambahan di `useAdminViewModel.ts`; tidak ada library chart baru.
- [x] Lima command Telegram laporan memakai hasil `ReportService` yang sama dengan dashboard; non-OWNER ditolak.
- [x] Empty state, loading/error response, keyboard, dan label grafik ditangani di UI.

## 4. Alur Pengguna

Owner membuka `/admin` → Server Action memperoleh dashboard/report DTO melalui service ber-guard Owner → dashboard menampilkan ringkasan awal dan grafik. Owner mengganti rentang KPI atau panjang grafik → komponen laporan meminta data melalui Server Action yang sama. Simulator menjalankan command → service mengagregasi data dengan aturan yang sama → formatter membentuk pesan.

## 5. Desain Teknis

### 5.1 Pemetaan Frontend MVVM

| Lapisan            | File/Modul                                                       | Tanggung jawab                                                     |
| ------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------ |
| Model/DTO          | `src/models/domain/reportRules.ts`, `src/models/types/report.ts` | Batas tanggal WIB, tipe report dan DTO grafik                      |
| ViewModel          | Tidak mengubah `src/hooks/useAdminViewModel.ts`                  | State lokal kontrol laporan tetap dalam komponen laporan           |
| View               | Organism laporan Admin terpisah                                  | Periode KPI, toggle grafik, KPI dan representasi grafik accessible |
| Server composition | `src/app/(owner)/admin/page.tsx`                                 | Mengirim report awal melalui data dashboard                        |

State pilihan rentang KPI/grafik bersifat lokal UI pada organism laporan. Server tetap sumber data; interaksi memanggil Server Action. Grafik memakai HTML/CSS/teks semantik tanpa dependency chart.

### 5.2 Komposisi Komponen

- Atomic level: organism laporan terpisah di area Admin, berisi subkomponen KPI/grafik seperlunya.
- Compound Components: tidak diperlukan; props eksplisit dan kontrol lokal sudah cukup.
- Gunakan tombol/radio semantik, ringkasan tekstual untuk chart, serta empty state tanpa visualisasi kosong yang menyesatkan.

### 5.3 Alur Backend

```text
Server Component / Server Action / Telegram service → ReportService → report.repository.ts → Prisma → PostgreSQL
```

- Boundary: `admin.actions.ts` dan router command Simulator; tidak ada Route Handler baru.
- Service: `report.service.ts`, semua operasi wajib `requireRole(Role.OWNER)`.
- Authorization: guard service; setiap pemanggilan dashboard/report/Telegram terotorisasi.
- Repository: query Payment dan agregasi data penjualan yang dibutuhkan; tidak berisi business rule.
- Transaction/idempotency: N/A untuk query read-only.
- Audit: jejak perintah Simulator yang sudah ada tetap ditulis setelah command.

### 5.4 Data dan Migration

- Schema, constraint, index, dan migration tidak berubah.
- Gunakan `Payment.status`, `amount`, `paidAt`; periode query half-open `[start, end)` agar batas tanggal deterministik.
- Existing Payment index `[orderId, status]` mungkin tidak mengoptimalkan filter `status + paidAt`; tidak menambah index di scope ini.
- Tidak ada backfill; rollback dengan revert kode.

### 5.5 Kontrak API/Action

| Kontrak                       | Input                                       | Output sukses                                 | Error yang diharapkan                       |
| ----------------------------- | ------------------------------------------- | --------------------------------------------- | ------------------------------------------- |
| `getAdminDashboardDataAction` | —                                           | data admin + report hari ini dan seri 30 hari | hasil gagal yang sudah berlaku              |
| `getAdminReportAction`        | periode KPI `today` / `7d` / `30d`          | `ReportSalesSummaryDTO`                       | validasi periode / error action aman        |
| `ReportService`               | periode, panjang grafik, dan `now` opsional | report DTO penjualan dan perbandingan         | guard menolak non-OWNER                     |
| Command Telegram              | teks command dan actor id                   | teks format dari DTO report                   | error guard/service tidak menghasilkan data |

## 6. Security dan Privacy

- Autentikasi/otorisasi enforced di service dengan `requireRole(Role.OWNER)`, termasuk pemanggilan dari Simulator.
- Tidak menerima role/identitas dari input client selain identitas actor yang sudah ditetapkan boundary.
- Data agregat minimum; tidak mengirim PII ke DTO grafik atau pesan laporan.
- Test eksplisit menolak role bukan Owner.

## 7. Performance, Cache, dan Reliability

- Agregasi hanya memilih nilai yang diperlukan dan memakai rentang tanggal terbatas/deterministik.
- Query report read-only; dashboard/report tidak di-cache lintas Owner.
- Data grafik dibatasi 30 hari dan zero-fill dilakukan sebagai transformasi domain dari tanggal kalender.
- Kegagalan DB diteruskan ke boundary yang ada; tanpa fallback mock.

## 8. Error dan Edge Cases

- Batas hari WIB 23:59/00:01, pergantian bulan/tahun, serta periode sebelumnya.
- Tidak ada payment atau semua hari kosong; grafik mengandung titik bernilai nol.
- Refund tidak dihitung sebagai omzet dan refund pending terpisah.
- Order proses/kirim tetap dihitung bila Payment berstatus PAID.
- Non-OWNER ditolak oleh service.
- Kegagalan PostgreSQL tidak berubah menjadi laporan sukses kosong.

## 9. Test Plan

### Unit

- [x] Batas tanggal WIB, perubahan bulan, serta zero-fill periode grafik 7/30 hari.

### Integration

- [x] `tests/integration/report.service.test.ts` terhadap PostgreSQL: PAID, REFUNDED, REFUND_PENDING, status order PROCESSING/SHIPPED, role non-OWNER, dan kesamaan angka Telegram/dashboard.
- [x] Gunakan `now` dan tanggal fixture khusus; hapus fixture setelah test.

### E2E dan UI

- [ ] Jalankan verifikasi browser untuk periode KPI/grafik, keyboard, responsive viewport, dan accessibility scan.
- [x] Tidak menambah Route Handler atau dependency chart.

## 10. File Terdampak

- `src/models/domain/reportRules.ts`, `src/models/types/report.ts` — aturan kalender WIB, zero-fill, dan DTO report.
- `src/server/repositories/report.repository.ts`, `src/server/services/report.service.ts` — query pembayaran, agregasi, dan authorization.
- `src/actions/admin.actions.ts` — pemuatan report awal dan action period KPI; query KPI lama dihapus.
- `src/server/services/telegram-simulator.service.ts`, `src/models/domain/telegramFormatter.ts` — command/format report dan top-products bersama.
- `src/models/types/admin.ts`, organism Admin dashboard/KPI/chart — DTO, kontrol periode, visualisasi, dan empty state.
- `tests/unit/models/reportRules.test.ts`, `tests/unit/models/telegramFormatter.test.ts`, `tests/integration/report.service.test.ts` — aturan domain, formatter, PostgreSQL, otorisasi, dan kesamaan angka.

## 11. Hasil Validasi

| Pemeriksaan       | Hasil     | Catatan                                                              |
| ----------------- | --------- | -------------------------------------------------------------------- |
| `pnpm.cmd check`  | `PASS`    | Lint, format check, dan typecheck                                    |
| `pnpm.cmd test`   | `PASS`    | 24 file, 115 test; termasuk integrasi report pada PostgreSQL test DB |
| `pnpm.cmd build`  | `PASS`    | Production build selesai                                             |
| Browser/a11y scan | `NOT RUN` | Validasi browser viewport/keyboard/axe belum dijalankan              |

## 12. Keputusan dan Risiko Tersisa

- `Payment.paidAt` menentukan periode; status Order tidak menyaring transaksi yang telah dibayar.
- Chart mengagregasi tanggal WIB di PostgreSQL dan mengisi tanggal kosong pada fungsi domain.
- Belum ada index gabungan `(status, paidAt)`; performa agregasi perlu dipantau tanpa perubahan schema dalam scope ini.
- Perlu browser smoke test responsive, keyboard, dan axe sebelum menandai dokumen `DONE`.
- Toolchain mencetak peringatan konfigurasi Prisma `package.json#prisma` deprecated serta peringatan Vite `configLoader`; tidak menyebabkan build/test gagal.
