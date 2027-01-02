# AI Shopping Assistant UI & R0 Scripted Assistant (`FR-030`, `FR-031`)

| Metadata         | Nilai                                                        |
| ---------------- | ------------------------------------------------------------ |
| Slug             | `ai-shopping-assistant-ui`                                   |
| Status           | `IN_PROGRESS`                                                |
| Lane             | `Lane C / Frontend`                                          |
| Owner            | `SIDQI (Frontend Lead)`                                      |
| Reviewer         | `DINO / KANEKA`                                              |
| Branch / PR      | `feat/ai-shopping-assistant-ui`                              |
| Referensi PRD/FR | `prd/05-fr-innovation-telegram.md`, `prd/13-ai-assistant.md` |
| Dibuat           | `2026-12-06`                                                 |
| Diperbarui       | `2026-12-06`                                                 |

## 1. Masalah dan Outcome

Storefront ZCorté memerlukan panel/drawer asisten belanja interaktif yang dapat membantu pengunjung dan pelanggan menemukan produk sesuai kebutuhan/anggaran, menjawab panduan belanja, serta memeriksa status pesanan — dengan **kartu produk nyata dari PostgreSQL** tanpa halusinasi harga/stok dan aksesibilitas WCAG 2.2 AA (`aria-live="polite"`, manajemen fokus, navigasi keyboard).

Outcome yang dicapai:

1. Launcher floating kanan-bawah pada storefront (otomatis disembunyikan di `/checkout` agar tidak menutupi tombol checkout di mobile).
2. Drawer responsif (panel kanan di desktop, bottom sheet di mobile) dengan `role="dialog"`, `role="log" aria-live="polite"`, chip saran cepat, tombol _Restart_, state loading/empty/error/rate-limited, dan pengembalian fokus saat ditutup.
3. Kartu produk inline (`ChatProductCard`) yang merender harga, stok, dan tautan `/shop/[slug]` langsung dari DTO PostgreSQL (`ProductService`).
4. Endpoint `POST /api/ai/chat` dengan validasi Zod, rate limit, dan `ScriptedAssistant` deterministik R0 (read-only, anti-IDOR untuk status pesanan).

## 2. Acceptance Criteria

- [x] Floating launcher membuka panel/drawer chat dan mengarahkan fokus ke input; menekan `Escape` atau tombol tutup mengembalikan fokus ke launcher.
- [x] Daftar pesan memakai `aria-live="polite"` agar pesan baru diumumkan oleh screen reader.
- [x] Kartu produk pada jawaban asisten berasal 100% dari PostgreSQL (`ProductService`) dan menautkan ke `/shop/[slug]`.
- [x] Pada halaman `/checkout`, launcher disembunyikan agar tidak mengganggu tombol checkout di mobile.
- [x] Seluruh berkas memenuhi Clean Code `NFR-06` ($\le 250$ baris per berkas).
