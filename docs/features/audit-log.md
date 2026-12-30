# Audit Log Service (`FR-044`)

| Metadata         | Nilai                           |
| ---------------- | ------------------------------- |
| Slug             | `audit-log`                     |
| Status           | `IN_PROGRESS`                   |
| Lane             | Lane B                          |
| Branch           | `feat/audit-log-service`        |
| Referensi PRD/FR | `prd/04-fr-owner.md` (`FR-044`) |

## Masalah dan Outcome

Aksi Owner serta perintah Simulator Telegram belum memiliki pencatatan audit yang konsisten. Outcome: setiap mutasi Owner dan setiap perintah simulator menghasilkan `AuditLog` dengan actor, channel, action, entity, metadata aman, dan waktu pencatatan.

## Scope

- Audit service/repository untuk mutasi Owner yang sudah tersedia.
- Audit setiap eksekusi perintah Simulator Telegram, termasuk hasil gagal.
- Audit atomik dengan mutasi bisnis yang memakai transaction.
- Metadata tidak menyimpan secret, token, password, atau payload PII berlebih.
- Tidak ada schema/migration bila model `AuditLog` existing mencukupi.

## Acceptance Criteria

- [x] Mutasi product, inventory, order, settings, story menghasilkan audit WEB.
- [x] Setiap command Simulator Telegram menghasilkan audit SIMULATOR.
- [ ] Audit gagal mutation ikut rollback.
- [ ] Query audit tetap OWNER-only.
- [ ] Unit/integration test membuktikan event, metadata aman, dan rollback.

## Desain Teknis

- `auditRepository` menjadi satu boundary insert audit untuk Prisma/transaction client.
- Service memiliki authorization dan transaction boundary.
- Action hanya memvalidasi boundary, memanggil service, dan revalidate cache.
- `AuditLog` existing dipakai tanpa perubahan schema.

## Test Plan

- Audit repository menerima transaction client.
- Mutasi Owner membuat event action/entity yang tepat.
- Simulator mencatat command sukses/gagal tanpa raw payload sensitif.
- Mutation error tidak meninggalkan audit.

## Validasi

- `pnpm test`: 28 file, 139 test passed.
- `pnpm lint`: PASS.
- `pnpm format:check`: PASS.
- `pnpm typecheck`: PASS.
- `pnpm build`: PASS.
- `git diff --check`: PASS.
