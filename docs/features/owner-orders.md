# Manajemen Pesanan Owner

| Metadata         | Nilai                                                    |
| ---------------- | -------------------------------------------------------- |
| Slug             | `owner-orders`                                           |
| Status           | `DONE`                                                   |
| Lane             | Lane B                                                   |
| Owner            | DINO                                                     |
| Reviewer         | Kaneka                                                   |
| Branch / PR      | `feat/owner-orders / TBD`                                |
| Referensi PRD/FR | [`prd/04-fr-owner.md`](../../prd/04-fr-owner.md), FR-024 |
| Dibuat           | 2026-12-24                                               |
| Diperbarui       | 2026-12-24                                               |

## 1. Masalah dan Outcome

Owner membutuhkan satu alur aman untuk memproses pesanan setelah pembayaran, mengisi kurir dan nomor resi, menyaring daftar pesanan, serta menjalankan expiry pesanan yang melewati batas pembayaran. Outcome: perubahan status tervalidasi server, tercatat dalam `OrderStatusHistory`, stok pesanan kedaluwarsa dilepas satu kali, dan daftar admin tetap bersumber dari PostgreSQL.

## 2. Scope

### In Scope

- Server Actions Owner untuk daftar pesanan, update status, dan expire overdue orders.
- Filter status, rentang tanggal, pencarian order number/email, serta pagination.
- Transisi `PAID → PROCESSING → SHIPPED → COMPLETED`.
- Input courier dan tracking number saat pengiriman.
- Expire seluruh pesanan `PENDING_PAYMENT` yang melewati `expiresAt` secara berulang per batch.
- Wiring ke UI admin orders yang sudah ada tanpa redesign.

### Out of Scope

- Refund manual.
- Manajemen pelanggan.
- Audit log terpisah.
- Perubahan schema atau migration.
- Redesign dashboard admin.

### 2.3 Kontrak Bersama yang Disentuh

- [x] Tidak ada kontrak bersama yang berubah
- [ ] `prisma/schema.prisma`
- [ ] `ErrorCode` / `ActionResult`
- [ ] `AuthContext` / guard peran
- [ ] Environment variables
- [ ] Design tokens atau komponen lintas lane

## 3. User Story dan Acceptance Criteria

**User story:** Sebagai Owner, saya ingin memproses pesanan dan mengisi informasi pengiriman, sehingga status order pelanggan akurat dan stok pesanan kedaluwarsa tidak tertahan.

- [x] Owner dapat melihat daftar order dengan filter status, tanggal, pencarian order number/email, dan pagination.
- [x] Owner dapat mengubah `PAID → PROCESSING`, `PROCESSING → SHIPPED`, dan `SHIPPED → COMPLETED`.
- [x] Transisi ke `SHIPPED` memerlukan courier dan tracking number.
- [x] Transisi ilegal, perubahan manual ke `PAID`, dan akses non-Owner ditolak dengan error terstruktur.
- [x] Setiap perubahan status membuat `OrderStatusHistory` dengan aktor Owner, status asal/tujuan, dan alasan.
- [x] Tombol expire memproses semua order overdue, idempoten, dan melepas stok satu kali per order.
- [x] UI memiliki loading, success, error, empty, dan state pagination yang jelas.

## 4. Alur Pengguna

Happy path: Owner membuka Orders → memilih filter → memilih order → menetapkan status dan data pengiriman → Server Action memvalidasi role/input/state → service menyimpan order dan history dalam transaction → UI refresh.

Expiry path: Owner menekan expire overdue orders → service mengambil order jatuh tempo per batch → setiap order di-expire atomik bersama payment, inventory release, dan history → batch diulang sampai habis → UI menampilkan jumlah order yang diproses.

Recovery path: input invalid, state ilegal, order tidak ditemukan, atau kegagalan database menghasilkan `ActionResult` aman tanpa perubahan parsial.

## 5. Desain Teknis

### 5.1 Pemetaan Frontend MVVM

| Lapisan            | File/Modul                                                                      | Tanggung jawab                                                |
| ------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Model/DTO          | `src/models/types/admin.ts`                                                     | DTO admin order dan status                                    |
| ViewModel          | `src/hooks/useAdminViewModel.ts`                                                | Filter, pagination, mutation state, dan feedback              |
| View               | `src/components/organisms/Admin/AdminOrdersTable.tsx`, `OrderDispatchPanel.tsx` | Render list, filter, status, courier, tracking, expiry action |
| Server composition | `src/app/(owner)/admin/page.tsx`                                                | Initial DTO dan composition admin dashboard                   |

Filter URL/form state dibedakan dari server data. Pagination dan filter dikirim ke Server Action agar daftar tidak hanya memfilter 50 record yang sudah diambil.

### 5.2 Komposisi Komponen

- Atomic level: organism existing `AdminOrdersTable` dan molecule/panel existing `OrderDispatchPanel`.
- Compound Components: tidak diperlukan; struktur existing cukup dengan props dan ViewModel.
- Tidak ada redesign visual.

### 5.3 Alur Backend

```text
Server Action → validator → Owner Order Service → Order Repository → Prisma → PostgreSQL
                                          └────→ orderLifecycleService untuk expiry
```

