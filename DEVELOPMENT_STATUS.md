# OSN MANAGER — Development status

Branch: `dev`. V1 is NOT complete. The build has NOT been run: no tool available so far could run `npm install` / `npm run build`, so TypeScript errors are possible.

## Written
- Trainees: add, edit, archive/restore, photo, search, category filter, auto number
- Attendance: 4 statuses, one record per trainee per date, per-trainee history
- Subscriptions: monthly price per category, payments (partial allowed), per-month balance, payment list
- Dashboard: trainee, category, today's attendance, month revenue, unpaid balance
- IndexedDB (v2), JSON backup/restore (accepts v1 and v2 files)
- PWA: manifest, service worker, SVG icon, update prompt
- Arabic RTL, light/dark

## Not implemented
- Category management and seasons (categories are fixed in code)
- Subscription expiration dates and renewals (billing is per calendar month only)
- Membership cards, QR, PDF
- Reports, PDF and Excel export
- Recent activity feed
- French translation
- PNG icons (192/512), lockfile, CI, automated tests, Supabase

## Run
Node 20: `npm install`, `npm run dev`, `npm run build` (output in `dist/`).

## Deploy / install
Host `dist/` on any HTTPS static host, open in Chrome on Android, then Add to Home screen.

## Note
Data lives on one device only. Never commit backups or trainee data.
