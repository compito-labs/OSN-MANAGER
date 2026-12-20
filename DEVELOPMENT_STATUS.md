# OSN MANAGER — Development status

Branch: `v1-foundation` (based on `main` after PR #1). Updated: 2026-12-20.

## Verification status (read this first)
| Check | Status |
|---|---|
| Data layer + services type-check (`tsc --strict`) | PASSED (in a sandbox without network) |
| Pure-logic self tests (`scripts/selftest.ts`) | PASSED, 28/28 |
| Real-IndexedDB tests in headless Chromium (`scripts/browser-*.ts`) | PASSED, 17/17 (CRUD, unique reg numbers under concurrency, no duplicate attendance, partial payments, renewal, backup/restore, rollback on bad import, v1 -> v2 migration) |
| PNG icon generator | PASSED, output inspected visually |
| **React UI type-check (`tsc` on `.tsx`)** | **NOT RUN** — npm registry was unreachable in the build sandbox, so `@types/react` etc. could not be installed |
| **`vite build` / PWA output (`sw.js`, manifest)** | **NOT RUN** (same reason) |
| **UI rendered in a browser, Android install, jsPDF/QR output** | **NOT RUN** |
| Dependency versions | pinned from the earlier prototype where possible; `vite-plugin-pwa`, `jspdf`, `qrcode`, `tsx`, `playwright`, `esbuild`, `@types/node`, `@types/qrcode` versions were chosen without installing them |

A CI workflow (typecheck, tests, build, PWA-file check) is provided in `docs/ci.yml.txt`: copy it to `.github/workflows/ci.yml` (the GitHub connection used here has no permission to create workflow files). **Its first run is the real verification of the UI and build; expect possible small fixes.**

## Implemented (code written; UI untested as above)
- Dashboard: totals, active, per-category, today's attendance, month revenue (cash received), outstanding, recent activity.
- Trainees: add/edit/archive/restore, photo (resized JPEG), unique `OSN-YYYY-NNNN`, search + category/status filters, category suggested from birth year.
- Categories: U09 (2016-17), U11 (2014-15), U13 (2012-13) seeded once; add/edit/deactivate/delete (blocked if in use); season name/dates; default price.
- Attendance: date + category, 4 statuses, save, one record per trainee/day, per-trainee history.
- Subscriptions: derived monthly statement, per-category/per-trainee/default price, partial payments, outstanding, renewal (1-12 months), history, paid-through date.
- Cards: canvas-rendered (Arabic shaped correctly) -> PDF; single card-size PDF and bulk A4 (8/page); QR encodes the registration number only.
- Reports: trainees, attendance, payments, outstanding. CSV (UTF-8 BOM, `;`, formula-injection safe). PDF = browser print dialog -> "Save as PDF" (print stylesheet).
- Backup/restore (validated, atomic), reset, light/dark/system, ar + partial fr, install prompt, update banner.

## Local vs cloud
Everything is local to one browser profile on one device. No sync, no accounts, no server. Clearing site data or uninstalling can erase it: use backups. `src/database/repository.ts` defines the `Repository` interface the services use; a future `SupabaseRepository` can implement it.

## Migration from the earlier prototype
The prototype used DB `osn-manager` v1 (stores `trainees`, `attendance`, fields `name/number/birth/parent/archived`). V2 upgrades it in place (tested). Joining date is unknown in v1, so it is set to the migration day: **no retroactive debt is created**.

## Known limitations
- Prices are not versioned: changing a price changes the computed balance of unpaid past months.
- Subscription "expiry" is derived from payments; cards expire at the season end date.
- Reports PDF uses the print dialog (no programmatic PDF with Arabic tables).
- French is partial (missing keys show Arabic).
- No authentication, roles, audit trail or multi-user: anyone with the device can open the app.
- Backups are unencrypted JSON.
- Service worker is not exercised in `npm run dev`.
- Dashboard counts payments by recording date, not by the month they cover.

## Next milestones
1. Run CI, fix whatever the first build reports. 2. Verify on a real Android device (install, offline, camera/gallery photo, card printing). 3. Supabase: auth + RLS + `SupabaseRepository` + sync strategy. 4. Encrypted backups, price history, roles.
