# Manajemen Produk Owner

| Metadata         | Nilai                                                    |
| ---------------- | -------------------------------------------------------- |
| Slug             | `owner-catalog-inventory`                                |
| Status           | `DONE`                                                   |
| Lane             | Lane B                                                   |
| Owner            | DINO                                                     |
| Reviewer         | Kaneka                                                   |
| Branch / PR      | `feat/admin-product-management / TBD`                    |
| Referensi PRD/FR | [`prd/04-fr-owner.md`](../../prd/04-fr-owner.md), FR-021 |
| Dibuat           | 2026-12-15                                               |
| Diperbarui       | 2026-12-15                                               |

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

### Out of Scope

- UI form admin dan React Hook Form.
- Upload file atau storage cloud R1.
- CRUD kategori dan koleksi.
- Penyesuaian stok lanjutan dan riwayat `InventoryMovement`.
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

- [x] Given Owner mengirim payload create yang valid, when action dijalankan, then produk beserta child aggregate tersimpan atomik di PostgreSQL.
- [x] Given Owner mengirim payload update, when action dijalankan, then field produk dan child aggregate disinkronkan tanpa menghapus varian yang masih direferensikan.
- [x] Given produk memiliki order historis, when Owner mengarsipkannya, then status menjadi `ARCHIVED` dan data order lama tetap utuh.
- [x] Given input invalid, SKU duplikat, atau path gambar yang tidak terdaftar, when validasi dijalankan, then action mengembalikan error terstruktur tanpa perubahan parsial.
- [x] Given produk berstatus `ACTIVE`, when payload tidak memiliki gambar yang valid, then produk ditolak.
- [x] Error validasi dan konflik dikembalikan melalui kontrak `ActionResult`; UI admin berada di luar scope dokumen ini.

Integration test PostgreSQL untuk create, update, archive, conflict, taxonomy, authorization, dan retention varian dengan inventory history telah lulus dengan database test pada port 5433.

## 4. Alur Pengguna

Happy path: Owner mengirim payload aggregate → Server Action memvalidasi input dan role → service memvalidasi aturan bisnis → repository menjalankan transaction → cache storefront direvalidasi.

Recovery path: jika validasi, konflik, resource tidak ditemukan, atau database gagal, transaction dibatalkan dan action mengembalikan error aman tanpa fallback mock atau perubahan parsial.

## 5. Desain Teknis

### 5.1 Pemetaan Frontend MVVM

| Lapisan            | File/Modul                                     | Tanggung jawab                                        |
| ------------------ | ---------------------------------------------- | ----------------------------------------------------- |
| Model/DTO          | `src/models/types/product.ts`, validator admin | Tipe domain dan bentuk input/output yang serializable |
| ViewModel          | N/A untuk task backend                         | UI admin belum termasuk scope                         |
| View               | N/A untuk task backend                         | UI admin belum termasuk scope                         |
| Server composition | `src/actions/admin-product.actions.ts`         | Boundary Server Action dan invalidasi cache           |

### 5.2 Komposisi Komponen

- Atomic level: N/A; task ini tidak mengubah UI.
- Compound Components: tidak diperlukan karena tidak ada komponen UI yang dibuat.

### 5.3 Alur Backend

```text
Server Action → Zod validator → Admin Product Service → Admin Product Repository → Prisma → PostgreSQL
```

- Boundary dan validator: `src/actions/admin-product.actions.ts`, `src/validators/admin-product.schema.ts`.
- Service/use case: `src/server/services/admin-product.service.ts` untuk authorization resource, aturan status, slug, asset, SKU, dan sinkronisasi aggregate.
- Authorization: `requireRole(Role.OWNER)` di boundary dan service menjaga use case tidak dapat dipanggil tanpa konteks Owner.
- Transaction boundary: service membungkus perubahan Product, ProductColor, ProductImage, dan ProductVariant dalam satu transaction.
- Idempotency/concurrency: duplicate slug/SKU dilindungi validasi dan unique constraint; konflik database dipetakan sebagai conflict. Update memakai identitas aggregate dan menolak penghapusan varian yang masih direferensikan.
- Domain/audit event: audit log tidak termasuk scope dan akan diintegrasikan melalui Audit Log Service terpisah.

### 5.4 Data dan Migration

- Model, field, constraint, dan index yang diperlukan sudah tersedia pada schema Prisma.
- Migration/backfill: tidak ada migration baru atau backfill yang direncanakan.
- Kompatibilitas data lama: update harga hanya mengubah Product; snapshot `OrderItem` lama tidak diubah. Archive memakai soft delete melalui status.
- Rollback atau forward-fix: perubahan kode dapat di-revert; perubahan schema tidak dilakukan pada task ini.
- Sumber data runtime: PostgreSQL melalui Prisma; tidak ada mock, seed, atau fallback in-memory.

### 5.5 Kontrak API/Action

