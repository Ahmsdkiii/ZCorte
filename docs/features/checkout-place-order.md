# Checkout & Order Placement

| Metadata         | Nilai                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------- |
| Slug             | `checkout-place-order`                                                                  |
| Status           | `IN_PROGRESS`                                                                           |
| Lane             | `Lane B`                                                                                |
| Owner            | `SIDQI / DINO`                                                                          |
| Reviewer         | `KANEKA`                                                                                |
| Branch / PR      | `feat/checkout-order-actions`                                                           |
| Referensi PRD/FR | `prd/03-fr-customer.md` (FR-007, FR-009 pembatalan sebelum bayar); `prd/10-database.md` |
| Dibuat           | `2026-11-24`                                                                            |
| Diperbarui       | `2026-12-13`                                                                            |

## 1. Masalah dan Outcome

Task ini menyediakan backend untuk mengubah cart database menjadi order yang dapat dilacak, mereservasi stok secara atomik, dan menangani pembatalan pelanggan serta expiry pembayaran. Hasil yang diharapkan adalah satu order konsisten dengan snapshot harga/alamat, payment pending, histori status, dan ledger stok; submit berulang tidak membuat order atau reservasi ganda.

Checkout UI kini mengarahkan Visitor tanpa sesi ke `/login?callbackUrl=/checkout`, memuat alamat tersimpan untuk 1-click prefill, menampilkan dialog konfirmasi Review Alamat sebelum submit, serta mengirim variant ID dan quantity bag ke `placeOrderAction`; service menyelaraskannya dengan cart database di transaksi yang sama sebelum menghitung harga dari PostgreSQL dan membuat order. Setelah berhasil, pelanggan diarahkan ke detail order untuk melanjutkan pembayaran.

Form modular alamat, pengiriman, dan pembayaran tetap dipakai. Konfirmasi berbasis snapshot lokal yang menampilkan status pembayaran palsu telah dihapus dari alur; checkout sekarang menggunakan hasil action server dan membuka detail order.

## 2. Scope

### In Scope

- `placeOrder`: validasi checkout, menyelaraskan variant ID/quantity ke cart database bila dikirim UI, menghitung ongkir dan total di server, mereservasi stok, membuat order/payment/history, dan mengosongkan cart dalam satu transaksi.
- Idempotensi berdasarkan `(userId, idempotencyKey)` serta serialisasi pembuatan order pengguna.
- `cancelMyOrder`: pelanggan dapat membatalkan order `PENDING_PAYMENT`; payment ditandai gagal dan stok dilepas.
- `expireDueOrders`: memproses batch order yang melewati batas waktu; `placeOrder` menjalankannya secara lazy sebelum memeriksa batas tiga order pending.
- Instruksi pembayaran minimal `{ method, amount, expiresAt }` untuk ditampilkan sampai UI pembayaran task 7 tersedia.

### Out of Scope

- Pengalihan Visitor ke login dan penggabungan bag Visitor saat autentikasi.
- `simulatePayment`, `retryPayment`, halaman/instruksi pembayaran lengkap, serta perubahan flow pembayaran (task 7).
- Promo, diskon, payment gateway nyata, pemicu cron atau tombol Owner untuk expiry.
- Perubahan schema Prisma dan migration.

### 2.3 Kontrak Bersama yang Disentuh

- [x] Tidak ada kontrak bersama yang berubah
- [ ] `prisma/schema.prisma`
- [ ] `ErrorCode` / `ActionResult` (`src/server/lib/errors.ts`, `src/lib/action-result.ts`)
- [ ] `AuthContext` / guard peran (`src/server/auth/*`)
- [ ] Environment variables (`src/config/env.ts`, `.env.example`)
- [ ] Design tokens (`src/app/globals.css`) atau komponen lintas lane

## 3. User Story dan Acceptance Criteria

**User story:** Sebagai pelanggan yang sudah login, saya ingin membuat order dari cart saya dengan stok yang terjaga, dan dapat membatalkan order sebelum membayar, sehingga status pesanan dan ketersediaan barang tetap konsisten.

