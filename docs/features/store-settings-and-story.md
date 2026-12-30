# Store Settings & Story DB (`FR-027a`, `FR-036`)

| Metadata         | Nilai                                                                           |
| ---------------- | ------------------------------------------------------------------------------- |
| Slug             | `store-settings-and-story`                                                      |
| Status           | `DONE`                                                                          |
| Lane             | `Lane B` (backend) + `Lane C` (storefront Brand Story)                          |
| Owner            | `DINO`                                                                          |
| Reviewer         | `SIDQI / KANEKA`                                                                |
| Branch / PR      | `feat/store-settings-and-story / TBD`                                           |
| Referensi PRD/FR | `prd/04-fr-owner.md` (`FR-027a`), `prd/05-fr-innovation-telegram.md` (`FR-036`) |
| Dibuat           | 2026-12-28                                                                      |
| Diperbarui       | 2026-12-28                                                                      |

## 1. Masalah dan Outcome

Sebelumnya tarif ongkir, ambang stok menipis, dan narasi Brand Story EKRAF tidak dapat diubah Owner tanpa mengubah kode: `SHIPPING_COSTS`/`SHIPPING_METHODS` di-hardcode di `src/models/domain/`, `stories.mock.ts` menjadi sumber cerita runtime, dan `queryLowStock` memakai ambang `5` literal. Akibatnya `FR-027a` belum terpenuhi dan `FR-036` belum benar-benar membaca `StoreSetting`/`StoryStep`.

Outcome yang diharapkan:

1. Owner mengubah tarif kirim + ETA dan ambang stok default dari `/admin/settings`, dan perubahan langsung dipakai checkout berikutnya.
2. Owner mengubah narasi Brand Story dan urutan story step per scope; perubahan langsung tampil di `/`, `/about`, dan `/collections/<slug>` setelah invalidasi tag cache.
3. Tidak ada fallback hardcode runtime untuk konten yang tersimpan; seluruh pembacaan melewati Service → Repository → Prisma.

## 2. Scope

### In Scope

- `storeSettingsService`: baca/tulis `shipping_rates` (`standard`, `standardEta`, `express`, `expressEta`), `default_low_stock_threshold`, plus `getShippingSettings(db?)` yang transaction-aware.
- `brandStoryService`: baca/tulis `brand_story`, replace `StoryStep` per scope (`home`, `tactix`, `apextive`, `outdoor`), dan query storefront.
- Server Action `admin-settings.actions.ts` + `brand-story.actions.ts` dengan `ActionResult<T>`, `updateTag("store-settings")`, `updateTag("brand-story")`, dan `revalidatePath`.
- Validator Zod strict untuk input operasional (dua bentuk: canonical `standard/express` dan legacy `standardRate/expressRate`), brand story, dan story steps.
- Checkout membaca tarif + ETA dari DB: `/checkout` page memakai `buildShippingMethods`, `orderService.placeOrder` memakai `shippingCostFor` di dalam transaksi.
- Home, `/about`, dan `/collections/[slug]` membaca Brand Story/story steps dari DB melalui `brandStoryService`.
- Ambang stok default dipakai `telegram-simulator.service.ts` (`queryLowStock`) dan `telegram-notification.service.ts` (`syncLiveAlerts`).
- UI admin: `OperationalSettingsForm` (rate + ETA + threshold) dan `StoryStepEditor` (editor step per scope) di dalam `AdminSettingsView`.
- Seed `shipping_rates` diselaraskan (`15000`/`45000` + ETA) dan `story_steps` tetap di-seed.

### Out of Scope

- `FR-027b` (profil toko tambahan) dan `FR-026` (promosi).
- Perubahan schema/migration (`StoreSetting` dan `StoryStep` sudah tersedia).
- `cacheComponents`/`"use cache"` — halaman terkait masih `force-dynamic`, invalidasi tag disiapkan untuk migrasi cache berikutnya.
- Ambang stok default pada kartu dashboard admin (`useAdminViewModel`, `AdminOverviewPanel`, `AdminProductsTable`) yang masih memakai `totalStock <= 5`.

### 2.3 Kontrak Bersama yang Disentuh

