# Product Search — Header Autocomplete & Catalog Query

| Metadata         | Nilai                                                            |
| ---------------- | ---------------------------------------------------------------- |
| Slug             | `product-search`                                                 |
| Status           | `IN_PROGRESS`                                                    |
| Lane             | `Lane A`                                                         |
| Owner            | `SIDQI / Lane A`                                                 |
| Reviewer         | `DINO / KANEKA`                                                  |
| Branch / PR      | `feat/product-catalog-actions`                                   |
| Referensi PRD/FR | `prd/03-fr-customer.md` (`FR-004`), `SEC-03`, `SEC-10`, `SEC-12` |
| Dibuat           | `2026-12-03`                                                     |
| Diperbarui       | `2026-12-03`                                                     |

## 1. Masalah dan Outcome

Header storefront membutuhkan pencarian cepat (autocomplete) dan redirect ke `/shop?q=...` yang membaca PostgreSQL melalui layer service–repository yang bersih, tervalidasi Zod, dilindungi rate limit per-IP (`30 req/menit/IP`), memprioritaskan kecocokan nama produk, serta tidak membocorkan detail error internal.

## 2. Scope

### In Scope

- Skema Zod `.strict()` `productSearchQuerySchema` (`q` trim, 2–60 karakter) di `src/validators/product.schema.ts`.
- Pencarian pada `Product.name`, `Product.description`, `Category.name`, `Collection.name`, dan `ProductColor.name` (hanya produk `ACTIVE` dan koleksi `isActive`).
- Prioritas urutan hasil: kecocokan pada `name` ditempatkan lebih tinggi di `product.service.ts` atas kandidat hasil query repository (tanpa `$queryRaw`).
- Pembaruan `src/app/api/products/search/route.ts` untuk memanggil `product.service.ts`, validasi Zod, rate limit `30 req/menit/IP` via `RateLimitBucket`, dan mempertahankan format respons `{ results: ProductSearchResultDTO[] }` agar `HeaderSearch.tsx` tetap kompatibel.

### Out of Scope

- Pencatatan `ProductEvent(SEARCH)` untuk personalisasi opt-in (`FR-035` — Lane C).
- Layanan search eksternal (cukup PostgreSQL `ILIKE` + indeks GIN `pg_trgm` `products_name_trgm_idx` yang sudah ada).
- Mengubah kontrak atau file milik task lain (`src/server/lib/errors.ts`, `src/server/lib/rate-limit.ts`).

### 2.3 Kontrak Bersama yang Disentuh

- [x] Tidak ada kontrak bersama yang berubah
- [ ] `prisma/schema.prisma` (membutuhkan migration — lihat `docs/guides/03-database-workflow.md`)
- [ ] `ErrorCode` / `ActionResult` (`src/server/lib/errors.ts`, `src/lib/action-result.ts`)
- [ ] `AuthContext` / guard peran (`src/server/auth/*`)
- [ ] Environment variables (`src/config/env.ts`, `.env.example`)
- [ ] Design tokens (`src/app/globals.css`)

## 3. User Story dan Acceptance Criteria

**User story:** Sebagai pengunjung (Visitor/Customer), saya ingin mengetik kata kunci produk di kolom pencarian header dan melihat saran produk yang relevan secara cepat, sehingga saya dapat langsung membuka PDP atau halaman `/shop?q=...`.

- [ ] Given input `q` sepanjang 2–60 karakter, when `GET /api/products/search?q=...` dipanggil, then mengembalikan status `200` dan `{ results }` berisi maks 6 produk `ACTIVE` yang cocok di `name`, `description`, `category.name`, `collection.name`, atau `colors.name`, dengan kecocokan `name` di urutan atas.
- [ ] Given `q` tidak valid (< 2 karakter atau > 60 karakter setelah trim), when endpoint dipanggil, then mengembalikan HTTP `400` dengan `code: "VALIDATION_ERROR"` dan `fieldErrors`.
- [ ] Given satu IP melebihi 30 request per menit, when `GET /api/products/search` dipanggil lagi, then mengembalikan HTTP `429` dengan `code: "RATE_LIMITED"`.
- [ ] Given error database internal terjadi, when endpoint gagal, then mengembalikan HTTP `500` dengan pesan generik tanpa membocorkan `err.message`.

## 4. Alur Pengguna

1. Pengguna mengetik di `HeaderSearch` (debounce 300 ms, minimal 2 karakter) → `GET /api/products/search?q=...` → tampil daftar saran → klik item menuju `/shop/[slug]` atau tekan `Enter` menuju `/shop?q=...`.
2. Jika tanpa hasil, `HeaderSearch` menampilkan empty state dengan tautan ke `/shop`.

## 5. Desain Teknis

### 5.1 Pemetaan Frontend MVVM

| Lapisan   | File/Modul                                  | Tanggung jawab                                          |
| --------- | ------------------------------------------- | ------------------------------------------------------- |
| Model/DTO | `src/models/types/search.ts`                | `ProductSearchResultDTO`                                |
| Validator | `src/validators/product.schema.ts`          | `productSearchQuerySchema` (`q` trim 2–60, `.strict()`) |
| View      | `src/components/organisms/HeaderSearch.tsx` | Debounce input, dropdown hasil, navigasi `/shop?q=`     |

