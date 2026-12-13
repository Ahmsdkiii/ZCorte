# Pembayaran Simulasi R0 & Retry Payment

| Metadata         | Nilai                                                                               |
| ---------------- | ----------------------------------------------------------------------------------- |
| Slug             | `payment-simulated`                                                                 |
| Status           | `IN_PROGRESS`                                                                       |
| Lane             | `Lane B`                                                                            |
| Owner            | `KANEKA`                                                                            |
| Reviewer         | `Dev A / Dev C`                                                                     |
| Branch / PR      | `feat/payment-simulator`                                                            |
| Referensi PRD/FR | `prd/03-fr-customer.md` (FR-007–FR-009), `prd/10-database.md`, `prd/11-api-spec.md` |
| Dibuat           | `2026-12-13`                                                                        |
| Diperbarui       | `2026-12-13`                                                                        |

## 1. Masalah dan Outcome

Order R0 sudah dapat dibuat dan dibatalkan, tetapi aksi simulasi pembayaran lama mengubah database langsung dari boundary, tidak memeriksa nominal, dan tidak menyediakan pembayaran gagal atau retry. Outcome fitur ini adalah pembayaran yang konsisten dan idempoten melalui adapter simulasi, dengan detail order yang dapat dicapai langsung setelah checkout.

## 2. Scope

### In Scope

- Interface `PaymentGateway` dan adapter simulated yang dipilih dari `PAYMENT_MODE`.
- Pembuatan payment awal saat checkout dan payment baru saat retry melalui gateway.
- `PaymentService.markPaid` internal server, idempoten, memverifikasi nominal terhadap `Order.total`, dan menulis status serta history dalam satu transaksi.
- Aksi pembayaran simulasi berhasil/gagal dan retry dengan ownership, status, mode, serta expiry diperiksa server-side.
- Notifikasi `ORDER_PAID` atau `PAYMENT_NEEDS_ATTENTION` setelah transaksi commit; kegagalan notifikasi tidak membatalkan perubahan payment.
- UI checkout menuju detail order; detail menyediakan aksi bayar, gagal, dan bayar ulang sesuai status payment.
- Regression/integration test untuk transaksi, otorisasi, idempotensi, expiry, retry, dan kondisi bersamaan.

### Out of Scope

- Gateway sandbox/produksi, webhook provider, refund, dan detail instruksi pembayaran provider nyata.
- Perubahan schema Prisma atau migration.
- Perombakan global `CartProvider`/sinkronisasi bag pada seluruh storefront.

### 2.3 Kontrak Bersama yang Disentuh

- [x] Tidak ada kontrak bersama yang berubah
- [ ] `prisma/schema.prisma`
- [ ] `ErrorCode` / `ActionResult` (`src/server/lib/errors.ts`, `src/lib/action-result.ts`)
- [ ] `AuthContext` / guard peran (`src/server/auth/*`)
- [ ] Environment variables (`src/config/env.ts`, `.env.example`)
- [ ] Design tokens (`src/app/globals.css`) atau komponen lintas lane

## 3. User Story dan Acceptance Criteria

**User story:** Sebagai Customer, saya ingin membayar order dengan simulasi yang aman dan mencoba lagi setelah gagal, sehingga status pesanan, payment, stok, dan notifikasi tetap konsisten.

- [x] Pembayaran dengan nominal tepat mengubah Payment dan Order menjadi `PAID`, mengisi `paidAt`, menulis satu `OrderStatusHistory`, dan tidak mengurangi stok lagi.
- [x] Callback/bayar berulang tidak membuat perubahan/history/notifikasi ganda.
- [x] Nominal tidak cocok menandai Payment `NEEDS_ATTENTION`, mempertahankan Order `PENDING_PAYMENT`, dan mengirim notifikasi yang sesuai.
- [x] Pembayaran gagal membuat Payment `FAILED`, Order tetap `PENDING_PAYMENT`, dan retry membuat maksimal satu Payment `PENDING`.
- [x] Hanya pemilik order dapat membayar/retry; aksi simulasi ditolak dengan `FORBIDDEN` jika mode bukan `simulated`.
- [x] Order kedaluwarsa ditolak untuk bayar/retry serta diproses menjadi `EXPIRED` dengan release stok tepat satu kali.
- [x] Pembayaran dan pembatalan bersamaan menghasilkan satu transisi pemenang dan tidak menggandakan history atau release stok.
- [x] Checkout berhasil diarahkan ke detail order yang menyediakan aksi pembayaran; E2E browser belum dijalankan.