- [x] Tidak ada kontrak bersama yang berubah
- [ ] `prisma/schema.prisma`
- [ ] `ErrorCode` / `ActionResult`
- [ ] `AuthContext` / guard peran
- [ ] Environment variables
- [ ] Design tokens

## 3. User Story dan Acceptance Criteria

**User story:** Sebagai Owner, saya ingin mengatur tarif kirim, ambang stok, dan narasi Brand Story dari `/admin/settings`, sehingga storefront dan checkout memakai konfigurasi terbaru tanpa deploy.

- [x] Given Owner menyimpan tarif `standard = 15000`, `standardEta = "3–5 business days"`, `express = 45000`, `expressEta = "1–2 business days"`, when checkout dijalankan, then `shippingCostFor` memakai tarif DB dan halaman `/checkout` menampilkan rate + ETA dari DB.
- [x] Given nilai tarif/ETA/threshold tidak valid, when action dipanggil, then `VALIDATION_ERROR` dengan `fieldErrors` dan tidak ada baris `StoreSetting`/`AuditLog` tertulis.
- [x] Given pengguna bukan `OWNER`, when membaca atau menulis settings, then `FORBIDDEN`.
- [x] Given Owner menyimpan Brand Story lengkap, when `/` dan `/about` dirender, then narasi berasal dari `store_settings.brand_story`.
- [x] Given konten Brand Story dikosongkan seluruhnya, when storefront dirender, then section Home disembunyikan (`hasContent = false`) dan `/about` memakai versi singkat bawaan.
- [x] Given Brand Story hanya terisi sebagian, when disimpan, then `VALIDATION_ERROR` ("Complete all brand story sections or clear them.").
- [x] Given Owner menyimpan story steps untuk scope `home`/`tactix`/`apextive`/`outdoor`, when storefront dirender, then urutan mengikuti `step` dan scope koleksi tampil di `/collections/<slug>`.
- [x] Given step memiliki indeks duplikat atau gambar di luar allowlist aset, when disimpan, then `VALIDATION_ERROR`.
- [x] Setiap mutasi settings menulis `AuditLog` (`WEB`) dalam transaksi yang sama dengan upsert.
- [x] Seluruh berkas terdampak ≤ 250 baris (`NFR-06`), tanpa explicit `any` dan non-null assertion.

## 4. Alur Pengguna

1. Owner membuka `/admin/settings`; page memanggil `getAdminSettingsDataAction` (Server Action → service) dan mengirim `AdminSettingsDataDTO` ke `AdminSettingsView`.
2. Owner mengubah tarif/ETA/threshold → `updateOperationalSettingsAction` → `storeSettingsService.updateOperationalSettings` → transaksi upsert + audit → `updateTag("store-settings")` + `revalidatePath("/admin/settings", "/checkout", "/admin")`.
3. Owner mengubah narasi → `updateBrandStoryAction`; Owner menyimpan story steps per scope → `saveStoryStepsAction` → replace steps pada scope → `updateTag("brand-story")` + revalidate `/`, `/about`, dan koleksi terkait.
4. Customer membuka `/checkout`; server membaca `shipping_rates` dan membentuk opsi pengiriman; saat submit, `placeOrder` membaca ulang tarif di dalam transaksi sehingga nominal otoritatif tetap server-side.
5. Visitor/Customer membuka `/`, `/about`, `/collections/<slug>`; Server Component memanggil `brandStoryService` langsung (tanpa Server Action).

## 5. Desain Teknis

### 5.1 Pemetaan Frontend MVVM

| Lapisan            | File/Modul                                                                                                                               | Tanggung jawab                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Model/DTO          | `src/models/types/store-settings.ts`, `brand-story.ts`, `story.ts`, `admin-ops.ts`                                                       | Tipe `ShippingSettingsDTO`, `BrandStoryDataDTO`, `StoryStepScope`, DTO admin.   |
| Model/rule         | `src/models/domain/storeSettingsRules.ts`, `brandStoryRules.ts`                                                                          | Default, parser aman, `shippingCostFor`, `buildShippingMethods`, aturan konten. |
| ViewModel          | `src/hooks/useCheckoutViewModel.ts`                                                                                                      | Menerima `shippingMethods` dari server; tidak lagi menyimpan tarif hardcode.    |
| View               | `AdminSettingsView`, `OperationalSettingsForm`, `BrandStoryEditorForm`, `StoryStepEditor`                                                | Form settings, editor narasi, editor step per scope.                            |
| Server composition | `src/app/(owner)/admin/settings/page.tsx`, `(storefront)/checkout/page.tsx`, `page.tsx`, `about/page.tsx`, `collections/[slug]/page.tsx` | Memuat data server dan meneruskannya sebagai props.                             |

