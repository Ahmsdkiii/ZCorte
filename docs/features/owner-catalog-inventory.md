# Manajemen Produk Owner

| Metadata         | Nilai                                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Slug             | `owner-catalog-inventory`                                                                                              |
| Status           | `DONE`                                                                                                                 |
| Lane             | Lane B                                                                                                                 |
| Owner            | DINO                                                                                                                   |
| Reviewer         | Kaneka                                                                                                                 |
| Branch / PR      | `feat/admin-product-management / TBD`                                                                                  |
| Referensi PRD/FR | [`prd/04-fr-owner.md`](../../prd/04-fr-owner.md), FR-021, FR-023; [`prd/10-database.md`](../../prd/10-database.md) M.6 |
| Dibuat           | 2026-12-15                                                                                                             |
| Diperbarui       | 2026-12-27                                                                                                             |

## 1. Masalah dan Outcome

Owner perlu mengelola katalog tanpa mengubah kode atau melakukan deploy. Fitur ini menyediakan backend mutation yang tervalidasi untuk membuat, memperbarui, dan mengarsipkan produk beserta warna, ukuran, SKU, stok awal, dan referensi gambar lokal R0.

Outcome yang diharapkan adalah katalog yang dapat dikelola secara aman oleh Owner, konsisten di PostgreSQL, dan tidak merusak data historis pesanan ketika harga atau detail produk berubah.

## 2. Scope

### In Scope

- Server Actions untuk membuat, memperbarui, dan mengarsipkan produk.
- Payload aggregate tunggal untuk data produk, warna, gambar, dan varian.
- Validasi Zod untuk field produk, warna, gambar, ukuran, SKU, stok, dan status.
- Otorisasi Owner dan pemetaan error ke `ActionResult`.
- Sinkronisasi child aggregate dalam transaction tanpa menghapus varian yang masih direferensikan.
- Pemilihan gambar dari allowlist aset repository R0 (`/images/products/*` dan `/images/apex/*`).
- Validasi produk `ACTIVE` memiliki data katalog minimum, termasuk gambar.
- Pengujian authorization, validasi, duplicate SKU, asset path, archive, dan konsistensi transaction.
- Daftar stok seluruh varian dan stok rendah berdasarkan `lowStockThreshold` per varian.
- Penyesuaian stok menggunakan `expectedStock` dan menulis stok, `InventoryMovement`, serta `AuditLog` atomik.
- Pemakaian daftar low-stock bersama pada halaman inventory, Telegram `/low_stock`, dan sinkronisasi alert.

### Out of Scope

- Form CRUD katalog menggunakan React Hook Form; UI inventory yang sudah ada hanya diperluas untuk adjustment dan filter.
- Upload file atau storage cloud R1.
- CRUD kategori dan koleksi.
- Perubahan reserve/release untuk siklus order; tetap ditangani `InventoryService` yang sudah ada tanpa perubahan perilaku.
- Audit Log Service.
- Hard delete produk.

### 2.3 Kontrak Bersama yang Disentuh

- [x] Tidak ada kontrak bersama yang berubah
- [ ] `prisma/schema.prisma` (membutuhkan migration — lihat `docs/guides/03-database-workflow.md`)
- [ ] `ErrorCode` / `ActionResult` (`src/server/lib/errors.ts`, `src/lib/action-result.ts`)
- [ ] `AuthContext` / guard peran (`src/server/auth/*`)
- [ ] Environment variables (`src/config/env.ts`, `.env.example`)
- [ ] Design tokens (`src/app/globals.css`) atau komponen lintas lane (`ProductCard`, `DataTable`, dll.)

Schema yang sudah tersedia digunakan tanpa migration baru. Kontrak `ActionResult` dan guard yang sudah ada digunakan apa adanya.

## 3. User Story dan Acceptance Criteria

**User story:** Sebagai Owner, saya ingin mengelola produk beserta warna, ukuran, varian, dan gambar yang terdaftar, sehingga katalog dapat diperbarui tanpa deploy dan tetap aman terhadap data invalid.

**User story FR-023:** Sebagai Owner, saya ingin menyesuaikan stok berdasarkan angka yang saya lihat dan memeriksa varian low-stock, sehingga perubahan stok tidak menimpa perubahan terbaru dan ledger tetap konsisten.

