# Catalog Browse — Homepage, Dynamic Collections & Shop Catalog

| Metadata         | Nilai                                                            |
| ---------------- | ---------------------------------------------------------------- |
| Slug             | `catalog-browse`                                                 |
| Status           | `IN_PROGRESS`                                                    |
| Lane             | `Lane A`                                                         |
| Owner            | `SIDQI / Lane A`                                                 |
| Reviewer         | `DINO / KANEKA`                                                  |
| Branch / PR      | `feat/product-catalog-actions`                                   |
| Referensi PRD/FR | `prd/03-fr-customer.md` (`FR-001`, `FR-002`, `FR-003`, `FR-005`) |
| Dibuat           | `2026-11-24`                                                     |
| Diperbarui       | `2026-12-03`                                                     |

## 1. Masalah dan Outcome

1. **Homepage (`FR-001`):** Membutuhkan Server Component komposisi bersih (≤ 250 baris sesuai `NFR-06`), copy brand ZCorté, pilar Brand Story & Local Craft EKRAF (`FR-036`), dan integrasi Pinned Cinematic Story.
2. **Katalog Produk Responsif (`FR-003`):** Pengunjung membutuhkan halaman katalog `/shop` yang responsif dengan filter sidebar (kategori produk, ukuran, warna, rentang harga), sort selector (`featured`, `price-asc`, `price-desc`, `name-asc`), load more pagination (12 produk/halaman), sinkronisasi state via URL query params, status bar aksesibel (`aria-live="polite"`), serta empty state.
3. **Migrasi Runtime ke PostgreSQL (Subtask 3 — Current):** Seluruh query produk storefront (`/`, `/shop`, `/shop/[slug]`, `/collections/[slug]`, `sitemap.ts`) harus membaca PostgreSQL melalui Prisma via layer `validators → actions → services → repositories → db` tanpa fallback runtime ke `mockProducts`.

## 2. Scope

### In Scope (Subtask 1 & 2 — Merged)

- Modularisasi `src/app/(storefront)/page.tsx` dan migrasi copy `APEX` → `ZCorté`.
- Domain rules murni `filterAndSortProducts` dan `PRICE_RANGE_PRESETS` di `src/models/domain/productRules.ts`.
- UI katalog `/shop` (`ShopBrowser.tsx`, `ShopFilterSidebar.tsx`, `useShopViewModel.ts`) berbasis URL search params.

### In Scope (Subtask 3 — Product Catalog API & PostgreSQL Wiring — Current)

- Tipe domain katalog (`ProductCatalogResult`, `CatalogFilterOptions`, `ProductSortOption`, generalisasi `ProductColorId`, serta `variantIdBySize`/`variantIdOneSize` pada `ProductColorVariant` untuk integrasi Cart berikutnya) di `src/models/types/product.ts`.
- Mapper murni `mapDbProductToDomain` di `src/models/mappers/product.mapper.ts` (tanpa import `@prisma/client`), termasuk `isConcept = false` dan `specifications.materials` dari `Product.material` (fallback aman JSON `specifications`).
- Validator Zod `.strict()` di `src/validators/product.schema.ts` untuk query katalog (`minPrice <= maxPrice`, `q` 2–60, `sort`, `page >= 1`, `pageSize` 1–48) dan slug produk.
- `product.repository.ts`, `product.service.ts`, dan `queryProductsAction` (`ActionResult<ProductCatalogResult>`) di `src/actions/product.actions.ts` menggunakan `AppError` dan `toActionResult` yang sudah ada.
- Filter warna case-insensitive terhadap `ProductColor.name` dan filter ukuran hanya mencocokkan produk yang memiliki varian dengan `size` tersebut dan `stock > 0`.
- Penghapusan badge `"CONCEPT"` di `ProductCard.tsx` (`FR-005` AC(d)), penyesuaian `shop/[slug]/page.tsx` agar `pnpm build` tidak butuh koneksi DB, dan pengalihan sumber produk di storefront ke `product.service.ts`.

### Out of Scope