- [x] Given cart berisi barang aktif dan stok cukup, when pelanggan membuat order, then order menyimpan snapshot data/harga DB, reservasi stok, payment pending, dan cart database kosong dalam satu transaksi.
- [x] Given request dikirim ulang dengan idempotency key yang sama, when order telah dibuat, then order yang sama dikembalikan tanpa reservasi kedua.
- [x] Given stok kurang atau pelanggan telah mencapai tiga order pending, when order dibuat, then transaksi ditolak tanpa perubahan parsial.
- [x] Given order masih `PENDING_PAYMENT`, when pelanggan membatalkannya atau expiry berjalan, then status/payment/history dan ledger stok diperbarui konsisten.
- [x] Visitor diarahkan ke `/login?callbackUrl=/checkout` sebelum mengisi checkout, dan bag Visitor digabung saat login/register (`mergeGuestCart`).
- [x] Checkout Customer mengirim variant ID/quantity, menampilkan error action, dan membuka detail order setelah order berhasil dibuat.

## 4. Alur Pengguna

1. Pelanggan login dan mengirim data checkout, metode pengiriman/pembayaran, serta idempotency key ke Server Action.
2. Service memvalidasi input, menjalankan expiry lazy untuk order pengguna, lalu mencoba mengembalikan order yang sudah ada untuk key yang sama.
3. Dalam transaksi, service mengunci baris user, memeriksa cart dan batas order pending, membuat order serta snapshot dari data DB, mereservasi stok berdasarkan urutan `variantId`, lalu mengosongkan cart.
4. Pelanggan dapat membatalkan order sebelum membayar. Expiry lazy/worker masa depan memproses order jatuh tempo; setiap perubahan status, payment, stok, movement, dan history berlangsung atomik.
5. Action melakukan revalidasi path yang terdampak; UI checkout membuka detail order hasil action agar Customer dapat membayar.

## 5. Desain Teknis

### 5.1 Pemetaan Frontend MVVM

| Lapisan            | File/Modul                                                                                                   | Tanggung jawab                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Model/DTO          | `src/models/domain/orderRules.ts`, `src/models/domain/storeSettingsRules.ts`, `src/models/types/checkout.ts` | Kalkulasi total/nomor order, tarif ongkir dari settings, dan tipe checkout.                              |
| ViewModel          | `src/hooks/useCheckoutViewModel.ts`                                                                          | Validasi UX, pemetaan form/bag ke input action, idempotency key, feedback, dan navigasi ke detail order. |
| View               | `src/components/organisms/CheckoutView.tsx` dan komponen checkout terkait                                    | Merender form, ringkasan, feedback error, dan status submit.                                             |
| Server composition | `src/app/(storefront)/checkout/page.tsx`                                                                     | Komposisi route checkout; redirect Visitor belum dikerjakan.                                             |

`CartProvider` masih menyimpan bag UI di `localStorage`. Saat submit checkout, UI mengirim hanya variant ID dan quantity; service memvalidasi variant/status/stok dan menyelaraskan cart database di transaksi. Harga, detail snapshot, ongkir, total, dan stok tetap dihitung/dibaca server-side.

### 5.2 Komposisi Komponen

- Atomic level: checkout view/organism dan komponen field yang sudah ada.
- Compound Components: tidak diperlukan; form checkout tidak memerlukan shared context/subcomponent API tambahan untuk scope backend.
- Integrasi UI berikutnya dapat mempertahankan komposisi sekarang dan memetakan form ke schema action tanpa mengubah struktur `CartProvider`.

### 5.3 Alur Backend

```text
placeOrderAction / cancelMyOrderAction
  → orderService / orderLifecycleService
  → orderRepository + cartRepository + inventoryService
  → Prisma transaction → PostgreSQL
```

