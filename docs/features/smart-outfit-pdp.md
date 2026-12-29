# Smart Outfit Recommendation — "Complete the Look" di PDP (`FR-033`)

| Metadata         | Nilai                                         |
| ---------------- | --------------------------------------------- |
| Slug             | `smart-outfit-pdp`                            |
| Status           | `IN_PROGRESS`                                 |
| Lane             | `Lane C / Frontend`                           |
| Owner            | `SIDQI (Frontend Lead)`                       |
| Reviewer         | `DINO / KANEKA`                               |
| Branch / PR      | `feat/smart-outfit-pdp`                       |
| Referensi PRD/FR | `prd/05-fr-innovation-telegram.md` (`FR-033`) |
| Dibuat           | `2026-12-06`                                  |
| Diperbarui       | `2026-12-06`                                  |

## 1. Masalah dan Outcome

Halaman detail produk (`/shop/[slug]`) sebelumnya hanya menampilkan grid `relatedProducts` biasa tanpa rekomendasi pelengkap lintas kategori (slot), tanpa teks alasan kecocokan, dan tanpa tombol tambah paket sekaligus (_Add All to Bag_).

Outcome yang dicapai:

1. Modul domain murni `outfitRules.ts` untuk memilih slot pelengkap yang hilang (`tops`, `bottoms`, `outerwear`, `accessories`) secara deterministik dengan skor berbasis kesamaan koleksi, warna senada, dan status unggulan.
2. Hanya merekomendasikan produk `ACTIVE` yang memiliki stok varian `> 0`.
3. Setiap kartu rekomendasi menampilkan badge slot, alasan teks (_"Same expression · TACTIX"_, _"Matching tone · Graphite"_), pemilih warna & ukuran instan, dan tombol tambah cepat **`+ ADD TO BAG`**.
4. Tersedia ringkasan harga kombinasi dan tombol **`ADD ALL TO BAG`** yang langsung menambahkan seluruh item rekomendasi ke `CartDrawer`.
5. Aturan skor diuji dengan Vitest (`tests/unit/models/outfitRules.test.ts`).

## 2. Acceptance Criteria

- [x] Hasil deterministik untuk input yang sama (termasuk saat urutan katalog berbeda).
- [x] Produk tanpa stok tersedia (`stock <= 0`) tidak pernah direkomendasikan.
- [x] Setiap saran menampilkan alasan teks yang jelas.
- [x] Jika tidak ada kandidat tersedia, section disembunyikan otomatis.
- [x] Unit test aturan skor lolos (`vitest run`) dan semua berkas $\le 250$ baris (`NFR-06`).