- [x] Given Owner mengirim payload create yang valid, when action dijalankan, then produk beserta child aggregate tersimpan atomik di PostgreSQL.
- [x] Given Owner mengirim payload update, when action dijalankan, then field produk dan child aggregate disinkronkan tanpa menghapus varian yang masih direferensikan.
- [x] Given produk memiliki order historis, when Owner mengarsipkannya, then status menjadi `ARCHIVED` dan data order lama tetap utuh.
- [x] Given input invalid, SKU duplikat, atau path gambar yang tidak terdaftar, when validasi dijalankan, then action mengembalikan error terstruktur tanpa perubahan parsial.
- [x] Given produk berstatus `ACTIVE`, when payload tidak memiliki gambar yang valid, then produk ditolak.
- [x] Error validasi dan konflik dikembalikan melalui kontrak `ActionResult`.
- [x] Adjust stok menolak `expectedStock` usang dengan `CONFLICT` tanpa mengubah stok, threshold, movement, atau audit.
- [x] Penyesuaian valid, termasuk delta nol, menjaga konsistensi stok/ledger dan audit di satu transaction.
- [x] `listLow` membandingkan stok ke threshold per varian di database dan hanya menampilkan produk ACTIVE pada Telegram.

Integration test PostgreSQL untuk create, update, archive, conflict, taxonomy, authorization, dan retention varian dengan inventory history telah lulus dengan database test pada port 5433.

## 4. Alur Pengguna

Happy path: Owner mengirim payload aggregate → Server Action memvalidasi input dan role → service memvalidasi aturan bisnis → repository menjalankan transaction → cache storefront direvalidasi.

Alur inventory: Owner membuka inventory → action meminta DTO daftar varian, low-stock, dan movement kepada service → Owner mengirim adjustment dengan stok yang sedang terlihat sebagai `expectedStock` → service menjalankan compare-and-set, movement, dan audit dalam transaction → action merevalidasi halaman.

Recovery path: jika validasi, konflik, resource tidak ditemukan, atau database gagal, transaction dibatalkan dan action mengembalikan error aman tanpa fallback mock atau perubahan parsial. Konflik stok meminta Owner memuat ulang daftar.

## 5. Desain Teknis

### 5.1 Pemetaan Frontend MVVM

| Lapisan            | File/Modul                                                                      | Tanggung jawab                                                         |
| ------------------ | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Model/DTO          | `src/models/types/product.ts`, `src/models/types/admin-ops.ts`, validator admin | Tipe domain dan input/output serializable                              |
| ViewModel          | State lokal pada `AdminInventoryView`                                           | Search/filter/form state; tidak ada query atau aturan otorisasi client |
| View               | `AdminInventoryView`, `InventoryAdjustPanel`, `InventoryVariantRow`             | Render tabel, filter, feedback, dan adjustment                         |
| Server composition | Product & inventory admin actions/pages                                         | Initial DTO, boundary Server Action, dan invalidasi cache              |

### 5.2 Komposisi Komponen

- Atomic level: organism admin dan komponen Ops yang sudah ada; tidak ada redesign.
- Compound Components: tidak diperlukan; props dan state komponen existing cukup.

### 5.3 Alur Backend

```text
Server Action → Zod validator → Admin Product Service → Admin Product Repository → Prisma → PostgreSQL
Server Action → inventoryService → inventoryRepository → Prisma → PostgreSQL
```

- Boundary dan validator: `src/actions/admin-product.actions.ts`, `src/validators/admin-product.schema.ts`.
- Service/use case: `src/server/services/admin-product.service.ts` untuk authorization resource, aturan status, slug, asset, SKU, dan sinkronisasi aggregate.
- Authorization: `requireRole(Role.OWNER)` di boundary dan service menjaga use case tidak dapat dipanggil tanpa konteks Owner.
- Transaction boundary: service membungkus perubahan Product, ProductColor, ProductImage, dan ProductVariant dalam satu transaction.
- Idempotency/concurrency: duplicate slug/SKU dilindungi validasi dan unique constraint; konflik database dipetakan sebagai conflict. Update memakai identitas aggregate dan menolak penghapusan varian yang masih direferensikan.
- Domain/audit event: audit log tidak termasuk scope dan akan diintegrasikan melalui Audit Log Service terpisah.
- Inventory boundary: `src/actions/admin-inventory.actions.ts` memvalidasi payload dengan `src/validators/admin-inventory.schema.ts` dan memakai `ActionResult`/`toActionResult`.
- Inventory service mewajibkan `requireRole(Role.OWNER)` untuk baca/adjust admin; reserve/release order tetap menerima `TransactionClient` dari service order tanpa perubahan guard maupun urutan mutasinya.
- Inventory adjustment membandingkan stok aktual melalui conditional `updateMany` dengan `expectedStock` dalam transaction; konflik berhenti sebelum ledger/audit ditulis.
- Stok, `InventoryMovement(ADJUSTMENT)`, threshold, dan `AuditLog` dimutasi di satu transaction; delta nol tidak menambah movement.
- `inventoryService.listLow` menjadi query bersama untuk owner inventory, Telegram `/low_stock`, dan `syncLiveAlerts`; database memfilter `stock <= lowStockThreshold`, dengan filter produk ACTIVE untuk Telegram.
- Semua method inventory admin dan `listLow` memeriksa `requireRole(Role.OWNER)`; reserve/release order tetap menerima transaction caller dan tidak memperoleh guard baru.