- Boundary dan validator: `src/actions/order.actions.ts`, `src/validators/checkout.schema.ts`, `src/validators/order.schema.ts`.
- Service/use case: `src/server/services/order.service.ts`, `src/server/services/order-lifecycle.service.ts`, `src/server/services/inventory.service.ts`.
- Repository: `src/server/repositories/order.repository.ts`, `src/server/repositories/inventory.repository.ts`, dan `src/server/repositories/cart.repository.ts`.
- Authentication/authorization: `requireUser()` pada operasi pelanggan; pembatalan mencari order dengan pasangan order number dan user ID agar order milik orang lain menghasilkan `NOT_FOUND`. Expiry adalah operasi server internal tanpa input klien.
- Transaction: `withTransaction`; pembuatan order, reservasi, movement, snapshot, dan pengosongan cart atomik. Pembatalan dan setiap expiry order juga atomik per order.
- Idempotensi/concurrency: baris user dikunci `FOR UPDATE`; key sama mengembalikan order lama. Unique violation Prisma `P2002` untuk `(userId, idempotencyKey)` ditangani di luar transaksi dengan membaca order pemenang. Reservasi dilakukan berurutan berdasarkan `variantId`; update stok bersyarat mencegah stok negatif.
- Domain/audit event: `InventoryMovement` untuk reserve/release dan `OrderStatusHistory` untuk status awal, pembatalan pelanggan, serta expiry sistem.

### 5.4 Data dan Migration

- Tidak ada perubahan model/schema, constraint, index, migration, atau backfill pada task ini.
- Model yang digunakan sudah tersedia pada `prisma/schema.prisma`: `Order`, `OrderItem`, `Payment`, `InventoryMovement`, `OrderStatusHistory`, `OrderSequence`, serta enum terkait.
- Snapshot order menyimpan nama/warna/ukuran/harga dari data PostgreSQL. Ongkir dan ETA berasal dari `StoreSetting` (`shipping_rates`) yang dibaca lewat `storeSettingsService.getShippingSettings(tx)` di dalam transaksi; client tidak mengirim nominal otoritatif.
- Tidak ada rollback/forward migration yang diperlukan.
- Sumber data runtime adalah PostgreSQL melalui Prisma; tidak ada mock/seed fallback pada runtime.

### 5.5 Kontrak API/Action

| Kontrak               | Input                                                                                                                                                            | Output sukses                                                        | Error yang diharapkan                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `placeOrderAction`    | `{ checkout, shippingId, paymentMethod, cartItems?, idempotencyKey }`, divalidasi oleh `placeOrderInputSchema`; `cartItems` hanya memuat variant ID dan quantity | `{ orderNumber, paymentInstruction: { method, amount, expiresAt } }` | `VALIDATION_ERROR`, `UNAUTHENTICATED`, `CONFLICT`, `OUT_OF_STOCK`, `PENDING_ORDER_LIMIT`, error internal |
| `cancelMyOrderAction` | `{ orderNumber, reason? }`, divalidasi oleh `cancelMyOrderInputSchema`                                                                                           | `{ orderNumber, status: "CANCELLED" }`                               | `VALIDATION_ERROR`, `UNAUTHENTICATED`, `NOT_FOUND`, `INVALID_STATE_TRANSITION`                           |

Belum ada Server Action untuk `expireDueOrders`; metode tersebut hanya dipanggil dari service/lazy expiry sampai pemicu resmi ditetapkan.

## 6. Security dan Privacy

- Authentication memakai guard server `requireUser`; identitas tidak diambil dari payload.
- Ownership order diperiksa di service/repository; order yang tidak ada dan milik pengguna lain sama-sama `NOT_FOUND`.
- Input memakai schema Zod strict; total, harga, ongkir, status, dan stok dihitung/ditentukan di server.
- Data alamat disimpan sebagai snapshot order; dokumen dan log tidak memuat data pelanggan produksi.
- Proteksi abuse tambahan seperti rate limit checkout belum ditambahkan pada scope ini.
- Negative case utama: unauthenticated, input invalid, order bukan milik pengguna, status berubah bersamaan, stok habis, duplicate submit, dan expiry bersamaan dengan pembatalan.

## 7. Performance, Cache, dan Reliability

