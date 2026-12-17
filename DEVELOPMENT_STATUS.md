# OSN MANAGER — Development status

Branch: `dev`. V1 is NOT complete. Build has NOT been run or tested.

## Written
- Trainees: add, edit, archive/restore, photo, search, category filter, auto number
- Attendance: 4 statuses, one record per trainee per date, per-trainee history
- Dashboard: trainee, category and today's attendance counts
- IndexedDB, JSON backup/restore
- PWA: manifest, service worker, SVG icon, update prompt
- Arabic RTL, light/dark

## Not implemented
- Category management and seasons
- Subscriptions, payments, balances, renewals, revenue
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