## 4. Alur Pengguna

1. Customer submit checkout; server menyelaraskan variant/quantity bag ke cart database, membuat order, lalu meminta gateway terpilih membuat Payment `PENDING`.
2. Checkout mengarahkan Customer ke `/account/orders/[orderNumber]`.
3. Selama order dan payment menunggu pembayaran, Customer dapat memilih simulasi berhasil atau gagal.
4. Pembayaran gagal mempertahankan order `PENDING_PAYMENT`; Customer memilih bayar ulang untuk membuat payment baru.
5. Semua aksi memeriksa expiry dan ownership di server. Expiry lazy melepaskan stok dalam transaksi.

## 5. Desain Teknis

### 5.1 Pemetaan Frontend MVVM

| Lapisan            | File/Modul                                                                                              | Tanggung jawab                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Model/DTO          | `src/models/types/order-detail.ts`                                                                      | Status Payment yang diperlukan UI                            |
| ViewModel          | `src/hooks/useCheckoutViewModel.ts`, `src/hooks/useOrderDetailViewModel.ts`                             | Submit checkout, simulasi outcome, retry, feedback, navigasi |
| View               | `src/components/organisms/CheckoutView.tsx`, `src/components/organisms/OrderDetail/OrderDetailView.tsx` | Merender status dan aksi                                     |
| Server composition | `src/app/(storefront)/checkout/page.tsx`, `src/app/(account)/account/orders/[orderNumber]/page.tsx`     | Menyusun checkout/detail dari data server                    |

Compound Components tidak diperlukan; form dan panel order-detail sudah memiliki batas komposisi yang cukup.

### 5.2 Alur Backend

```text
Server Action → PaymentService / OrderService → PaymentRepository / OrderRepository
                                      └───────→ PaymentGateway → Simulated Adapter
```

- Input payment divalidasi dengan Zod; identity diambil melalui `requireUser()`.
- Payment service memverifikasi ownership, order state, expiry, dan nominal serta mengelola transaksi database.
- Retry mengunci order agar hanya satu payment aktif berstatus `PENDING`.
- `markPaid` hanya dipanggil dari kode server; tidak ada Server Action untuk metode ini.
- Notifikasi direkam setelah commit melalui `telegramNotificationService`; error notifikasi dicatat dan tidak me-rollback transaksi payment.

### 5.3 Data dan Migration

- Model Payment, status `NEEDS_ATTENTION`, expiry order, dan ledger stok yang diperlukan sudah ada.
- Tidak ada perubahan schema, constraint, migration, atau backfill yang direncanakan.
- Stok tidak berubah saat pembayaran berhasil; expiry/cancel tetap melepas reservasi melalui lifecycle service.

### 5.4 Kontrak API/Action

