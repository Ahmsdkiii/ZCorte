# Customer Profile & Address

| Metadata         | Nilai                                                         |
| ---------------- | ------------------------------------------------------------- |
| Slug             | `auth-and-profile`                                            |
| Status           | `IN_PROGRESS`                                                 |
| Lane             | Lane A + Lane B                                               |
| Owner            | ZeroCode                                                      |
| Reviewer         | Lane A dan Lane B                                             |
| Branch / PR      | `feat/customer-profile-address`                               |
| Referensi PRD/FR | `prd/03-fr-customer.md`, FR-010, FR-011; `prd/11-api-spec.md` |
| Dibuat           | 2026-12-24                                                    |
| Diperbarui       | 2026-12-24                                                    |

## 1. Masalah dan Outcome

Customer perlu mengelola profil, beberapa alamat pengiriman, dan melihat pesanan miliknya tanpa dapat mengakses data customer lain. Outcome-nya adalah alur account yang tervalidasi, memiliki batas lima alamat, default address yang konsisten, dan riwayat pesanan terpaginasikan.

## 2. Scope

### In Scope

- Update profil nama, telepon, dan preference.
- CRUD alamat milik customer, maksimal lima, satu default, dan fallback default saat penghapusan.
- Query order history milik session customer dengan pagination dan DTO aman.

### Out of Scope

- Perubahan alamat pada order yang sudah dibuat.
- Migration schema; tabel dan index yang dibutuhkan sudah tersedia.
- Redesign halaman account.

## 3. Acceptance Criteria

- Input invalid ditolak oleh Zod.
- ID alamat/order lintas customer tidak dapat diakses.
- Alamat pertama otomatis menjadi default; set default menghapus default lama.
- Penghapusan default memilih alamat terbaru sebagai default.
- Order history hanya memakai `userId` dari session dan terurut deterministik.

## 4. Arsitektur

Server Action melakukan auth, parse, dan mapping hasil; service menerapkan rule serta transaction; repository menjalankan query Prisma; PostgreSQL menjadi sumber kebenaran. UI account yang ada memakai DTO serializable.

## 5. Risiko dan Test Plan

Risiko utama adalah race pada perubahan default dan ownership. Address mutations memakai transaction dan seluruh query memakai pasangan `id` + `userId`. Validasi yang perlu dijalankan: unit validator/service, integration PostgreSQL untuk batas alamat/default/ownership/pagination, `pnpm check`, dan `pnpm build`.

## 6. Validasi

Belum dijalankan pada saat dokumen dibuat.
