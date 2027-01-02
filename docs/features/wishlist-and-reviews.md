# Wishlist Backend

| Metadata         | Nilai                              |
| ---------------- | ---------------------------------- |
| Slug             | `wishlist-and-reviews`             |
| Status           | `IN_PROGRESS`                      |
| Lane             | Lane A                             |
| Owner            | ZeroCode                           |
| Reviewer         | Lane B / Lane C                    |
| Branch / PR      | `feat/wishlist-smart-size-backend` |
| Referensi PRD/FR | `prd/03-fr-customer.md`, FR-012    |
| Dibuat           | 2026-12-30                         |
| Diperbarui       | 2026-12-30                         |

## 1. Masalah dan Outcome

Customer membutuhkan penyimpanan produk favorit yang aman berdasarkan akun. Outcome: wishlist tersimpan di PostgreSQL, terikat pada customer aktif, toggle idempoten secara berurutan, dan produk nonaktif tetap tampil sebagai unavailable.

## 2. Scope

### In Scope

- Server Actions untuk list ID, list item, toggle, dan remove wishlist.
- Authorization customer dan ownership melalui `userId` dari session server.
- Validasi product ID.
- Penolakan produk nonaktif saat ditambahkan.
- Regression test service wishlist.

### Out of Scope

- Review dan rating.
- Personalized discovery FR-035.
- UI redesign wishlist.

### 2.3 Kontrak Bersama yang Disentuh

- [x] Tidak ada perubahan schema atau migration.
- [ ] `prisma/schema.prisma`
- [ ] `ErrorCode` / `ActionResult`
- [ ] `AuthContext` / guard peran

## 3. Acceptance Criteria

- [x] Customer dapat menambah/menghapus wishlist melalui Server Action.
- [x] User lain tidak dapat membaca atau mengubah wishlist customer.
- [x] Produk nonaktif tidak dapat ditambahkan.
- [x] Unique `(userId, productId)` tetap menjadi constraint database.
- [x] Produk yang menjadi nonaktif setelah disimpan ditandai unavailable.

## 4. Alur Backend

```text
Server Action → requireRole(CUSTOMER) → WishlistService → WishlistRepository → Prisma → PostgreSQL
```

Identitas tidak diterima dari payload. `userId` selalu berasal dari session server. Action memetakan error autentikasi dan validasi ke response aman.

## 5. Data dan Reliability

Tidak ada perubahan schema. `WishlistItem` existing memiliki unique key `(userId, productId)`. Repository selalu menyertakan `userId` pada operasi list/find/delete.

## 6. Test Plan

- [x] Add active product.
- [x] Remove existing item milik customer aktif.
- [x] Reject inactive/not found product.
- [x] Integration PostgreSQL ownership/IDOR.

## 7. File Terdampak

- `src/actions/wishlist.actions.ts`
- `src/server/services/wishlist.service.ts`
- `tests/unit/services/wishlist.service.test.ts`
- `tests/integration/wishlist-size.service.test.ts`

## 8. Validasi

- `pnpm check`: PASS
- `pnpm test`: PASS — 38 test files, 173 tests
- `pnpm build`: PASS
- Integration PostgreSQL ownership/IDOR: PASS
- Manual wishlist UI test: belum dijalankan.
