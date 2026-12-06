# Brand Story & Local Craft Manifesto (`FR-036`)

| Metadata         | Nilai                                         |
| ---------------- | --------------------------------------------- |
| Slug             | `brand-story-ekraf`                           |
| Status           | `IN_PROGRESS`                                 |
| Lane             | `Lane C / Storefront & EKRAF`                 |
| Owner            | `SIDQI (Frontend Lead)`                       |
| Reviewer         | `DINO / KANEKA`                               |
| Branch / PR      | `feat/about-page-ekraf`                       |
| Referensi PRD/FR | `prd/05-fr-innovation-telegram.md` (`FR-036`) |
| Dibuat           | `2026-11-24`                                  |
| Diperbarui       | `2026-11-24`                                  |

## 1. Masalah dan Outcome

1. Sebelumnya belum terdapat halaman tersendiri `/about` untuk memaparkan narasi Ekonomi Kreatif (EKRAF) brand ZCorté.
2. Cerita brand, filosofi rancang, proses _small-batch_, dan kemitraan bengkel perajin/penjahit lokal Indonesia belum tersaji secara transparan dari PostgreSQL (`store_settings` dan `story_steps`).
3. Dihadirkan halaman `/about` lengkap dengan 3 seksi tematik (Cerita Brand, Proses Produksi, Bahan & Pembuat Lokal) serta integrasi lencana EKRAF di Homepage dan tautan navigasi resmi.

## 2. Acceptance Criteria

- [x] Halaman `/about` memiliki minimal 3 seksi tematik: Cerita Brand, Proses Produksi, dan Bahan/Pembuat Lokal.
- [x] Konten narasi dimuat secara dinamis dari tabel `store_settings` (`brand_story`) di database PostgreSQL via Prisma.
- [x] Tautan ke `/about` tersedia di Header dan Footer.
- [x] Seksi Brand Story di Homepage menampilkan lencana EKRAF terverifikasi dan tombol menuju `/about`.
- [x] Mematuhi standar aksesibilitas WCAG 2.2 AA dan batas baris `NFR-06` ($\le 250$ baris per berkas).