- Migrasi data koleksi & story (`collections.mock.ts`, `stories.mock.ts`, `storyService.ts`, `httpClient.ts`, `CinemaStoryPinned.tsx`) — tetap pada kondisi saat ini dan dikerjakan pada task terpisah. Status terkini: `stories.mock.ts`, `storyService.ts`, dan `httpClient.ts` sudah dihapus dan story dibaca dari PostgreSQL pada [store-settings-and-story.md](./store-settings-and-story.md); `collections.mock.ts` masih dipakai untuk metadata koleksi.
- Modifikasi `CartProvider.tsx` atau logika cart.
- Perubahan `next.config.ts` (`cacheComponents`) atau `admin-product.actions.ts` (`revalidatePath` tetap di lane lain; halaman katalog bersifat dinamis tanpa cache tag terlebih dahulu).
- Modifikasi kontrak bersama (`src/lib/action-result.ts`, `src/server/lib/errors.ts`, `rate-limit.ts`, `src/server/auth/*`, `prisma/schema.prisma`).

### 2.3 Kontrak Bersama yang Disentuh

- [x] Tidak ada kontrak bersama yang berubah (`src/models/types/product.ts` diperluas secara backward-compatible)
- [ ] `prisma/schema.prisma` (membutuhkan migration — lihat `docs/guides/03-database-workflow.md`)
- [ ] `ErrorCode` / `ActionResult` (`src/server/lib/errors.ts`, `src/lib/action-result.ts`)
- [ ] `AuthContext` / guard peran (`src/server/auth/*`)
- [ ] Environment variables (`src/config/env.ts`, `.env.example`)
- [ ] Design tokens (`src/app/globals.css`)

## 3. User Story dan Acceptance Criteria

**User story:** Sebagai pengunjung (Visitor/Customer), saya ingin menelusuri, memfilter, mengurutkan, dan memaginasi katalog produk ZCorté langsung dari database secara cepat dan akurat, sehingga harga, varian, dan ketersediaan stok selalu mutakhir.

- [ ] Given `/shop` dibuka dengan URL query params (mis. `?collection=tactix&category=outerwear&size=M&color=graphite&minPrice=500000&maxPrice=1500000&sort=price-asc&page=1`), when Server Component me-render halaman, then hanya produk `ACTIVE` dari koleksi `isActive` yang cocok dari PostgreSQL ditampilkan (maks 12 per halaman).
- [ ] Given URL query param tidak valid di `/shop`, when halaman di-render, then parameter tidak valid diabaikan dan fallback ke default tanpa error halaman.
- [ ] Given `queryProductsAction` dipanggil dengan input tidak valid atau properti tak dikenal, when divalidasi Zod `.strict()`, then mengembalikan `{ ok: false, code: "VALIDATION_ERROR", fieldErrors }`.
- [ ] Given filter ukuran `size=XL` aktif, when query dijalankan, then hanya produk yang memiliki `ProductVariant` dengan `size = "XL"` dan `stock > 0` yang dikembalikan.
- [ ] Given filter warna `color` aktif, when query dijalankan, then pencocokan dilakukan case-insensitive terhadap `ProductColor.name`.
- [ ] Given produk ditampilkan di `ProductCard` dan PDP, when di-render, then tidak ada badge `"CONCEPT"`, `isConcept` bernilai `false`, dan setiap warna membawa `variantIdBySize` / `variantIdOneSize` serta stok aktual DB.
- [ ] Given `pnpm build` dijalankan tanpa database aktif, when route `/shop/[slug]` dibuild, then build tetap hijau (tanpa `generateStaticParams` yang mewajibkan koneksi DB saat build).

## 4. Alur Pengguna

1. **URL-Driven SSR (`/shop`):** Pengunjung memilih filter/sort/halaman → URL diperbarui via `router.replace(..., { scroll: false })` → `/shop/page.tsx` mem-parse `searchParams` aman (fallback ke default jika invalid) → memanggil `product.service.ts` → `ShopBrowser` menampilkan hasil + `SHOWING n OF m PRODUCTS` + tombol `LOAD MORE`.
2. **Client Action (`queryProductsAction`):** Interaksi klien/load more memanggil `queryProductsAction(input)` → Zod `.strict()` validasi → `product.service.ts` → `ActionResult<ProductCatalogResult>`.

