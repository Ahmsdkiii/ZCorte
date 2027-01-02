# Smart Size Backend

| Metadata         | Nilai                                      |
| ---------------- | ------------------------------------------ |
| Slug             | `smart-size`                               |
| Status           | `IN_PROGRESS`                              |
| Lane             | Lane C                                     |
| Owner            | ZeroCode                                   |
| Reviewer         | Lane A / Lane B                            |
| Branch / PR      | `feat/wishlist-smart-size-backend`         |
| Referensi PRD/FR | `prd/05-fr-innovation-telegram.md`, FR-034 |
| Dibuat           | 2026-12-30                                 |
| Diperbarui       | 2026-12-30                                 |

## 1. Masalah dan Outcome

Customer membutuhkan estimasi ukuran yang memakai ukuran produk nyata. Outcome: rekomendasi memakai `SizeChart` dan stok colorway dari PostgreSQL, tidak memakai chart global sebagai fallback runtime, serta tidak menyimpan pengukuran customer.

## 2. Scope

### In Scope

- Repository untuk membaca active product, size chart, rows, color, dan stock variant.
- `SizeService.recommend` sebagai use case server.
- Server Action `recommendSizeAction` dengan validasi Zod.
- PDP Smart Size Modal memanggil Server Action saat customer meminta rekomendasi.
- Penanganan one-size, out-of-range, unavailable chart, dan stok alternatif.
- Regression test domain/service.

### Out of Scope

- Penyimpanan tinggi/berat.
- Chart editor Owner.
- AI/provider eksternal.
- Personalisasi ukuran lintas produk.

## 3. Acceptance Criteria

- [x] Tinggi dan berat divalidasi oleh rule 130–220 cm dan 30–200 kg.
- [x] Fit preference hanya `slim`, `regular`, atau `relaxed`.
- [x] Size chart dibaca dari `SizeChartRow` produk aktif.
- [x] Stok rekomendasi dan alternatif dibaca dari variant color yang dipilih.
- [x] Produk tanpa chart tidak memakai `DEFAULT_SIZE_CHART`; status `unavailable` dikembalikan.
- [x] One-size menghasilkan respons one-size dengan status stok nyata.
- [x] Pengukuran hanya berada di state form/request dan tidak disimpan.

## 4. Alur Backend

```text
SmartSizeModal → recommendSizeAction → SizeService → SizeRepository → Prisma → PostgreSQL
                                           └→ pure recommendSize rule
```

Action tidak membutuhkan login karena Smart Size tersedia pada PDP untuk Visitor dan Customer. Product status tetap diverifikasi server-side. Input tidak dipercaya untuk stok atau size chart.

## 5. Data dan Migration

Tidak ada perubahan schema atau migration. Model `SizeChart`, `SizeChartRow`, `ProductColor`, dan `ProductVariant` existing menjadi sumber data runtime.

## 6. Security dan Privacy

- Product ID, color, angka, dan fit preference divalidasi di action.
- Produk harus `ACTIVE`.
- Tinggi/berat tidak ditulis ke database, log, cookie, atau localStorage.
- Error client tidak membocorkan query atau detail database.

## 7. Test Plan

- [x] Chart produk digunakan untuk rekomendasi.
- [x] Chart kosong menghasilkan `unavailable`.
- [x] One-size memakai stock aktual.
- [x] Wishlist service regression tetap lulus.
- [ ] Manual PDP test pada active product dengan chart dan tanpa chart.
- [x] Integration PostgreSQL dengan `SizeChart` dan variants.

## 8. File Terdampak

- `src/actions/size.actions.ts`
- `src/validators/size.schema.ts`
- `src/server/repositories/size.repository.ts`
- `src/server/services/size.service.ts`
- `src/models/domain/sizeRules.ts`
- `src/components/organisms/ProductDetailView/SmartSizeModal.tsx`
- `src/components/organisms/ProductDetailView/SmartSizeResultPanel.tsx`
- `tests/unit/services/size.service.test.ts`
- `tests/integration/wishlist-size.service.test.ts`

## 9. Validasi

- `pnpm check`: PASS
- `pnpm test`: PASS — 38 test files, 173 tests
- `pnpm build`: PASS
- Manual PDP test: belum dijalankan.