- Query repository memilih field yang diperlukan; cart dan order memakai transaction client yang sama untuk mutasi atomik.
- Route terkait masih dinamis; `updateOperationalSettingsAction` memanggil `updateTag("store-settings")` dan `revalidatePath("/checkout")` sehingga perubahan tarif langsung dipakai, sedangkan action order memakai `revalidatePath` untuk `/checkout`, `/account`, detail order, dan `/admin`.
- Expiry memproses maksimal 100 order per batch, satu transaksi per order. Update status kondisional membuat worker/lazy expiry yang berlomba melepas stok hanya sekali.
- P2002 ditangani dengan membaca ulang order setelah transaksi gagal; kegagalan lain tidak ditelan.
- Urutan reserve/release `variantId` membantu mengurangi deadlock. Invariant ledger yang diuji: `ProductVariant.stock == SUM(InventoryMovement.delta)`.

## 8. Error dan Edge Cases

- Schema checkout/cancel invalid: `VALIDATION_ERROR` dengan field errors.
- Belum login: `UNAUTHENTICATED`.
- Cart kosong atau produk tidak aktif: `CONFLICT`.
- Stok tidak cukup: `OUT_OF_STOCK`, seluruh transaksi rollback.
- Tiga order pending: `PENDING_ORDER_LIMIT`; expiry lazy berjalan lebih dulu.
- Order tidak ditemukan atau bukan milik pelanggan: `NOT_FOUND`.
- Pembatalan selain `PENDING_PAYMENT` atau pembatalan berulang: `INVALID_STATE_TRANSITION`.
- Expiry dan cancel bersamaan: update kondisional menentukan satu pemenang; hanya pemenang yang mengubah payment, movement, dan history.
- Database gagal: error action dipetakan ke hasil aman; tidak ada fallback in-memory.

## 9. Test Plan

### Unit

- [x] `tests/unit/models/orderRules.test.ts`: total dan padding nomor order serta batas periode Asia/Jakarta pada pergantian tahun.
- [x] `tests/unit/models/storeSettingsRules.test.ts`: parsing `shipping_rates`, `shippingCostFor`, dan `buildShippingMethods` (rate + ETA dari settings).

### Integration

- [x] `tests/integration/order.service.test.ts`: harga dari DB, reserve/movement, cart kosong, idempotensi, rollback saat stok kurang, order paralel untuk stok terakhir, batas tiga pending, invariant ledger, serta tarif ongkir dari `StoreSetting` (termasuk override tarif express).
- [x] `tests/integration/order.lifecycle.service.test.ts`: pembatalan, anti-IDOR, status tidak dapat dibatalkan, cancel berulang, expiry idempoten, order belum jatuh tempo, cancel-vs-expiry paralel, expiry lazy, dan invariant ledger.
- [x] `tests/integration/helpers/order-lifecycle.ts`: helper data serta pemeriksaan skenario lifecycle.

### E2E dan UI

- [ ] Checkout happy/negative path melalui browser, redirect login Visitor, responsive, keyboard/focus, dan accessibility scan belum dijalankan.

## 10. File Terdampak

