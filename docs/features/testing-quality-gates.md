# Testing & Quality Gates Harness (`Task #18`)

| Metadata         | Nilai                                                                               |
| ---------------- | ----------------------------------------------------------------------------------- |
| Slug             | `testing-quality-gates`                                                             |
| Status           | `DONE`                                                                              |
| Lane             | `All Lanes (QA / Backend)`                                                          |
| Owner            | `ZeroCode`                                                                          |
| Branch / PR      | `feat/testing-quality-gates`                                                        |
| Referensi PRD/FR | `prd/15-quality-security-testing.md` (`NFR-05`, `NFR-09`, `NFR-11`, `SEC-02`, `§U`) |
| Dibuat           | `2027-01-02`                                                                        |

## 1. Masalah dan Outcome

Sebelumnya repository sudah memiliki Vitest untuk unit & integration test, namun belum memiliki konfigurasi **JSCPD** (deteksi duplikasi ≤ 3%), **Knip** (deteksi dead/unused code), **Playwright + `@axe-core/playwright`** (E2E, 5 viewport, WCAG 2.2 AA), serta uji terdedikasi untuk race condition stok 4 pembeli paralel, akurasi `ReportService` lintas batas tengah malam `Asia/Jakarta` (Dashboard vs Telegram vs SQL), dan matriks tolak-akses otorisasi pada seluruh service/action Owner.

Outcome yang dicapai:

1. **Tooling Quality Gates Terpasang:** `jscpd` (`.jscpd.json`, threshold `3%`), `knip` (`knip.json`), dan `@playwright/test` + `@axe-core/playwright` (`playwright.config.ts`) aktif beserta script `pnpm test:unit`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm jscpd`, `pnpm knip`, dan `pnpm quality`.
2. **CI Workflow Aktif:** `.github/workflows/ci.yml` kini menjalankan `pnpm jscpd`, `pnpm knip`, dan `pnpm test:unit` pada setiap push/PR ke `develop`/`main`/`master`.
3. **Hardening Otorisasi Service Layer:** `telegramSimulatorService.runCommand` kini menegakkan `await requireRole(Role.OWNER)` di level service (`SEC-02`).
4. **Suite Uji Kritis Baru:**
   - `tests/unit/security/authorization-matrix.test.ts` — matriks tolak-akses Visitor (`UNAUTHENTICATED`) dan Customer (`FORBIDDEN`) pada seluruh service & Server Action Owner.
   - `tests/integration/stock-race-condition.test.ts` — uji 4 pembeli paralel berebut 2 unit terakhir serta checkout vs penyesuaian stok manual Owner di PostgreSQL `db-test`.
   - `tests/integration/report-accuracy.test.ts` — uji batas `23:59:30 WIB` vs `00:00:30 WIB` dan konsistensi 3 arah (`ReportService` == Telegram == agregasi SQL manual).
   - `tests/integration/authorization-idor.test.ts` — uji anti-IDOR alamat/order antar-Customer dan tolak-akses Owner services di PostgreSQL `db-test`.
   - `tests/e2e/storefront-responsive-a11y.spec.ts` & `tests/e2e/auth-and-rbac.spec.ts` — uji Playwright 5 viewport + WCAG 2.2 AA + pemisahan `/login` & `/admin/login`.