| Kontrak                     | Input                                 | Output sukses                               | Error yang diharapkan                                                 |
| --------------------------- | ------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------- |
| `adminCreateProductAction`  | Payload product aggregate tanpa `id`  | `ActionResult` dengan DTO produk tersimpan  | validation, unauthenticated, forbidden, conflict, internal            |
| `adminUpdateProductAction`  | Payload product aggregate dengan `id` | `ActionResult` dengan DTO produk diperbarui | validation, unauthenticated, forbidden, not found, conflict, internal |
| `adminArchiveProductAction` | `{ id: string }`                      | `ActionResult` produk berstatus `ARCHIVED`  | unauthenticated, forbidden, not found, conflict, internal             |

## 6. Security dan Privacy

- Authentication dan authorization: seluruh mutation hanya untuk `Role.OWNER`; identitas tidak dipercaya dari payload.
- Validasi/sanitasi input: Zod strict schema, normalisasi string, validasi enum, batas panjang/nilai, SKU unik, dan allowlist asset path.
- Data sensitif dan redaction log: action tidak mengembalikan credential atau data sensitif; error internal tidak dibocorkan.
- Rate limit/abuse prevention: mengikuti boundary dan kontrol aplikasi yang sudah tersedia; tidak menambah endpoint publik baru.
- Threat/negative case utama: akses customer/visitor, path traversal atau URL eksternal, duplicate SKU/slug, ID child lintas produk, dan partial write.

## 7. Performance, Cache, dan Reliability

- Query dan index yang relevan: repository memakai query eksplisit dan constraint/index produk yang sudah ada; tidak ada query katalog dari Client Component.
- Strategi cache serta invalidasi: mutation merevalidasi path/tag storefront yang relevan setelah transaction berhasil.
- Batas payload/pagination: payload aggregate memiliki batas jumlah child melalui schema; pagination tidak relevan untuk mutation.
- Timeout/retry/deduplication: operasi database mengikuti konfigurasi Prisma; tidak ada retry mutation yang berisiko menggandakan data.
- Risiko race condition dan mitigasi: unique constraint menangani konflik SKU/slug; transaction menjaga konsistensi aggregate dan referential integrity.

## 8. Error dan Edge Cases

- Input tidak valid, status/fit/warna/ukuran tidak dikenal, harga atau stok negatif.
- Belum login atau role bukan Owner.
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

### E2E dan UI

- [ ] Tidak termasuk task backend ini; akan ditambahkan saat UI admin dibuat.
- [ ] Accessibility dan responsive UI mengikuti feature doc UI admin mendatang.

## 10. File Terdampak

- `docs/features/owner-catalog-inventory.md` — dokumentasi desain dan bukti implementasi.
- `docs/features/README.md` — status registry fitur.
- `src/validators/admin-product.schema.ts` — kontrak input admin.
- `src/models/data/productAssets.ts` — allowlist aset lokal R0 (sebelumnya `src/server/lib/product-assets.ts`).
- `src/server/repositories/admin-product.repository.ts` — query Prisma use case admin.
- `src/server/services/admin-product.service.ts` — aturan bisnis dan transaction.
- `src/actions/admin-product.actions.ts` — Server Actions Owner.
- Test terkait admin product — regression dan integration coverage.

## 11. Hasil Validasi

| Pemeriksaan         | Hasil  | Catatan                                                                                 |
| ------------------- | ------ | --------------------------------------------------------------------------------------- |
| `pnpm lint`         | `PASS` | File Task 8 yang disentuh lulus ESLint.                                                 |
| `pnpm format:check` | `PASS` | File Task 8 yang disentuh lulus Prettier.                                               |
| `pnpm typecheck`    | `PASS` | Lulus melalui `pnpm check`; Prisma Client berhasil digenerate.                          |
| Test relevan        | `PASS` | `pnpm test`: 16 file dan 82 test lulus, termasuk integration PostgreSQL pada port 5433. |
| `pnpm build`        | `PASS` | Next.js production build berhasil, termasuk compile dan static page generation.         |

## 12. Keputusan dan Risiko Tersisa

- Payload create/update menggunakan satu aggregate agar perubahan produk, warna, gambar, dan varian dapat divalidasi serta ditransaksikan bersama.
- Update child memakai sinkronisasi aman, bukan delete-recreate buta, karena varian dapat direferensikan CartItem, OrderItem, atau InventoryMovement.
- Produk tidak di-hard-delete; archive mempertahankan referensi historis.
- Asset upload cloud dan audit event ditunda ke scope masing-masing.
- Risiko tersisa: UI admin, upload cloud, dan audit event memang berada di luar scope Task 8 dan ditangani oleh task terpisah. Referential safety untuk varian yang memiliki inventory history telah diuji pada integration test; CartItem dan OrderItem tetap dilindungi oleh constraint serta guard repository.
