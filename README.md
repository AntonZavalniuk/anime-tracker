<div align="center">

# 🌸 AniTracker ⛩️

### *Your personal anime log, powered by sakura petals and questionable sleep schedules*

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Prisma](https://img.shields.io/badge/Prisma-8-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io)
[![Shikimori](https://img.shields.io/badge/Shikimori-Powered-ff6b6b?style=for-the-badge)](https://shikimori.io)

*"A true otaku doesn't lose their progress — they track it."*

</div>

---

## ⚡ What is this?

You binged 40 shows this season and now you can't remember which episode of *that one isekai* you stopped on. **AniTracker** fixes that.

It's a full-stack watchlist for people who treat anime like a spreadsheet problem — because it is one. Search Shikimori, pull in real posters and episode counts, bump your episode counter after every late-night session, and watch your stats badge tick up like a dopamine slot machine.

## 🖼️ A Glimpse Into the Guild Hall

<div align="center">

| ☀️ Light — sakura skies | 🌙 Dark — torii nights |
|---|---|
| ![Light theme](docs/screenshots/light-theme.png) | ![Dark theme](docs/screenshots/dark-theme.png) |

</div>

## 🎴 Features

- 🔍 **Shikimori auto-search** — adding an anime starts with a search: pick a result and the title, original name, poster, season and episode count fill themselves in. Prefer typing? "Enter manually" is one click away.
- 🌓 **Day & night mode** — a hand-painted sky for both themes (sakura skies by day, moonlit mountains and a torii gate by night), because your eyes deserve aesthetics at 3am too. Press `D` to switch.
- 🗂️ **Seasons in one row** — every season of a show (same title) is a single row or card with a season picker (`S3 ▾`) that switches the episode counter between seasons. Tabs: **All** and **Watching**.
- 📺 **Episode tracking** — one click to bump your progress; a tiny spinner → ✓ on the counter tells you it's saved. Hit the last episode and it offers to mark the show `COMPLETED`.
- 🔗 **Filters that live in the URL** — status, search and sort (`?status=ALL&q=frieren&sort=updated`) survive reloads, work with back/forward and can be shared as a link.
- ↕️ **Sorting** — alphabetical, or recently updated first (the show you just watched jumps to the top).
- 📊 **Table & grid views** — spreadsheet-brain mode or poster-wall mode, your choice.
- 📝 **Short notes** — jot down what to remember about a show ("great OST", "continue from the manga"); the note is shown under the title and is searchable.
- 📲 **Installable (PWA)** — add AniTracker to your phone's home screen and open it like an app.
- 🖼️ **Poster sync** — one button finds official Shikimori posters for everything in your list that doesn't have one yet.
- 📦 **Export / import** — back up your list as JSON, CSV or Excel and bring it back (duplicates are skipped or overwritten, your call).
- 🔐 **Real auth** — bcrypt-hashed passwords, signed sessions, a limit on failed logins, "log out other devices" (also after a password change), account deletion, every list strictly private to its owner.
- 📱 **Phone-friendly** — compact toolbar, keyboard shortcuts (`/`, `⌘K` / `Ctrl K`) and screen-reader labels.

## 🛠️ Tech Stack

| Layer | Tech |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router, Server Actions, Route Handlers, Cache Components, React Compiler) |
| UI | React 19 · Tailwind CSS 4 · Base UI + shadcn-style components · lucide-react · sonner |
| Forms | react-hook-form + zod |
| Database | PostgreSQL via Prisma ORM 8 |
| Auth | bcrypt + jose (signed sessions) |
| Data source | [Shikimori API](https://shikimori.io/api/doc) 🎌 |
| Import / export | [SheetJS](https://sheetjs.com) |
| Quality | TypeScript · ESLint · Vitest · GitHub Actions |

## 🚀 Quest Start (Getting Started)

### 1. Summon the dependencies

```bash
pnpm install
```

### 2. Prepare your database scroll

Copy the env template and fill in your secrets:

```bash
cp .env.example .env
```

```env
DATABASE_URL="postgresql://user:password@localhost:5432/mydb"
SESSION_SECRET="your-session-secret"
```

### 3. Shape the database

Point `DATABASE_URL` at a local Postgres and let Prisma create the tables from the contract:

```bash
pnpm prisma db update
```

### 4. Open the gate

```bash
pnpm dev
```

Then head to [http://localhost:3000](http://localhost:3000) and begin your adventure. ⛩️

## 📜 Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Fires up the dev server |
| `pnpm build` | Forges a production build |
| `pnpm start` | Runs the forged build |
| `pnpm lint` | Summons ESLint to judge your code |
| `pnpm test` | Runs the Vitest unit tests |
| `pnpm contract:emit` | Regenerates `contract.json` / `contract.d.ts` from `contract.prisma` |
| `pnpm prisma db update --dry-run` | Shows the SQL a schema change would run, without running it |
| `pnpm prisma db update` | Applies the contract to the database in `DATABASE_URL` |

## 🏯 Project Structure

```
src/
├── app/                 # Routes — (auth), (protected), api/anime (GET list + counts)
├── actions/             # Server actions: mutations only (anime, auth, shikimori, table-settings)
├── data/                # Server-only reads (list pages, counts, table settings)
├── components/          # UI; ui/ holds the shared primitives (button, dialog, segmented control)
├── context/             # AnimeProvider (wires the hooks) and the contexts it publishes
├── hooks/               # List loader, mutations, URL filters, table settings, debounced episode saves
├── constants/           # Statuses, sorts, page size, defaults
├── types/               # Shared TypeScript types
├── lib/                 # Session, DAL, API client, URL state, season grouping, login throttle, mappers, Shikimori matching…
├── prisma/              # DB contract & client
├── validation-schemas/  # zod schemas for forms and server actions
└── proxy.ts             # Auth redirects + forwards list filters to the layout
```

Tests live next to the code they cover (`*.test.ts`).

## 🧭 How It Works

- **Reads** go through `GET /api/anime` and `/api/anime/counts`. Server actions are dispatched one at a time, so keeping reads out of them means scrolling never waits behind a save.
- **Writes** are server actions validated with zod. Expected failures (duplicates, invalid input, Shikimori rate limits) come back as `{ ok: false, error }` values, so their messages survive production builds.
- **The UI is optimistic** — adds, edits and deletes show up instantly and roll back if the server says no. Episode clicks are debounced per anime and saved once you stop clicking.
- **Seasons are grouped on the server**: a page is 25 anime, each with all its seasons, so a show never splits across pages. Tab counters count shows, not seasons.
- **Reads are cached per user** (`use cache` + tags) and expired by the actions that change the data.
- **Filters live in the URL**; the proxy forwards them to the protected layout, which renders the matching first page on the server.
- Each anime is unique per user by **title + season**, so everyone keeps their own list.

## 🗄️ Changing the Database

1. Edit `src/prisma/contract.prisma`.
2. `pnpm contract:emit` to regenerate the typed contract.
3. `pnpm prisma db update --dry-run` and read the SQL.
4. `pnpm prisma db update` to apply it, then commit `migrations/app/refs/db.json` and the new snapshot in `migrations/snapshots/`.

⚠️ `DATABASE_URL` decides *which* database you change — double-check it before step 4.

## ✅ Tests & CI

`pnpm test` runs the Vitest suite (URL state, validation, mappers, Shikimori title matching and more). Every pull request runs typecheck, lint, tests and a production build in GitHub Actions; the build only needs placeholder `DATABASE_URL` / `SESSION_SECRET` values, so no real secrets are involved.

## 🌙 A Note from the Background Art

Yes, the background actually changes between light and dark mode. Yes, there's a torii gate. No, you're not legally required to binge-watch anything while this app is open — but we won't judge if you do.

---

<div align="center">

**Made with ❤️, caffeine, and a slightly unhealthy anime backlog**

*ここにあなたのアニメリストがあります — track responsibly* 🍥

</div>
