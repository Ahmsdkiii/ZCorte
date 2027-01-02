# Feature: Wishlist & Smart Size Recommendation (`FR-012`, `FR-034`)

## 1. Tujuan & Scope

- **Wishlist (`FR-012`)**: Memungkinkan customer yang login menyimpan dan menghapus produk favorit langsung dari kartu produk (`ProductCard`) dan halaman detail produk (`PDP`), serta mengelola daftar favorit di halaman khusus `/account/wishlist` termasuk aksi cepat **Move to Bag**.
- **Smart Size Recommendation (`FR-034`)**: Menyediakan panduan rekomendasi ukuran interaktif (**Find My Size**) pada PDP berdasarkan tinggi badan (`130–220 cm`), berat badan (`30–200 kg`), dan preferensi fit (`slim`, `regular`, `relaxed`), lengkap dengan status stok ukuran yang direkomendasikan, alternatif ukuran, penanganan produk `One Size`, serta disclaimer estimasi wajib.

## 2. Arsitektur & Batas Modul

- **Domain (`src/models/`)**:
  - `src/models/types/wishlist.ts` — DTO serializable `WishlistItemDTO` dan `WishlistToggleResult`.
  - `src/models/domain/sizeRules.ts` — fungsi murni `recommendSize()` tanpa dependensi React/Prisma, termasuk validasi rentang, penyesuaian fit, cek stok varian, dan penanganan produk `One Size`.
- **Backend (`src/server/` & `src/actions/`)**:
  - `src/server/repositories/wishlist.repository.ts` — query Prisma terparameterisasi pada tabel `wishlist_items` (`@@unique([userId, productId])`).
  - `src/server/services/wishlist.service.ts` — otorisasi resource berbasis `userId`, validasi produk `ACTIVE`, dan mapping `DbProductRecord` -> `Product` -> `WishlistItemDTO`.
  - `src/actions/wishlist.actions.ts` — Server Actions dengan Auth.js v5 (`requireUser()`), Zod validation, dan `revalidatePath("/account/wishlist")`.
- **Frontend (`src/components/` & `src/app/`)**:
  - `src/components/providers/WishlistProvider.tsx` — client state sinkronisasi `Set<string>` productId dengan optimistic toggle dan redirect ke `/login?callbackUrl=...` bagi visitor yang belum login.
  - `src/components/atoms/WishlistButton.tsx` — tombol ikon hati aksesibel (`aria-pressed`, `aria-label`).
  - `src/components/organisms/Account/WishlistGridView.tsx` & `src/app/(account)/account/wishlist/page.tsx` — halaman `/account/wishlist`.
  - `src/components/organisms/ProductDetailView/SmartSizeModal.tsx` — modal aksesibel (`role="dialog"`, `aria-modal="true"`, Escape-to-close) terintegrasi ke `ProductInfoSection.tsx`.

## 3. Keamanan & Privasi

- Mutasi Wishlist wajib terautentikasi melalui `requireUser()`; identitas `userId` selalu berasal dari sesi server.
- Data tinggi dan berat badan pada Smart Size hanya disimpan di state lokal UI selama modal terbuka dan tidak dipersist ke database tanpa persetujuan eksplisit.

## 4. Verifikasi

- Unit test domain `sizeRules`: `pnpm exec vitest run tests/unit/models/sizeRules.test.ts`
- Quality gates: `pnpm format:check && pnpm lint && pnpm typecheck`
- Kepatuhan `NFR-06`: seluruh file baru/diubah ≤ 250 baris.
