# Admin Inventory, Settings & Audit Log UI (`FR-023`, `FR-027a`, `FR-044`)

| Metadata         | Nilai                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Slug             | `admin-ops-pages`                                                                         |
| Status           | `IN_PROGRESS`                                                                             |
| Lane             | `Lane B / Owner Ops`                                                                      |
| Owner            | `SIDQI (Frontend Lead)`                                                                   |
| Reviewer         | `DINO / KANEKA`                                                                           |
| Branch / PR      | `feat/admin-ops-pages`                                                                    |
| Referensi PRD/FR | `prd/04-fr-owner.md` (`FR-023`, `FR-027a`), `prd/05-fr-innovation-telegram.md` (`FR-044`) |
| Dibuat           | `2026-12-06`                                                                              |
| Diperbarui       | `2026-12-06`                                                                              |

## 1. Masalah dan Outcome

Area Owner (`/admin`) membutuhkan 3 halaman operasional lanjutan:

1. **`/admin/inventory` (`FR-023`)**: Tabel stok per varian (`ProductVariant`), penyesuaian stok manual atomik (dengan alasan wajib $\ge 3$ karakter) yang menulis `InventoryMovement(ADJUSTMENT)` + `AuditLog`, serta riwayat pergerakan stok terbaru.
2. **`/admin/settings` (`FR-027a`)**: Pengaturan biaya ongkir + ETA (`shipping_rates`), ambang stok menipis default (`default_low_stock_threshold`), editor **Brand Story EKRAF** (`brand_story`), dan editor story steps per scope (`home`/`tactix`/`apextive`/`outdoor`) yang langsung terefleksi di `/`, `/about`, dan `/collections/<slug>`. Detail kontrak, transaksi, dan test ada di [store-settings-and-story.md](./store-settings-and-story.md).
3. **`/admin/audit` (`FR-044`)**: Halaman audit log aktivitas Owner yang **hanya baca (immutable)** dengan filter channel (`WEB`, `SIMULATOR`, `TELEGRAM`) dan pencarian.

## 2. Acceptance Criteria

- [x] Ketiga rute dilindungi oleh `Role.OWNER` di layout dan seluruh Server Actions.
- [x] Penyesuaian stok menolak stok negatif dan alasan $< 3$ karakter, serta mencatat `InventoryMovement` dan `AuditLog` secara atomik.
- [x] Perubahan Brand Story di `/admin/settings` memanggil `updateTag("brand-story")` serta `revalidatePath("/")` dan `revalidatePath("/about")`; perubahan tarif memanggil `updateTag("store-settings")` dan `revalidatePath("/checkout")`.
- [x] Halaman `/admin/audit` murni _read-only_ tanpa aksi ubah/hapus.
- [x] Seluruh berkas $\le 250$ baris (`NFR-06`).