## 5. Desain Teknis

### 5.1 Pemetaan Frontend MVVM

| Lapisan            | File/Modul                                                                           | Tanggung jawab                                                                            |
| ------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Model/DTO          | `src/models/types/product.ts`, `productRules.ts`, `mappers/product.mapper.ts`        | Kontrak `Product`, `ProductCatalogResult`, `CatalogFilterOptions`, `mapDbProductToDomain` |
| Validator          | `src/validators/product.schema.ts`                                                   | Skema Zod `.strict()` query katalog, URL fallback parser, dan slug produk                 |
| ViewModel          | `src/hooks/useShopViewModel.ts`                                                      | Sinkronisasi URL search params, state loading/error load-more, dan state drawer mobile    |
| View (Organisms)   | `ShopFilterSidebar.tsx`, `ShopBrowser.tsx`, `ProductCard.tsx`                        | UI filter, grid, pagination, empty state, dan penghapusan badge `CONCEPT`                 |
| Server composition | `src/app/(storefront)/{page,shop/page,shop/[slug]/page,collections/[slug]/page}.tsx` | Memanggil `product.service.ts` di server dan meneruskan DTO serializable                  |

### 5.2 Komposisi Komponen

- Atomic level: atoms (`Price`, `Icon`), molecules (`ColorSelector`, `SizeSelector`), organisms (`ShopBrowser`, `ShopFilterSidebar`, `ProductGridClient`, `ProductDetailView`).
- Compound Components: `ProductCard` (`Root`, `Visual`, `Image`, `QuickAdd`, `Body`, `TitleRow`, `ColorSelector`).

### 5.3 Alur Backend

```text
/shop (Server Component) ──┐
queryProductsAction ───────┴─► product.service.ts ─► product.repository.ts ─► Prisma ─► PostgreSQL
```

- Boundary & validator: `src/validators/product.schema.ts` + `src/actions/product.actions.ts`.
- Service/use case: `queryCatalogProducts`, `getFeaturedProducts`, `getProductBySlug`, `getRelatedProducts`, `getActiveProductSlugs`, `getCatalogFilterOptions`.
- Authorization: Publik (hanya mengembalikan produk `ACTIVE` pada koleksi `isActive`).
- Transaction boundary: Read-only; konsistensi pagination (`items` + `totalCount`) dijaga dalam satu use case.

### 5.4 Data dan Migration

- Model/field/constraint/index yang berubah: Tidak ada (memanfaatkan `Product`, `Collection`, `Category`, `ProductColor`, `ProductImage`, `ProductVariant`, `ProductRelation` yang sudah ada).
- Migration/backfill: Tidak ada.
- Sumber data runtime: PostgreSQL melalui Prisma; tidak ada mock/seed fallback.

### 5.5 Kontrak API/Action

| Kontrak               | Input                      | Output sukses                        | Error yang diharapkan                |
| --------------------- | -------------------------- | ------------------------------------ | ------------------------------------ |
| `queryProductsAction` | `ProductCatalogQueryInput` | `ActionResult<ProductCatalogResult>` | `VALIDATION_ERROR`, `INTERNAL_ERROR` |

## 6. Security dan Privacy

- Validasi Zod `.strict()` menolak properti tak dikenal pada action (`SEC-03`).
- Tidak menerima filter `status` dari client; query katalog publik selalu memaksa `status = ACTIVE` dan `collection.isActive = true`.
- Error internal DB dipetakan via `toActionResult` tanpa membocorkan stack trace atau detail SQL.

## 7. Performance, Cache, dan Reliability