- `src/validators/checkout.schema.ts`, `src/validators/order.schema.ts` — validasi input checkout dan pembatalan.
- `src/models/domain/orderRules.ts` — kalkulasi uang integer, periode/nomor order, serta sumber tunggal tarif shipping untuk backend.
- `src/server/services/order.service.ts`, `src/server/services/order-lifecycle.service.ts`, `src/server/services/inventory.service.ts` — pembuatan order, pembatalan/expiry, dan mutasi stok.
- `src/server/repositories/order.repository.ts`, `src/server/repositories/inventory.repository.ts`, `src/server/repositories/cart.repository.ts` — query transaction-aware order, ledger stok, lock user, dan pengosongan cart.
- `src/actions/order.actions.ts` — Server Actions place/cancel serta revalidasi path.
- `src/hooks/useCheckoutViewModel.ts`, `src/components/organisms/CheckoutView.tsx`, `src/models/types/checkout.ts` — pemetaan form/bag ke action server dan navigasi ke detail order; konfirmasi snapshot lokal dihapus.
- `src/actions/order-mutation.actions.ts`, `src/hooks/useOrderDetailViewModel.ts`, `src/components/organisms/OrderDetail/OrderDetailView.tsx` — aksi simulasi/retry dan tombol detail order (dirinci pada dokumen `payment-simulated`).
- `src/server/integrations/payment/*`, `src/server/repositories/payment.repository.ts`, `src/server/services/payment.service.ts` — gateway, persistence Payment, dan aturan settlement/retry (dirinci pada dokumen `payment-simulated`).
- `tests/unit/models/orderRules.test.ts`, `tests/integration/order.service.test.ts`, `tests/integration/order.lifecycle.service.test.ts`, `tests/integration/helpers/order-lifecycle.ts` — unit dan integration coverage.
- `docs/features/README.md`, `docs/features/checkout-place-order.md` — registry slug dan dokumen fitur.

## 11. Hasil Validasi

| Pemeriksaan                                                                                    | Hasil  | Catatan                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm.cmd lint`                                                                                | `PASS` | ESLint repository selesai dengan exit code 0.                                                                                                           |
| `pnpm.cmd format:check`                                                                        | `FAIL` | Prettier melaporkan 153 file existing tidak terformat; pemeriksaan file terdampak hanya melaporkan `prd/11-api-spec.md`, yang juga gagal pada baseline. |
| `pnpm.cmd typecheck`                                                                           | `PASS` | Prisma Client berhasil digenerate dan `tsc --noEmit` selesai; Prisma memberi peringatan deprecation konfigurasi `package.json#prisma`.                  |
| `pnpm.cmd build`                                                                               | `PASS` | Next.js production build berhasil; Prisma memberi peringatan deprecation konfigurasi `package.json#prisma`.                                             |
| `pnpm.cmd jscpd`                                                                               | `FAIL` | Command tidak tersedia: tidak terdaftar sebagai script dan executable tidak terpasang.                                                                  |
| `pnpm.cmd knip`                                                                                | `FAIL` | Command tidak tersedia: tidak terdaftar sebagai script dan executable tidak terpasang.                                                                  |
| `pnpm.cmd test`                                                                                | `PASS` | 13 test files, 65 tests passed (unit dan integration); Vite memberi peringatan konfigurasi `configLoader: 'native'`.                                    |
| `pnpm.cmd exec prettier --check docs/features/checkout-place-order.md docs/features/README.md` | `PASS` | Kedua file dokumentasi yang diubah lolos pemeriksaan terarah.                                                                                           |

## 12. Keputusan dan Risiko Tersisa

- `paymentInstruction` tetap minimal `{ method, amount, expiresAt }`; simulasi/retry dicatat pada [payment-simulated.md](./payment-simulated.md), sedangkan instruksi provider nyata di luar scope R0.
- `revalidatePath` tetap dipakai untuk route dinamis; `updateTag("store-settings")` disiapkan untuk migrasi `cacheComponents`/`"use cache"` berikutnya.
- Tarif shipping dan ETA disimpan di `StoreSetting` (`shipping_rates`) dan dibaca server-side saat render `/checkout` maupun saat `placeOrder`; tidak ada salinan tarif di client.
- Promo tidak termasuk task ini. Tidak ada perubahan schema/migration.

### Pekerjaan lanjutan (di luar task 6)

a. `CartProvider` masih memakai `localStorage`; sinkronisasi seluruh bag account di luar submit checkout belum dikerjakan.
b. `/checkout` belum mengarahkan Visitor ke `/login?callbackUrl=/checkout`.
c. Tarif shipping kini dibaca dari `StoreSetting` (`shipping_rates`) via `storeSettingsService`; tidak ada lagi duplikasi tarif di `useCheckoutViewModel`.
d. `expireDueOrders` belum memiliki pemicu resmi; tentukan tombol Owner `adminExpireOrdersNow` atau cron.
