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

## 3. Implementasi Terkini

Penyimpanan, validasi, transaksi, dan invalidasi cache untuk konten Brand Story serta story steps per scope didokumentasikan di [store-settings-and-story.md](./store-settings-and-story.md) (`FR-027a` + `FR-036`). Ringkasnya:

- Narasi dibaca dari `StoreSetting` (`brand_story`) lewat `brandStoryService`; story steps dibaca dari `StoryStep` per `collectionId` (Home memakai `collectionId = null`).
- Owner mengubah konten di `/admin/settings`; mutasi menulis `AuditLog` dan memanggil `updateTag("brand-story")` + `revalidatePath` untuk `/`, `/about`, dan koleksi terdampak.
- Bila konten dikosongkan seluruhnya, section Brand Story Home disembunyikan dan `/about` menampilkan versi singkat bawaan (`ABOUT_SHORT_ABOUT_COPY`).
- Presentasi statis (`craftPillars`, `artisans`, `heroImage`) dipisah ke `src/models/data/brandStoryPresentation.ts`; `stories.mock.ts` dan `storyService.ts` sudah dihapus.