### 5.4 Data dan Migration

- Model, field, constraint, dan index yang diperlukan sudah tersedia pada schema Prisma.
- Migration/backfill: tidak ada migration baru atau backfill; schema yang ada menyimpan stok, threshold, movement ledger, dan audit.
- Kompatibilitas data lama: update harga hanya mengubah Product; snapshot `OrderItem` lama tidak diubah. Archive memakai soft delete melalui status.
- Rollback atau forward-fix: perubahan kode dapat di-revert; perubahan schema tidak dilakukan pada task ini.
- Sumber data runtime: PostgreSQL melalui Prisma; tidak ada mock, seed, atau fallback in-memory.

### 5.5 Kontrak API/Action

| Kontrak                       | Input                                                               | Output sukses                                                                                          | Error yang diharapkan                                                 |
| ----------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `adminCreateProductAction`    | Payload product aggregate tanpa `id`                                | `ActionResult` dengan DTO produk tersimpan                                                             | validation, unauthenticated, forbidden, conflict, internal            |
| `adminUpdateProductAction`    | Payload product aggregate dengan `id`                               | `ActionResult` dengan DTO produk diperbarui                                                            | validation, unauthenticated, forbidden, not found, conflict, internal |
| `adminArchiveProductAction`   | `{ id: string }`                                                    | `ActionResult` produk berstatus `ARCHIVED`                                                             | unauthenticated, forbidden, not found, conflict, internal             |
| `getAdminInventoryDataAction` | —                                                                   | `ActionResult<AdminInventoryDataDTO>` dengan semua varian, low-stock variants, dan 30 movement terbaru | unauthenticated, forbidden, internal                                  |
| `adjustVariantStockAction`    | `{ variantId, expectedStock, newStock, lowStockThreshold, reason }` | `ActionResult` sukses                                                                                  | validation, unauthenticated, forbidden, not found, conflict, internal |

## 6. Security dan Privacy

- Authentication dan authorization: seluruh mutation hanya untuk `Role.OWNER`; identitas tidak dipercaya dari payload.
- Validasi/sanitasi input: Zod strict schema, normalisasi string, validasi enum, batas panjang/nilai, SKU unik, dan allowlist asset path.
- Data sensitif dan redaction log: action tidak mengembalikan credential atau data sensitif; error internal tidak dibocorkan.
- Rate limit/abuse prevention: mengikuti boundary dan kontrol aplikasi yang sudah tersedia; tidak menambah endpoint publik baru.
- Threat/negative case utama: akses customer/visitor, path traversal atau URL eksternal, duplicate SKU/slug, ID child lintas produk, stale stock, dan partial write.

## 7. Performance, Cache, dan Reliability

- Query dan index yang relevan: repository memakai select eksplisit; SQL low-stock membandingkan kedua kolom di database. Tidak menambah index/schema pada scope ini.
- Strategi cache serta invalidasi: mutation merevalidasi path/tag storefront yang relevan setelah transaction berhasil.
- Batas payload/pagination: payload aggregate memiliki batas jumlah child melalui schema; pagination tidak relevan untuk mutation.
- Timeout/retry/deduplication: operasi database mengikuti konfigurasi Prisma; tidak ada retry mutation yang berisiko menggandakan data.
- Risiko race condition dan mitigasi: unique constraint menangani konflik SKU/slug; transaction menjaga konsistensi aggregate dan referential integrity. Adjustment inventory memakai compare-and-set berdasarkan `expectedStock`.

## 8. Error dan Edge Cases