### 5.2 Komposisi Komponen

- Organism tunggal `HeaderSearch.tsx` dengan state lokal input/dropdown; Compound Components tidak dibutuhkan.

### 5.3 Alur Backend

```text
GET /api/products/search ─► Rate Limit (30/min/IP) ─► Zod productSearchQuerySchema ─► product.service.searchProducts ─► product.repository ─► PostgreSQL
```

- Boundary & validator: `src/app/api/products/search/route.ts` + `productSearchQuerySchema`.
- Service/use case: `productService.searchProducts(query)` memprioritaskan hasil dengan kecocokan `name` terlebih dahulu sebelum `category`/`collection`/`color`/`description`.
- Authorization: Publik (`ACTIVE` products only).
- Transaction / Idempotency: Read-only; rate limit bucket di-update atomik per IP.

### 5.4 Data dan Migration

- Model/field/constraint/index yang berubah: Tidak ada. Memanfaatkan indeks `products_name_trgm_idx` (`pg_trgm`) yang sudah ada di migration foundation.
- Sumber data runtime: PostgreSQL melalui Prisma; tidak ada mock/seed fallback.

### 5.5 Kontrak API/Action

| Kontrak                    | Input        | Output sukses                               | Error yang diharapkan                                            |
| -------------------------- | ------------ | ------------------------------------------- | ---------------------------------------------------------------- |
| `GET /api/products/search` | `?q=` (2–60) | `200 { results: ProductSearchResultDTO[] }` | `400 VALIDATION_ERROR`, `429 RATE_LIMITED`, `500 INTERNAL_ERROR` |

## 6. Security dan Privacy

- Input `q` di-trim, dibatasi 2–60 karakter via Zod `.strict()`, dan seluruh query Prisma bersifat parameterized (`SEC-03`, `SEC-10`).
- Rate limit `30 req/menit/IP` disimpan di tabel PostgreSQL `RateLimitBucket` (`SEC-12`, `NFR-07`) dengan key IP ter-hash agar tidak menyimpan IP mentah sebagai key polos.
- Pesan error internal tidak dikirim ke response JSON.

## 7. Performance, Cache, dan Reliability

- Mengambil kandidat terbatas di repository dengan `select` minimal (`id`, `slug`, `name`, `price`, `collection.name`, `category.name`, `colors[0].images[0].url`).
- Header respons menyertakan `Cache-Control` publik singkat untuk query valid yang sukses.

## 8. Error dan Edge Cases

- `q` kosong / 1 karakter: di client tidak melakukan fetch; di server mengembalikan `400 VALIDATION_ERROR`.
- Karakter spesial wildcard (`%`, `_`): ditangani aman oleh Prisma parameterized `contains` / insensitive matching.
- Rate limit terlampaui: HTTP `429` dengan pesan aman.

## 9. Test Plan

### Unit

- [x] `tests/unit/validators/product.schema.test.ts` — validasi `productSearchQuerySchema` (trim, batas 2–60, properti asing ditolak).

### Integration

- [ ] `productService.searchProducts` & `GET /api/products/search` terhadap `db-test` (prioritas `name`, rate limit 429).

### E2E dan UI

- [ ] Pencarian dari `HeaderSearch` menuju PDP dan `/shop?q=...`.

## 10. File Terdampak

- `docs/features/product-search.md` — dokumentasi fitur search produk.
- `src/validators/product.schema.ts` — skema `productSearchQuerySchema`.
- `tests/unit/validators/product.schema.test.ts` — unit test validator `productSearchQuerySchema`.
- _(Tahap berikutnya)_ `src/server/lib/public-rate-limit.ts`, `src/server/repositories/product.repository.ts`, `src/server/services/product.service.ts`, `src/app/api/products/search/route.ts`.

## 11. Hasil Validasi

| Pemeriksaan         | Hasil     | Catatan                                                                                             |
| ------------------- | --------- | --------------------------------------------------------------------------------------------------- |
| `pnpm lint`         | `PASS`    | 0 error, 0 warning                                                                                  |
| `pnpm format:check` | `PARTIAL` | File tersentuh lolos `prettier --check --end-of-line auto`; `format:check` global gagal karena CRLF |
| `pnpm typecheck`    | `PASS`    | `prisma generate && tsc --noEmit` lulus                                                             |
| Test relevan        | `PASS`    | `vitest run`: 3 file (10 test) lulus termasuk validator search                                      |
| `pnpm build`        | `NOT RUN` | Menunggu tahap wiring route & service                                                               |

## 12. Keputusan dan Risiko Tersisa

- Keputusan: mempertahankan bentuk respons `{ results: [...] }` pada `GET /api/products/search` sesuai keputusan tim agar `HeaderSearch.tsx` tetap kompatibel (berbeda dari contoh array datar di `prd/11-api-spec.md` §Q.2).
- Risiko: prioritas `name` dilakukan di service atas kandidat query repository tanpa `$queryRaw`; memadai untuk skala R0.