### 5.2 Komposisi Komponen

- Atomic level: `AdminSettingsView` (organism) mengorkestrasi tiga form; `StoryStepEditor` memakai `StoryStepFields` (fieldset per step) dan helper draft murni di `storyStepDrafts.ts`.
- Compound Components: tidak diperlukan; props/children biasa sudah cukup.

### 5.3 Alur Backend

```text
updateOperationalSettingsAction / updateBrandStoryAction / saveStoryStepsAction
  → storeSettingsService / brandStoryService
  → storeSettingsRepository / brandStoryRepository / auditRepository
  → withTransaction → Prisma → PostgreSQL
```

- Boundary dan validator: `src/actions/admin-settings.actions.ts`, `src/validators/store-settings.schema.ts`.
- Service/use case: `store-settings.service.ts` (operational settings + threshold + shipping settings), `brand-story.service.ts` (konten, steps, scope grouping).
- Authorization: `requireRole(Role.OWNER)` pada seluruh operasi admin; pembacaan storefront bersifat publik.
- Transaction boundary: upsert `shipping_rates` + `default_low_stock_threshold` + `AuditLog` dalam satu transaksi; replace story steps + `AuditLog` dalam satu transaksi; `placeOrder` membaca `shipping_rates` di transaksi yang sama dengan pembuatan order.
- Idempotency/concurrency: upsert berbasis `key` unik; `replaceSteps` melakukan `deleteMany` + `createMany` dalam transaksi sehingga tidak ada step setengah tersimpan.
- Domain/audit event: `AuditLog` channel `WEB` dengan aksi `UPDATE_OPERATIONAL_SETTINGS`, `UPDATE_BRAND_STORY`, `UPDATE_STORY_STEPS`.

### 5.4 Data dan Migration

- Tidak ada perubahan schema/migration; `StoreSetting` (`key` unik, `value Json`, `updatedById`) dan `StoryStep` (`collectionId` nullable) sudah tersedia.
- Format `shipping_rates` disimpan sebagai JSON tanpa migration:

  ```json
  {
    "standard": 15000,
    "standardEta": "3–5 business days",
    "express": 45000,
    "expressEta": "1–2 business days"
  }
  ```

- `default_low_stock_threshold` disimpan sebagai JSON number; `brand_story` sebagai objek `{ headline, story, process, materialsAndMakers }`.
- Kompatibilitas data lama: `parseShippingSettings`/`parseBrandStoryContent` memvalidasi per field sehingga baris lama/parsial tetap aman dibaca.
- Rollback/forward-fix: nilai lama dapat ditulis ulang lewat `/admin/settings`; seed menyediakan nilai default.
- Sumber data runtime: PostgreSQL via Prisma; tidak ada fallback mock pada runtime. `ABOUT_SHORT_ABOUT_COPY` hanya dipakai saat konten DB kosong (alternative flow `FR-036`).

### 5.5 Kontrak API/Action

| Kontrak                           | Input                                                                                                             | Output sukses            | Error yang diharapkan                                           |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------- |
| `getAdminSettingsDataAction`      | —                                                                                                                 | `AdminSettingsDataDTO`   | `UNAUTHENTICATED`, `FORBIDDEN`                                  |
| `updateOperationalSettingsAction` | `{ standard, standardEta, express, expressEta, defaultLowStockThreshold }` atau bentuk `standardRate/expressRate` | `OperationalSettingsDTO` | `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`              |
| `updateBrandStoryAction`          | `{ headline, story, process, materialsAndMakers }`                                                                | `BrandStoryContentDTO`   | `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`              |
| `saveStoryStepsAction`            | `{ scope, steps: StoryStepInput[] }`                                                                              | `{ scope, count }`       | `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND` |
| `getBrandStoryDataAction`         | —                                                                                                                 | `BrandStoryDataDTO`      | `INTERNAL_ERROR`                                                |
| `getStoryStepsAction`             | `scope`                                                                                                           | `StoryStep[]`            | `NOT_FOUND`, `INTERNAL_ERROR`                                   |