- Input tidak valid, status/fit/warna/ukuran tidak dikenal, harga atau stok negatif.
- Belum login atau role bukan Owner; service inventory memeriksa `Role.OWNER`.
- Stok berubah setelah Owner membuka form; adjustment stale menghasilkan `CONFLICT` dan meminta reload.
- Stok sama dengan threshold atau threshold berbeda pada varian lain; filter low-stock mengikuti nilai DB per varian.
- Produk/warna/varian tidak ditemukan atau child ID bukan milik produk.
- SKU atau slug bentrok.
- Produk `ACTIVE` tanpa gambar atau data varian minimum.
- Varian yang sudah direferensikan tidak boleh dihapus.
- Database gagal; seluruh mutation harus rollback dan tidak memakai fallback mock.

## 9. Test Plan

### Unit

- [ ] Schema aggregate menerima payload valid dan menolak input invalid.
- [ ] Asset registry hanya menerima path lokal terdaftar.
- [ ] Aturan status `ACTIVE`, ukuran, SKU, dan stok.

### Integration

- [ ] Repository/service create, update, dan archive terhadap PostgreSQL.
- [ ] Authorization Owner, customer, visitor, dan resource ownership child.
- [ ] Duplicate SKU/slug, rollback transaction, dan varian terreferensi.
- [x] `tests/integration/inventory.service.test.ts`: adjustment naik/turun, ledger+audit, delta nol, stale-stock conflict tanpa perubahan, stok negatif, non-OWNER, serta `listLow` per threshold di PostgreSQL tanpa mock Prisma.

### E2E dan UI

- [x] Pemeriksaan manual UI inventory di browser; filter dan alur adjustment aman.
- [ ] Axe accessibility scan; belum dijalankan.

## 10. File Terdampak

- `docs/features/owner-catalog-inventory.md` — dokumentasi desain dan bukti implementasi.
- `docs/features/README.md` — status registry fitur.
- `src/validators/admin-product.schema.ts` — kontrak input admin.
- `src/models/data/productAssets.ts` — allowlist aset lokal R0 (sebelumnya `src/server/lib/product-assets.ts`).
- `src/server/repositories/admin-product.repository.ts` — query Prisma use case admin.
- `src/server/services/admin-product.service.ts` — aturan bisnis dan transaction.
- `src/actions/admin-product.actions.ts` — Server Actions Owner.
- Test terkait admin product — regression dan integration coverage.
- `src/validators/admin-inventory.schema.ts`, inventory action/service/repository, admin inventory page/components, dan Telegram services — boundary aman, optimistic concurrency, dan query stok rendah bersama.
- `tests/integration/inventory.service.test.ts`, `tests/integration/helpers/inventory-test-data.ts` — konsistensi stok, ledger, audit, authorization, dan query threshold.

## 11. Hasil Validasi

| Pemeriksaan                     | Hasil     | Catatan                                                       |
| ------------------------------- | --------- | ------------------------------------------------------------- |
| `pnpm lint`                     | `PASS`    | Lulus setelah proses `pnpm dev` dihentikan.                   |
| `pnpm typecheck`                | `PASS`    | Lulus setelah proses `pnpm dev` dihentikan.                   |
| `pnpm build`                    | `PASS`    | Lulus setelah proses `pnpm dev` dihentikan.                   |
| `pnpm test`                     | `PASS`    | 121 test lulus setelah proses `pnpm dev` dihentikan.          |
| Test integrasi inventory        | `PASS`    | 1 file, 6 test; PostgreSQL test DB, tanpa mock Prisma.        |
| Pemeriksaan manual UI inventory | `PASS`    | Pemeriksaan browser dikonfirmasi; filter dan adjustment aman. |
| Axe accessibility scan          | `NOT RUN` | Belum dijalankan.                                             |

## 12. Keputusan dan Risiko Tersisa

- Payload create/update menggunakan satu aggregate agar perubahan produk, warna, gambar, dan varian dapat divalidasi serta ditransaksikan bersama.
- Update child memakai sinkronisasi aman, bukan delete-recreate buta, karena varian dapat direferensikan CartItem, OrderItem, atau InventoryMovement.
- Produk tidak di-hard-delete; archive mempertahankan referensi historis.
- Asset upload cloud dan audit event ditunda ke scope masing-masing.
- Risiko tersisa: axe accessibility scan belum dijalankan. Upload cloud dan perubahan fitur katalog tetap di luar scope.
- FR-023 mengubah action/UI inventory yang sudah ada tanpa mengubah schema atau logika reserve/release order.
- Semua acceptance criteria dan quality gate yang relevan telah terpenuhi; status fitur `DONE`.