| Kontrak                     | Input                                                              | Output sukses                                 | Error yang diharapkan                                                                                  |
| --------------------------- | ------------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `simulatePaymentAction`     | `{ orderNumber, outcome }`                                         | `{ orderNumber, orderStatus, paymentStatus }` | `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `INVALID_STATE_TRANSITION`            |
| `retryPaymentAction`        | `{ orderNumber, paymentMethod? }`                                  | `{ orderNumber, paymentInstruction }`         | `VALIDATION_ERROR`, `UNAUTHENTICATED`, `NOT_FOUND`, `INVALID_STATE_TRANSITION`, `PROVIDER_UNAVAILABLE` |
| Checkout `placeOrderAction` | Checkout, shipping, method, idempotency key, item variant/quantity | `{ orderNumber, paymentInstruction }`         | Error order/cart yang sudah ditetapkan API spec                                                        |

## 6. Security dan Privacy

- Ownership diperiksa menggunakan user ID sesi, bukan payload.
- `simulatePayment` hanya aktif saat `PAYMENT_MODE=simulated`.
- Harga dan nominal order berasal dari database; tidak ada data kartu yang dikirim ke server.
- Notifikasi hanya memuat referensi order dan nominal/status yang diperlukan.

## 7. Performance, Cache, dan Reliability

- Operasi status/payment/history menggunakan satu transaksi dan update kondisional.
- Payment baru memiliki provider reference unik dari gateway.
- Expiry dievaluasi sebelum bayar/retry; service expiry yang ada menjadi pemilik release stok.
- Revalidasi `/account`, detail order, dan `/admin` setelah aksi.

## 8. Error dan Edge Cases

- Nominal beda dari `Order.total` → `NEEDS_ATTENTION`, order tetap menunggu pembayaran.
- Dua retry atau bayar/cancel bersamaan → transaksi/conditional update memilih satu hasil valid.
- Order PAID/CANCELLED/EXPIRED atau di luar ownership → ditolak tanpa mutasi tambahan.
- Gagal mencatat notifikasi setelah commit → payment tetap sukses; error notifikasi dicatat untuk observabilitas.

## 9. Test Plan

### Integration

- [x] Pembayaran sukses, nominal tidak cocok, gagal lalu retry, bayar dua kali, dan user lain.
- [x] Bayar vs cancel bersamaan, retry bersamaan, order kedaluwarsa, retry order PAID/CANCELLED, dan mode bukan simulated.
- [x] Kegagalan pencatatan notifikasi tidak membatalkan payment; invariant ledger stok diverifikasi.

### E2E dan UI

- [ ] Checkout dari cart menuju detail order dan aksi bayar.
- [ ] Aksi gagal lalu bayar ulang; responsive, keyboard, feedback status/error.

## 10. File Terdampak

- `src/server/integrations/payment/payment-gateway.ts`, `simulated-payment.adapter.ts`, `payment-gateway.factory.ts` — kontrak gateway dan adapter yang dipilih melalui env.
- `src/server/repositories/payment.repository.ts`, `src/server/services/payment.service.ts` — pembuatan/retry/settlement Payment, locking order, dan notifikasi pasca-commit.
- `src/server/services/order.service.ts`, `order-lifecycle.service.ts`, `order.repository.ts` — pembuatan Payment via gateway dan expiry/cancel yang konsisten.
- `src/server/services/telegram-notification.service.ts` — notifikasi `ORDER_PAID`/`PAYMENT_NEEDS_ATTENTION`.
- `src/validators/payment.schema.ts`, `src/validators/checkout.schema.ts`, `src/actions/order-mutation.actions.ts` — validasi dan boundary actions.
- `src/hooks/useCheckoutViewModel.ts`, `src/hooks/useOrderDetailViewModel.ts`, `src/components/organisms/CheckoutView.tsx`, `src/components/organisms/OrderDetail/OrderDetailView.tsx` — submit checkout, navigasi detail, simulasi, dan retry.
- `src/actions/order-detail.actions.ts`, `src/models/types/checkout.ts`, `src/components/organisms/CheckoutView/CheckoutConfirmationSection.tsx` — DTO payment detail deterministik; menghapus konfirmasi lokal palsu.
- `tests/integration/payment.service.test.ts`, `tests/integration/order.service.test.ts`, `tests/integration/helpers/test-data.ts` — skenario payment dan fixture paralel.
- `docs/features/README.md`, `docs/features/checkout-place-order.md`, `prd/11-api-spec.md` — registry, sinkronisasi dokumen fitur checkout, dan kontrak input.

## 11. Hasil Validasi

| Pemeriksaan         | Hasil  | Catatan                                                                                                                                                    |
| ------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`         | `PASS` | 13 test files, 65 tests passed; Vite memberi warning `configLoader: 'native'`.                                                                             |
| `pnpm lint`         | `PASS` | ESLint repository lulus.                                                                                                                                   |
| `pnpm format:check` | `FAIL` | Repository melaporkan 151 file existing tidak terformat; pemeriksaan file terdampak hanya gagal untuk `prd/11-api-spec.md`, yang juga gagal pada baseline. |
| `pnpm typecheck`    | `PASS` | `prisma generate` dan `tsc --noEmit` lulus; ada warning deprecation `package.json#prisma`.                                                                 |
| `pnpm build`        | `PASS` | Next.js production build lulus; Prisma memberi warning deprecation konfigurasi `package.json#prisma`.                                                      |

## 12. Keputusan dan Risiko Tersisa

- `PAYMENT_MODE` sudah tersedia; adapter sandbox belum termasuk scope dan harus gagal secara eksplisit, bukan memakai simulasi sebagai fallback.
- UI checkout menggunakan bag lokal lama; submit harus menyelaraskan hanya ID variant dan quantity ke database sebelum `placeOrder`, tanpa mempercayai harga dari client.
