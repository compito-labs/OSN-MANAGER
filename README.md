# OSN MANAGER

**Olympic Sports Nedroma** — sports academy management PWA (Arabic-first, RTL, French-ready).

> **Data is stored locally on ONE device** (IndexedDB in the browser). It does **not** sync between devices or users.
> Multi-user cloud sync (Supabase) is a planned future milestone and is **not implemented**.

## Features (V1)
Dashboard · trainees (photo, auto registration number, search/filters, archive) · categories U09/U11/U13 + season settings · attendance (present/absent/late/excused, no duplicates, history) · monthly subscriptions (configurable prices, partial payments, balances, renewal, history, expiry) · printable membership cards with QR (single + bulk PDF) · reports (trainees, attendance, payments, outstanding; CSV for Excel; PDF via print) · JSON backup/restore · light/dark · installable PWA with offline shell and update prompt.

## Run
Requires Node 20+.
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ locally
```

## Test
```bash
npm run typecheck
npm run selftest                      # pure logic (billing, validation, backup parsing)
npx playwright install chromium       # once
npm run test:browser                  # real IndexedDB in headless Chromium, incl. v1 -> v2 migration
```

## Install on Android
Host `dist/` on any **HTTPS** static host, open it in Chrome, then menu → *Install app* (or Settings → *Install* inside the app).

## Deploy
`dist/` is fully static and uses relative paths (`base: './'`) and hash routing, so it works on Netlify, Cloudflare Pages, GitHub Pages (any sub-path) or any web server without rewrite rules.

## Privacy
The app stores children's personal data. Backups (`osn-backup-*.json`) contain everything including photos: keep them private and never commit them (they are git-ignored).

See `DEVELOPMENT_STATUS.md` for exact status and limitations.
