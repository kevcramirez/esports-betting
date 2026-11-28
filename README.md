# Two-Player Esports Match & Betting Tracker

A private, real-time **React SPA** for exactly **two users** to manage League of
Legends esports series (e.g. LCK), alternate first-pick privileges, record team
selections and per-game results, and track accumulated betting wins/losses.

Built with **React + Vite (JavaScript)** + **Tailwind CSS** + **Supabase**
(Postgres, Auth, Realtime). Deploys free on **GitHub Pages** + **Supabase Free Tier**.

---

## Features

- Shared match list synced in real time between both players.
- **Atomic first-pick rotation** persisted in Postgres (never derived from UI order).
- Team selection: first picker chooses, second player auto-gets the other team.
- Per-match betting config (series format, bet per game, payout multiplier).
- Per-game results with auto series completion, correction, and void/refund.
- Live financial totals (wagered / payout / net) per game and per series.
- Upcoming vs Done (Completed / Archived) with restore — no data loss.
- Dashboard + Statistics with head-to-head comparison and filters.
- Row Level Security on every table; only the two predefined accounts.

## Tech & state rules

- **State management: `useReducer` only** (Context + `useReducer` for global state,
  `useReducer` for local UI state). **No `useState`, no Redux/Zustand.**
- All Supabase I/O lives in `src/services/*`; reducers are pure.
- Supabase is the single source of truth; React state mirrors it.
- `HashRouter` for GitHub Pages compatibility.

## Project structure

```
src/
  components/   Navbar, MatchCard, MatchList, MatchForm, GameCard,
                TeamSelection, PlayerStats, DashboardCard, ProtectedRoute
  context/      AppContext.jsx        (Context + useReducer provider)
  reducers/     appReducer.js, initialState.js, actions.js
  pages/        Login, Dashboard, UpcomingMatches, DoneMatches,
                MatchDetails, Statistics, Settings
  services/     supabase, authService, matchService, selectionService,
                gameService, statisticsService
  utils/        bettingCalculations, seriesCalculations, formatCurrency
  App.jsx, main.jsx
supabase-schema.sql   (tables, functions, RLS, realtime)
.github/workflows/    deploy.yml (GitHub Pages)
```

## 1. Create the Supabase project

1. Create a project at <https://supabase.com> (Free tier).
2. **SQL Editor** → run the entire contents of `supabase-schema.sql`.
   This creates tables, atomic functions, RLS policies and enables Realtime.
3. **Authentication → Users → Add user** twice (email + password) for the two
   players. Public registration stays disabled. A trigger auto-creates the
   matching `players` row (display name taken from `display_name` metadata or
   the email prefix).
4. **Authentication → Providers**: ensure the **Email** provider is enabled.
5. **Settings → API**: copy the **Project URL** and the **anon / publishable**
   key. **Never** use the `service_role` (secret) key in the frontend.

## 2. Configure environment

Copy `.env.example` to `.env` and fill in:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
# Optional, for a GitHub Pages project site:
# VITE_BASE=/your-repo/
```

`.env` is git-ignored. Never commit secrets.

## 3. Run locally

```bash
npm install
npm run dev
```

Open the printed URL, sign in with one of the two accounts. Open a second
browser/incognito and sign in with the other account to see realtime sync.

## 4. Deploy to GitHub Pages (free)

1. Push this repo to GitHub (branch `main`).
2. Repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Add repository **Secrets** (Settings → Secrets and variables → Actions):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. The included workflow (`.github/workflows/deploy.yml`) builds and publishes
   `dist/` on every push to `main`. It sets `VITE_BASE=/<repo>/` automatically.
5. Your app is served at `https://<user>.github.io/<repo>/`.

> Using a custom domain or a `user.github.io` root page? Set `VITE_BASE=/` in the
> workflow (or add a `VITE_BASE` repo variable).

## Scripts

| Command             | Description                     |
| ------------------- | ------------------------------- |
| `npm run dev`       | Dev server                      |
| `npm run build`     | Production build to `dist/`     |
| `npm run preview`   | Preview the production build    |
| `npm run lint`      | Lint (oxlint)                   |

## How the critical logic works

- **First-pick rotation** — `create_match()` locks the singleton
  `rotation_settings` row `FOR UPDATE`, reads the next first picker, inserts the
  match + its games, flips the cursor to the other player, and commits. Concurrent
  creates serialise on that lock, so assignments are always unique. Archiving,
  restoring and editing never touch the stored assignment.
- **Team selection** — `set_selection()` stores the first picker's team and
  auto-assigns the opposite team to the other player (unique per player/match).
  Only the first picker may make the *initial* pick; changes are allowed until the
  first game is settled (betting locked).
- **Settlement** — `record_game_result()` settles one game, writes one
  `game_settlements` row per player (stake, payout, net), and completes the series
  when a team reaches the required wins. Unsettled/voided games are never counted;
  `correct_game_result()` and `void_game()` re-settle cleanly (no double counting).
- **Statistics** are always derived on the client from `game_settlements`
  (`utils/bettingCalculations.js`) — never stored, so they can't drift.
- **Realtime** — a single channel subscribes to all mutation tables and triggers a
  debounced authoritative refetch.

## Security notes

- RLS enabled on every table; only the two `players` can read.
- All writes go through `SECURITY DEFINER` functions that verify the caller is a
  player, so the rotation/settlement invariants can't be bypassed from the client.
- Only the anon/publishable key is ever shipped to the browser.