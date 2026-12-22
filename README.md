# PLANNAR

Your whole life on one calm dashboard. A personal planner built for people who need to **lock in**.

No payments. No subscriptions. No AI. Free for personal use.

## Stack
- React 18 + TypeScript
- Vite
- Tailwind CSS + CSS variables for dynamic theming
- Supabase (Auth + PostgreSQL)
- Zustand (UI state)
- Lucide React (icons)
- React Router

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Supabase
Create a project at [Supabase](https://app.supabase.com/).
Enable **Authentication → Email/Password** and the **Database**.

Copy `.env.example` to `.env` and fill in your config values:
```bash
cp .env.example .env
```
You'll need:
- `VITE_SUPABASE_URL` — from Project Settings → API
- `VITE_SUPABASE_ANON_KEY` — from Project Settings → API

### 3. Database tables (one-time)
Open `supabase/schema.sql` in this repo, copy its contents into the Supabase **SQL Editor** and run it.

The script is idempotent (safe to re-run). It creates every table the app uses, enables Row Level Security with owner-only policies (`auth.uid() = user_id`) and adds indexes:

| Table | Used by |
| --- | --- |
| `tasks` | To-do widget, Quick Capture |
| `goals` | Goals widget + Goals page |
| `schedule_blocks` | Today's schedule widget |
| `books` | Reading widget + Library page |
| `habits` | Habit streaks widget + Habits page |
| `journal_entries` | Journal page, Quick Capture |
| `expenses` | Expenses page, Quick Capture |
| `exercise_logs` | Exercise page (logged sessions) |
| `user_profiles` | Exercise page (optional cloud sync of height / weight / age) |

The publishable/anon key cannot run DDL, so this step has to be done in the SQL Editor.
If a table is missing, the related module shows a friendly "One-time database setup needed" notice instead of crashing, and exercise body stats fall back to this device's `localStorage`.

### 4. Run
```bash
npm run dev
```

Open http://localhost:5173

## Modules
The desktop sidebar is an icon rail (hover for labels, including on short laptop screens); on mobile it becomes a floating bottom dock. Every module is one tap away from anywhere.

- **Dashboard** — greeting, Quick Capture bar, today's tasks, today's schedule, habit streaks, goals and reading, all on one screen. Focus mode hides everything except today.
- **Goals** (`/goals`) — add goals, nudge progress, change status, delete.
- **Habits** (`/habits`) — daily log with streaks, reset/delete a habit's streaks.
- **Exercise** (`/exercise`) — a library of 40 exercises in five goal categories:
  - Mind shaping, Burn fat, Body shaping, Stay focused, Stay breathable
  - 8 moves per category with how-to cues, why it helps, intensity, equipment and MET value
  - Session-length picker (5 / 10 / 15 / 20 / 30 min); estimated calories update for every card
  - Minimal body profile: height (cm), weight (kg), optional age → BMI, healthy weight range and personalised calorie estimates. Saved on device immediately and synced to `user_profiles` when the table exists
  - Session log grouped into Today / Earlier; log and delete sessions
- **Expenses** (`/expenses`) — add expenses (title, amount in ₦, category, date), see this-month / today / entry-count tiles, day-grouped spending with subtotals, delete any row.
- **Journal** (`/journal`) — date, optional 1–5 emoji mood and free-text entry; entries grouped by day, delete any entry.
- **Library** (`/library`) — book tracker with pages read / total pages, inline progress editing, auto-completion and delete.
- **Settings** — themes (with live animated backdrop), background-motion toggle, colours and account.

### Quick Capture
Type anything into Quick Capture and press **Capture** (or Enter) to file it under the selected chip: To-do, Goal, Journal, Book or Expense. Captures persist to Supabase and the matching widget refreshes immediately.

Clicking a chip without text is a shortcut: Goal, To-do and Book scroll the dashboard to that section (and flash it); Journal and Expense open their pages. Clicking a chip while text is typed files the capture first and then takes you there. Expense captures parse an amount out of the text (e.g. `Lunch 12.50` → title "Lunch", ₦12.50) and Book captures parse `Title by Author`.

### Deleting things
Everything you create can be deleted: tasks (including completed ones), schedule blocks, goals, books, habit streaks (reset), exercise sessions, expenses and journal entries. Each delete asks for confirmation first.

### Exercise data
Exercises were curated from public references: the 2024 Adult Compendium of Physical Activities (MET values, pacompendium.com), Harvard Health Publishing exercise guides and standard MET references. Breathwork drills are deliberately assigned conservative 1.5–2.0 METs and the UI notes their calorie burn is minimal. Calories use the standard estimate:

```
kcal = MET × 3.5 × body weight (kg) ÷ 200 × minutes
```

with a 65 kg baseline until you save your weight. BMI is a rough screening number, not medical advice.

## Features
- Dashboard with all widgets visible at once
- Quick Capture that files into the right module and jumps to it
- Click-through links from widgets to their full pages
- Time-blocked schedule, daily to-do list with priorities, goals with progress bars
- Book tracker with inline editing, habit streaks, exercise library with session logging, expenses, journal
- Full colour customisation via 8 theme variables, with presets (Paper, Slate, Sage, Dune, Night, Sakura, Neon, Forest, Lavender)
- Each preset has its own live backdrop: Sakura petals drifting down, Cyber code rain, Night stars + moon + shooting stars, Forest leaves + fireflies + sun rays, Lavender dream bubbles + sparkles, Dune blowing sand, Sage leaves, Slate blueprint grid, Paper dust motes. Cards become lightly frosted on desktop so the scene shows through. Toggle it off under Settings → Colors → Background motion (persisted), and it pauses automatically for `prefers-reduced-motion`.
- Layered 3D UI on cards, buttons, inputs, navigation and lists
- Supabase sync across devices with graceful handling of missing tables
- No payments, no subscriptions, no AI

## Deployment
```bash
npm run build
# Deploy to Vercel, Netlify, or Supabase Hosting
```

## License
MIT — free for personal use.