## 6. Security dan Privacy

- Authentication dan authorization: seluruh operasi admin memakai `requireRole(Role.OWNER)` di service (bukan hanya di action/page).
- Validasi/sanitasi input: Zod `.strict()` menolak properti tak dikenal; rate dibatasi `0..100_000_000`, threshold `0..500`, panjang narasi ≤ 1200, jumlah step ≤ 12, `numberStr` dua digit.
- Data sensitif dan redaction log: audit hanya menyimpan angka tarif, threshold, scope, dan headline — tidak ada data pelanggan.
- Rate limit/abuse prevention: belum ada rate limit khusus settings (aksi Owner-only).
- Threat/negative case utama: non-Owner menulis settings, path gambar di luar allowlist, indeks step duplikat, konten narasi parsial, dan tarif negatif.

## 7. Performance, Cache, dan Reliability

- Query dan index yang relevan: `StoreSetting.key` (PK) dan `StoryStep(collectionId, step)`; repository selalu memakai `select` eksplisit.
- Strategi cache serta invalidasi: `updateTag("store-settings")` setelah mutasi tarif/threshold dan `updateTag("brand-story")` setelah mutasi narasi/step (hanya di Server Action). `revalidatePath` menargetkan `/`, `/about`, `/checkout`, `/admin`, `/admin/settings`, dan koleksi terdampak.
- Batas payload/pagination: maksimum 12 story step per scope; tidak ada endpoint list tak terbatas.
- Timeout/retry/deduplication: pembacaan settings mengikuti transaksi checkout sehingga tidak ada pembacaan ganda di luar transaksi.
- Risiko race condition dan mitigasi: `upsert` per key dan `replaceSteps` dalam satu transaksi; checkout selalu membaca tarif terbaru di dalam transaksi agar tidak memakai tarif basi.

## 8. Error dan Edge Cases

- Input tarif/ETA/threshold tidak valid → `VALIDATION_ERROR` dengan `fieldErrors`; tidak ada baris tertulis.
- Konten Brand Story sebagian terisi → `VALIDATION_ERROR`.
- Konten Brand Story kosong seluruhnya → disimpan sebagai kosong; Home menyembunyikan section, `/about` memakai versi singkat bawaan.
- Scope koleksi tidak ditemukan di DB → `NOT_FOUND`.
- Gambar step tidak terdaftar di allowlist aset → `VALIDATION_ERROR`.
- Baris `StoreSetting` belum ada → default domain (`15_000`/`45_000`, threshold `5`) dipakai untuk pembacaan, tanpa menulis DB.
- Database gagal → `toActionResult` memetakan ke `INTERNAL_ERROR`; tidak ada fallback in-memory.

## 9. Test Plan

### Unit

- [x] `tests/unit/models/storeSettingsRules.test.ts`: parsing, default per field, `shippingCostFor`, `buildShippingMethods`.
- [x] `tests/unit/validators/store-settings.schema.test.ts`: dua bentuk input operasional, batas nilai, narasi parsial, step duplikat, aset tidak terdaftar.
- [x] `tests/unit/actions/admin-settings.actions.test.ts`: pemetaan DTO, `updateTag`, `revalidatePath` per scope, dan pemetaan error ke `ActionResult`.

### Integration

- [x] `tests/integration/store-settings.service.test.ts`: otorisasi Owner, upsert + audit, penolakan input invalid, siklus narasi penuh/kosong, replace story steps per scope, dan penolakan step duplikat/aset tak terdaftar.
- [x] `tests/integration/order.service.test.ts`: total order memakai tarif dari DB (`15_000` → total `565_000`) dan override tarif express.
- [x] `tests/integration/helpers/store-settings.ts`: snapshot/restore `store_settings` + helper override tarif.

### E2E dan UI