- Boundary dan validator: `src/actions/admin-order.actions.ts`, `src/validators/admin-order.schema.ts`.
- Service: `src/server/services/admin-order.service.ts`.
- Repository: `src/server/repositories/admin-order.repository.ts`.
- Authorization: `requireRole(Role.OWNER)` di service.
- Transaction: update order + status history; expiry memakai transaction existing per order.
- Idempotency/concurrency: conditional status update; expiry memakai conditional `PENDING_PAYMENT` + `expiresAt` update.
- Domain event: `OrderStatusHistory`; audit event terpisah di luar scope.

### 5.4 Data dan Migration

- Tidak ada perubahan schema, constraint, index, atau migration.
- Query memanfaatkan index existing `[status, createdAt]` dan `[expiresAt, status]`.
- Data runtime hanya PostgreSQL melalui Prisma.
- Rollback: revert code; tidak ada migration.

### 5.5 Kontrak API/Action

| Kontrak                        | Input                                        | Output sukses       | Error yang diharapkan                                                    |
| ------------------------------ | -------------------------------------------- | ------------------- | ------------------------------------------------------------------------ |
| `adminListOrdersAction`        | filter status/date/query/page/limit          | paginated order DTO | `VALIDATION_ERROR`, `FORBIDDEN`                                          |
| `adminUpdateOrderStatusAction` | orderId, toStatus, reason, courier, tracking | order DTO           | `VALIDATION_ERROR`, `NOT_FOUND`, `INVALID_STATE_TRANSITION`, `FORBIDDEN` |
| `adminExpireOrdersNowAction`   | none                                         | `{ expiredCount }`  | `FORBIDDEN`, `INTERNAL_ERROR`                                            |

## 6. Security dan Privacy

- Hanya `OWNER` dapat membaca daftar dan memutasi order.
- Input memakai Zod strict; limit dan page dibatasi.
- Pesan client tidak membocorkan SQL, stack trace, atau data sensitif.
- Customer email hanya dikirim ke Owner melalui DTO admin.
- Race status dan expiry dilindungi conditional update dalam transaction.

## 7. Performance, Cache, dan Reliability

- Daftar memakai pagination, limit maksimum, sorting deterministik, dan select eksplisit.
- Expiry diproses per batch agar transaction tidak terlalu besar, lalu berulang sampai tidak ada overdue order.
- Mutasi merevalidasi `/admin`, account order, dan detail order terkait.
- Tidak ada retry eksternal.

## 8. Error dan Edge Cases

- Filter invalid atau limit di luar batas.
- User tidak login atau bukan Owner.
- Order tidak ditemukan.
- Transisi status ilegal atau mencoba menandai `PAID` manual.
- `SHIPPED` tanpa courier/tracking.
- Expiry dipanggil dua kali.
- Kegagalan inventory/payment saat expiry harus rollback per order.

## 9. Test Plan

### Unit

- [x] Validator filter dan update status.
- [x] State transition dan syarat shipping.
- [x] Action error mapping.

### Integration

- [x] Filter status/date/query/pagination dengan PostgreSQL.
- [x] Update status valid dan status history Owner.
- [x] Transisi ilegal, `PAID` manual, non-Owner.
- [x] Courier/tracking wajib saat `SHIPPED`.
- [x] Expire semua overdue order, release stok, idempotency.

### E2E dan UI

- [x] Owner memfilter, memproses, mengisi resi, dan expire order melalui `/admin`.
- [x] Error, empty, loading, keyboard, responsive, dan accessibility scan.

## 10. File Terdampak

- `src/validators/admin-order.schema.ts` — input filter dan mutation.
- `src/server/repositories/admin-order.repository.ts` — query list dan mutation.
- `src/server/services/admin-order.service.ts` — authorization dan business rule.
- `src/actions/admin-order.actions.ts` — Server Action boundary.
- `src/models/types/admin.ts` — DTO paginated order.
- `src/hooks/useAdminViewModel.ts` — state/filter/mutation wiring.
- `src/components/organisms/Admin/AdminOrdersTable.tsx` — filter, pagination, expiry control.
- `src/components/organisms/Admin/OrderDispatchPanel.tsx` — status transition and shipping fields.
- `tests/unit/validators/admin-order.schema.test.ts` — validator regression.
- `tests/integration/admin-order.service.test.ts` — PostgreSQL service coverage.

## 11. Hasil Validasi

| Pemeriksaan         | Hasil  | Catatan                   |
| ------------------- | ------ | ------------------------- |
| `pnpm lint`         | `PASS` | `pnpm check`              |
| `pnpm format:check` | `PASS` | `pnpm check`              |
| `pnpm typecheck`    | `PASS` | `pnpm check`              |
| Test relevan        | `PASS` | 16 files, 78 tests passed |
| `pnpm build`        | `PASS` | Production build passed   |

## 12. Keputusan dan Risiko Tersisa

- Tidak menambah migration karena model Order, status history, courier, tracking, dan expiry sudah tersedia.
- Expiry memproses batch berulang sampai habis, tetapi setiap order tetap memiliki transaction terpisah untuk membatasi rollback.
- Manual smoke test `/admin` telah dilakukan untuk login Owner, filter, pagination, transisi status, courier/resi, expiry, dan akses role.
- Risiko tersisa: registry `owner-orders` masih mencantumkan FR-025 refund manual sebagai kebutuhan terpisah di luar Task 9. Status feature ini DONE untuk scope Task 9/FR-024.
