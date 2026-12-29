# AI Shopping Assistant Backend (`FR-030`, `FR-031`)

| Metadata         | Nilai                                                                   |
| ---------------- | ----------------------------------------------------------------------- |
| Slug             | `shopping-assistant`                                                    |
| Status           | `IN_PROGRESS`                                                           |
| Lane             | Lane C                                                                  |
| Branch           | `feat/shopping-assistant-backend`                                       |
| Referensi PRD/FR | `prd/05-fr-innovation-telegram.md` (`FR-030`), `prd/13-ai-assistant.md` |

## Masalah dan Outcome

`ScriptedAssistant` harus menjawab berdasarkan katalog dan pesanan nyata tanpa mengarang harga, stok, ETA, atau status pesanan. Outcome: kartu produk, ketersediaan, tarif shipping, dan status order berasal dari PostgreSQL melalui service/repository.

## Scope

- Katalog aktif melalui `productService` dan `productRepository`.
- Status order terbaru milik customer melalui `assistantRepository` dengan `userId` dari session server.
- FAQ checkout/shipping mengambil rate dan ETA dari `StoreSetting`.
- Visitor mendapat ajakan login untuk pertanyaan order.
- Unit regression test untuk katalog, shipping, ownership order, dan visitor.

Out of scope: provider AI R1, tool outfit/size, perubahan schema, dan redesign panel chat.

## Acceptance Criteria

- [x] Harga dan stok kartu berasal dari hasil query katalog PostgreSQL.
- [x] Status/tracking order hanya dibaca untuk user session terkait.
- [x] Visitor tidak dapat membaca status order.
- [x] Shipping FAQ tidak memakai rate hardcode.
- [x] Tidak ada mutasi database dari assistant.
- [x] Input endpoint tetap divalidasi dan rate-limited.

## Desain Teknis

```text
POST /api/ai/chat → assistantChatSchema + rate limit → assistantService
  → productService → productRepository → Prisma → PostgreSQL
  → assistantRepository → Prisma → PostgreSQL
```

`assistantService` memilih intent deterministik. `assistantRepository` hanya membaca order dengan predicate `userId` dari session. `productService` memetakan record DB ke DTO domain; `mapProductToCard` menghitung availability dari varian nyata.

## Security dan Privacy

- Session server menjadi sumber `userId`; message tidak dapat menentukan user ID.
- Order query selalu dibatasi `where: { userId }`.
- Assistant read-only.
- Endpoint memakai Zod serta public rate limit existing.
- Metadata/data pesanan minimal: order number, status, courier, tracking number.

## Data dan Migration

Tidak ada schema atau migration. Semua data runtime berasal dari PostgreSQL melalui Prisma. Seed bukan fallback runtime.

## Test Plan

- [x] Live product price, stock, dan available size.
- [x] Shipping rate/ETA berubah mengikuti `StoreSetting`.
- [x] Latest order hanya dipanggil dengan signed-in user ID.
- [x] Visitor tidak menerima data order.

## Hasil Validasi

- `pnpm test`: 29 file, 143 test passed.
- `pnpm lint`: PASS.
- `pnpm format:check`: PASS.
- `pnpm typecheck`: PASS.
- `pnpm build`: PASS.
- `git diff --check`: PASS.
