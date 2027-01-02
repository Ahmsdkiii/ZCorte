# Smart Outfit Recommendation — "Complete the Look" di PDP (`FR-033`)

| Metadata         | Nilai                                         |
| ---------------- | --------------------------------------------- |
| Slug             | `smart-outfit-pdp`                            |
| Status           | `IN_PROGRESS`                                 |
| Lane             | `Lane C / Inovasi & QA`                       |
| Owner            | `SIDQI (Frontend Lead)`                       |
| Reviewer         | `DINO / KANEKA`                               |
| Branch / PR      | `feat/smart-outfit-backend`                   |
| Referensi PRD/FR | `prd/05-fr-innovation-telegram.md` (`FR-033`) |
| Dibuat           | `2026-12-06`                                  |
| Diperbarui       | `2026-12-30`                                  |

## 1. Masalah dan Outcome

PDP perlu menyarankan produk pelengkap yang benar-benar dapat dibeli, dengan varian default yang stoknya tersedia dan alasan kecocokan yang dapat dipahami. Rekomendasi bersifat deterministik dan tidak menggunakan AI generatif.

## 2. Scope

### In Scope

- Memilih paling banyak satu kandidat untuk setiap slot pelengkap yang tersedia.
- Mengambil kandidat langsung dari repository tanpa batas katalog 48 item.
- Memastikan kandidat aktif, koleksinya aktif, memiliki stok varian positif, dan bukan produk dasar.
- Menghitung skor berbasis koleksi, warna, keluarga warna, `styleTags`, dan status unggulan.
- Menjaga alasan dalam bahasa Inggris dengan prioritas koleksi, warna, keluarga warna, gaya, lalu fallback slot.

### Out of Scope

- Perubahan UI, schema Prisma, migration, kontrak API, atau alur tambah ke bag.
- Rekomendasi AI generatif.

## 3. Acceptance Criteria

- [x] Hasil deterministik untuk input sama dan produk tanpa varian berstok tidak disarankan.
- [x] Varian default kandidat memiliki stok positif; ukuran pertama yang stoknya nol dilewati.
- [x] Warna default mengutamakan nama yang sama, kemudian keluarga warna yang sama, lalu warna stok-tersedia pertama.
- [x] Skor: dasar 10; koleksi sama +40; nama warna sama +30 atau keluarga warna sama +15; setiap `styleTag` sama +10 maksimal +20; unggulan +10.
- [x] Kecocokan warna hanya dihitung dari warna yang memiliki varian berstok positif pada produk dasar dan kandidat.
- [x] Alasan berbahasa Inggris mengikuti prioritas yang ditetapkan; kandidat tanpa alasan kecocokan memakai label slot.
- [x] Repository hanya mengembalikan kandidat ACTIVE dari koleksi aktif yang memiliki stok positif dan bukan produk dasar.

## 4. Desain Teknis

### Model dan Server Composition

- `src/models/types/product.ts`: `styleTags` dan keluarga warna merupakan field opsional agar record/fixture lama tetap kompatibel.
- `src/models/mappers/dbProduct.mapper.ts`: hanya mengambil elemen string dari `styleTags` JSON dan memetakan `ProductColor.family`.
- `src/models/domain/outfitRules.ts`: aturan stok, pemilihan warna, skor, alasan, slot, dan sorting deterministik; tidak bergantung pada framework atau database.
- Server Component PDP memanggil `outfitService.suggestForProduct(product)`; signature layanan tetap sama. Tidak ada perubahan View, ViewModel, atau komposisi komponen.
- Compound Components tidak diperlukan karena tidak ada perubahan komponen.

### Alur Backend dan Data

```text
PDP Server Component → outfitService → outfitRepository → Prisma → PostgreSQL
```

- `outfitRepository.findCandidates(baseProductId)` mengecualikan produk dasar, membatasi status/keaktifan koleksi/stok di query, dan tidak menerapkan `take`.
- Repository menggunakan ulang `PRODUCT_DETAIL_SELECT` yang diekspor dari `product.repository.ts`; selector memuat `styleTags` dan `color.family`.
- `wishlist.repository.ts` juga memilih field tersebut agar pemetaan `DbProductRecord` tetap lengkap.
- Tidak ada mutasi, autentikasi pengguna, transaksi, idempotency, audit event, perubahan schema, migration, atau backfill.
- Tidak ada kontrak API/Action baru. Kegagalan database diteruskan; tidak ada fallback mock/seed.

## 5. Risiko dan Edge Cases

- Stok dapat berubah sesudah rekomendasi dimuat; alur tambah ke bag tetap harus memvalidasi stok saat mutasi.
- Ukuran yang tidak tersedia menurut `getAvailableSizes` atau memiliki stok nol tidak menjadi varian default. Perilaku `getAvailableSizes` tidak diubah.
- `styleTags` bukan array atau berisi nilai non-string diabaikan dengan aman.
- Warna tanpa stok tidak memengaruhi skor atau alasan warna/keluarga warna.

## 6. Test Plan

- Unit: stok semua ukuran nol, ukuran pertama nol, pemilihan warna tersedia, prioritas nama/keluarga warna, batas skor gaya, alasan, dan determinisme.
- Mapper: field keluarga warna serta penyaringan `styleTags` JSON.
- Integration PostgreSQL melalui `DATABASE_URL_TEST`: kandidat fixture DRAFT, stok nol, produk dasar, koleksi tidak aktif, dan produk ACTIVE berstok.
- Tidak ada perubahan UI; validasi visual/accessibility UI tidak termasuk scope.

## 7. File Terdampak

- Model, mapper, outfit rules, dan service/repository outfit untuk aturan dan pengambilan kandidat.
- Wishlist repository untuk konsistensi seleksi `DbProductRecord`.
- Unit dan integration test untuk regresi domain, mapping, serta filter database.
- Dokumen fitur dan registry untuk sinkronisasi desain/implementasi FR-033.

## 8. Hasil Validasi

| Pemeriksaan      | Hasil  | Catatan                                                                    |
| ---------------- | ------ | -------------------------------------------------------------------------- |
| `pnpm.cmd test`  | `PASS` | 31 file, 153 test; termasuk integration test dengan `DATABASE_URL_TEST`.   |
| `pnpm.cmd check` | `PASS` | Lint, format, dan typecheck lulus.                                         |
| `pnpm.cmd build` | `PASS` | Build Next.js lulus; Prisma menampilkan peringatan konfigurasi deprecated. |

## 9. Keputusan dan Risiko Tersisa

- Data runtime tetap dibaca dari PostgreSQL melalui Prisma; field domain baru opsional dan tidak mengubah schema.
- Repository mengambil semua kandidat yang memenuhi syarat; jumlah data dapat bertambah, tetapi domain hanya mengembalikan maksimum tiga slot.
- Status tetap `IN_PROGRESS` karena perubahan ini menyelesaikan backend; verifikasi UI end-to-end di luar scope.