- [ ] Navigasi `/admin/settings` di browser (form, tab scope, feedback sukses/gagal) belum dijalankan otomatis.

## 10. File Terdampak

- `src/models/types/store-settings.ts`, `brand-story.ts`, `story.ts`, `admin-ops.ts`, `checkout.ts` — tipe dan DTO.
- `src/models/domain/storeSettingsRules.ts`, `brandStoryRules.ts` — aturan murni tarif/ETA, threshold, narasi, dan pembentukan opsi kirim.
- `src/models/data/brandStoryPresentation.ts`, `productAssets.ts` — presentasi statis Brand Story dan allowlist aset (menggantikan shim `src/server/lib/product-assets.ts` yang dihapus).
- `src/validators/store-settings.schema.ts` — validasi operasional, brand story, dan story steps.
- `src/server/repositories/store-settings.repository.ts`, `brand-story.repository.ts`, `audit.repository.ts` — query Prisma dengan `select` eksplisit.
- `src/server/services/store-settings.service.ts`, `brand-story.service.ts` — otorisasi, transaksi, validasi bisnis, audit.
- `src/actions/admin-settings.actions.ts`, `brand-story.actions.ts` — boundary `ActionResult` + invalidasi cache.
- `src/server/services/order.service.ts`, `src/app/(storefront)/checkout/page.tsx`, `src/components/organisms/CheckoutView.tsx`, `src/hooks/useCheckoutViewModel.ts` — tarif + ETA dari DB.
- `src/app/(storefront)/page.tsx`, `about/page.tsx`, `collections/[slug]/page.tsx`, `src/components/organisms/HomeBrandStorySection.tsx`, `src/components/compound/CinemaStory/CinemaStoryPinned.tsx` — Brand Story dari DB tanpa default hardcode.
- `src/server/services/telegram-simulator.service.ts`, `telegram-notification.service.ts` — ambang stok default dari DB.
- `src/components/organisms/Admin/Ops/AdminSettingsView.tsx`, `OperationalSettingsForm.tsx`, `StoryStepEditor.tsx`, `StoryStepFields.tsx`, `storyStepDrafts.ts` — UI settings.
- `prisma/seed.ts` — `shipping_rates` + ETA, threshold, brand story, story steps.
- Dihapus: `src/models/data/stories.mock.ts`, `src/models/services/storyService.ts`, `src/models/api/httpClient.ts`, `src/models/data/index.ts`, serta DTO story/produk tak terpakai di `src/models/mappers/product.mapper.ts`.

## 11. Hasil Validasi

| Pemeriksaan         | Hasil  | Catatan                                                                |
| ------------------- | ------ | ---------------------------------------------------------------------- |
| `pnpm lint`         | `PASS` | ESLint selesai tanpa error.                                            |
| `pnpm format:check` | `PASS` | Seluruh berkas terformat setelah `pnpm format:write`.                  |
| `pnpm typecheck`    | `PASS` | `prisma generate && tsc --noEmit` hijau.                               |
| Test relevan        | `PASS` | `pnpm test`: 28 file, 139 test passed (unit + integration PostgreSQL). |
| `pnpm build`        | `PASS` | Next.js production build sukses dengan `NEXT_PUBLIC_SITE_URL` lokal.   |
| `git diff --check`  | `PASS` | Tidak ada whitespace error.                                            |

## 12. Keputusan dan Risiko Tersisa

- ETA disimpan di JSON `shipping_rates` (bukan kolom baru) agar tidak perlu migration; validator menjaga format.
- `updateTag` hanya dipanggil dari Server Action; route handler (bila nanti ada) wajib memakai `revalidateTag(tag, "max")`.
- `ABOUT_SHORT_ABOUT_COPY` adalah teks bawaan `/about` saat konten DB kosong (`FR-036` alternative flow), bukan fallback runtime untuk konten yang tersimpan.
- Storefront memanggil `brandStoryService` langsung dari Server Component; Server Action storefront hanya disediakan untuk kebutuhan client di masa depan.
- Pekerjaan lanjutan: `cacheComponents`/`"use cache"` dengan `cacheTag`, ambang stok default pada UI dashboard admin, serta `FR-027b`/`FR-026`.