- Query Prisma memakai `select` eksplisit (tanpa over-fetching relasi order/audit) dan batas `pageSize` maksimum 48 (default 12).
- Sorting deterministik dengan tie-breaker `id` (`featured`, `price-asc`, `price-desc`, `name-asc`).
- Halaman katalog bersifat dinamis (tanpa cache tag terlebih dahulu sampai strategi `cacheComponents` disepakati tim).

## 8. Error dan Edge Cases

- URL query param korup/di luar rentang di `/shop`: diabaikan/fallback ke default (`FR-003` A2).
- `minPrice > maxPrice` di action: ditolak `VALIDATION_ERROR` dengan `fieldErrors.minPrice`.
- Slug produk tidak ditemukan atau berstatus non-`ACTIVE`: `notFound()` (404).
- Hasil kosong: tampilkan empty state + tombol `CLEAR FILTERS`.

## 9. Test Plan

### Unit

- [x] `tests/unit/models/product.mapper.test.ts` — mapping `mapDbProductToDomain` (ukuran, one-size, warna/swatch, `variantId`, `unavailableSizes`, `contextImages`, `specifications.materials`, `relatedProductSlugs` hanya `ACTIVE`, `isConcept=false`).
- [x] `tests/unit/validators/product.schema.test.ts` — validasi `productCatalogQuerySchema`, `productSlugSchema`, `parseCatalogUrlParams` (strict mode, `minPrice <= maxPrice`, fallback URL).

### Integration

- [ ] `product.repository` & `product.service` terhadap `db-test` PostgreSQL.

### E2E dan UI

- [ ] Filter kategori/ukuran/warna/harga, sort, pagination, PDP, dan axe accessibility check.

## 10. File Terdampak

- `docs/features/catalog-browse.md` — pembaruan desain & kontrak Subtask 3.
- `src/models/types/product.ts` — tipe `ProductCatalogResult`, `CatalogFilterOptions`, `ProductSortOption`, `ProductColorId` (`string`), dan `variantIdBySize`/`variantIdOneSize`.
- `src/models/domain/productRules.ts` — re-export `ProductSortOption` dari `@/models/types/product`.
- `src/models/mappers/product.mapper.ts` & `src/models/mappers/dbProduct.mapper.ts` — tambah `mapDbProductToDomain` dan helper murni terkait (tanpa import `@prisma/client`).
- `src/validators/product.schema.ts` — skema Zod `.strict()` katalog & slug serta parser fallback URL.
- `tests/unit/models/product.mapper.test.ts` & `tests/unit/validators/product.schema.test.ts` — unit test mapper dan validator.
- _(Tahap berikutnya)_ `src/server/repositories/product.repository.ts`, `src/server/services/product.service.ts`, `src/actions/product.actions.ts`, wiring storefront pages, `useShopViewModel.ts`, `ShopBrowser.tsx`, `ProductCard.tsx`, `sitemap.ts`.

## 11. Hasil Validasi

| Pemeriksaan         | Hasil     | Catatan                                                                                             |
| ------------------- | --------- | --------------------------------------------------------------------------------------------------- |
| `pnpm lint`         | `PASS`    | 0 error, 0 warning                                                                                  |
| `pnpm format:check` | `PARTIAL` | File tersentuh lolos `prettier --check --end-of-line auto`; `format:check` global gagal karena CRLF |
| `pnpm typecheck`    | `PASS`    | `prisma generate && tsc --noEmit` lulus                                                             |
| Test relevan        | `PASS`    | `vitest run`: 3 file (10 test) lulus termasuk mapper & validator                                    |
| `pnpm build`        | `NOT RUN` | Menunggu tahap wiring repository/service/UI                                                         |

## 12. Keputusan dan Risiko Tersisa

- Keputusan: halaman dinamis tanpa `cacheComponents` menunggu keputusan tim untuk strategi cache Next.js 16; `generateStaticParams` di `/shop/[slug]` dihapus/diubah menjadi dinamis agar `pnpm build` tidak butuh koneksi DB.
- Risiko: `admin-product.actions.ts` masih memakai `revalidatePath` hingga diselaraskan lane terkait.
