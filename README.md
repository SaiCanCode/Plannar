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
- **Habits** (`/habits`) — daily log with streaks; create your own habits (e.g. "Morning walk"), reset/delete a habit's streaks.
- **Exercise** (`/exercise`) — a library of 40 exercises in five goal categories:
  - Mind shaping, Burn fat, Body shaping, Stay focused, Stay breathable
  - 8 moves per category with how-to cues, why it helps, intensity, equipment and MET value
  - Session-length picker (5 / 10 / 15 / 20 / 30 min); estimated calories update for every card
  - Minimal body profile: height (cm), weight (kg), optional age → BMI, healthy weight range and personalised calorie estimates. Saved on device immediately and synced to `user_profiles` when the table exists
  - Session log grouped into Today / Earlier; log and delete sessions
- **Expenses** (`/expenses`) — add expenses (title, amount in ₦, category, date), see this-month / today / entry-count tiles, day-grouped spending with subtotals, delete any row.
- **Journal** (`/journal`) — date, optional 1–5 emoji mood and free-text entry; entries grouped by day, delete any entry.
- **Library** (`/library`) — book tracker with pages read / total pages, inline progress editing, auto-completion and delete.
- **Reader** (`/read/:bookId`) — in-app ebook reader with reading focus mode.
- **Calendar** (`/calendar`) — monthly view; add/edit/delete time blocks days ahead.
- **Settings** — themes (with live animated backdrop), background-motion toggle, theme sounds, reminders & notifications, Google Calendar, colours and account.

### Habits you create yourself
The streaks card ships with Deep work, Water, Sleep 7h+ and Journal — and you can add your own: type a name (e.g. *Morning walk*) in the **New habit name** box and press **Add habit**. Custom habits behave exactly like the built-ins: log them daily, build a streak, reset or delete them (with confirmation). No schema changes are needed — the name is stored inside the existing `kind` column as `custom:<urlencoded name>`, so habits sync across devices like everything else. Each custom habit gets an icon derived from its name.

### Ebook reading + reading focus mode
Attach an ebook file (EPUB, PDF, plain text or Markdown) to any book in the Library — when you add a book, pick a file and PLANNAR fills in the title, author and page estimate from it when the fields are empty; you can also attach or replace a file later from the edit panel.

- **Files stay private on this device.** EPUB/PDF/TXT/MD bytes live in IndexedDB (`plannar-reader`), never in localStorage or your database; deleting a book deletes its file, reading progress and focus sessions.
- **Read inside PLANNAR** at `/read/:bookId`: paginated EPUB with table of contents + resume where you left off, PDF with page navigation, flowing text for TXT/MD. Typography is fully adjustable (page colour: paper / sepia / night / black, font size, line height, serif/sans, column width) and saved locally.
- **Reading focus mode** opens automatically: pick a duration (15/25/30/45/60 or custom 1–240 min), optional ambient sound with volume (rain, forest, café, warm pad, lo-fi — all synthesised live), and exactly what to hide (toolbar, timer, progress bar, page ambience, alerts — muted alerts also guard against accidental tab closes, and the screen can stay awake / go fullscreen). Zero in-app pop-ups while a session runs; only a small HUD pill with the remaining time and an End focus button.
- **When the session ends** you get a summary — "Time's up — you've worked hard. You read about 40 pages in 30 minutes." — with the option to keep reading or take a break. Sessions are stored locally; reading progress syncs to your `books` row.

### Calendar
Plannar now has a monthly calendar at `/calendar`. Click any day to add, edit, or delete a time block — days in advance if you like. Blocks you add appear in Today's schedule on that day, and each block gets a reminder 10 minutes before it starts (if reminders are enabled).

### Google Calendar sync
In Settings → Google Calendar, connect your Google account to pull events from the last 30 days and next 30 days into Plannar, and push new Plannar blocks to Google Calendar so they show up on your phone and other apps. Auto-send can be turned on so every new block is created on Google Calendar automatically. The access token stays in this browser and is never shared.

### Reminders & notifications
Opt-in pop-up reminders (Settings → Reminders & notifications) fire 10 minutes before tasks with a due time and time blocks, even when the tab is hidden. Install PLANNAR as a PWA for the best experience. Everything is synthesised / computed locally — no push server.

### Forgot password
If you lose access to your account, go to the sign-in page and click **Forgot password?** to receive a reset link by email. The link takes you to a page where you can choose a new password. Reset emails are sent through Supabase Auth; PLANNAR never stores or sees your password.

<<<<<<< HEAD
=======
Already signed in and want to change it? Go to **Settings → Account → Reset password**, confirm your current password, then choose a new one. Both screens work on phone, desktop and the installed Android app; password fields have a show/hide eye toggle.


>>>>>>> 1785403 (fix: Haptic feedback on Android, Google Calendar, Toasts and APK messages.)
### Install on your phone (PWA)
PLANNAR is a full installable PWA: web manifest, generated app icons (192 / 512 / maskable), a service worker that caches the app shell for offline use, and long-press app shortcuts (Today, Habits, Calendar, Library).

- **Android (Chrome):** open PLANNAR → menu ⋮ → **Install app** (or Settings → Account → **Install app** for the one-tap prompt).
- **iPhone (Safari):** open PLANNAR → **Share** → **Add to Home Screen**.
- **Desktop:** the install icon appears in the address bar, or use Settings → Account.

Installed, PLANNAR opens full screen with its own icon in your app drawer, the theme-status bar, and an offline shell — the app itself still loads whenever you open it, your data syncs to Supabase whenever you're online, and your ebooks stay in IndexedDB on the device.

The one-tap install prompt (and the service worker) need a **secure context**: `localhost`, or your deployed HTTPS URL (Vercel / Netlify / Render / Supabase Hosting — `npm run build` ships everything to `dist/`). Over plain-HTTP LAN addresses Chrome skips the service worker; the manual "Add to Home screen" shortcut still works.

### Native app (Capacitor)
The same web build is wrapped with **Capacitor 9** as a native app, with Android and iOS projects checked in under `android/` and `ios/`. There is no second codebase: Vite builds `dist/`, and `cap sync` copies it into the native shells.

```bash
npm run android:apk    # build + sync + debug APK -> ./PLANNAR-<version>-android-debug.apk (version from ./VERSION)
npm run android:open   # build + sync + open Android Studio (press Run)
npm run ios:open       # build + sync + open Xcode (macOS only)
npm run cap:assets     # regenerate launcher icons + splash screens from assets/
```

- **Send to an Android phone:** bump `VERSION` (e.g. `1.0.05`), run `npm run android:apk`, transfer `PLANNAR-<version>-android-debug.apk` to the phone and open it (allow "Install unknown apps" once), or plug the phone in with USB debugging and run `adb install PLANNAR-<version>-android-debug.apk`. The version is wired into Android's `versionName` and `versionCode` so a new APK upgrades in place.
- **Requirements:** a JDK 21+ (Capacitor 9 compiles with Java 21 — `scripts/build-apk.cjs` looks for `JAVA_HOME`, else `~/.jdks/temurin-21`) and the Android SDK (`ANDROID_HOME` or `android/local.properties` pointing at your SDK). Android Studio bundles both.
- **iPhone:** iOS builds need macOS + Xcode; run `npm run ios:open` on a Mac and press Run.
- **Native polish:** adaptive launcher icon and light/dark splash screens generated from `assets/` (same brand tile as the PWA icons), the status bar switches its icon colour with the light/dark theme, and content is padded clear of the status bar, notch and gesture bar using `env(safe-area-inset-*)`. The service worker is skipped inside the native shell (assets are bundled), and Settings → Account automatically shows the installed state instead of the install instructions.
- **Release builds:** the debug APK is signed with the standard debug key and installs directly. For Play Store / distribution, open the project with `npm run android:open` and use Android Studio's *Generate Signed App Bundle / APK*.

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
- Book tracker with inline editing, habit streaks (built-in **and your own custom habits**), exercise library with session logging, expenses, journal
- **In-app ebook reader** for EPUB / PDF / TXT / MD with focus sessions, ambient sound and progress sync (files stay on-device in IndexedDB)
- Full colour customisation via 8 theme variables, with presets (Paper, Slate, Sage, Dune, Night, Sakura, Neon, Forest, Lavender)
- Each preset has its own live backdrop: Sakura petals drifting down, Cyber code rain, Night stars + moon + shooting stars, Forest leaves + fireflies + sun rays, Lavender dream bubbles + sparkles, Dune blowing sand, Sage leaves, Slate blueprint grid, Paper dust motes. Cards become lightly frosted on desktop so the scene shows through. Toggle it off under Settings → Colors → Background motion (persisted), and it pauses automatically for `prefers-reduced-motion`.
- Layered 3D UI on cards, buttons, inputs, navigation and lists
- Per-theme sounds: Dune's desert ambience plays while its theme is active (synthesised live, opt-out in Settings, paused during reading focus)
- **Installable PWA** — manifest, generated icons, offline app shell via service worker, home-screen shortcuts, one-tap install (Settings → Account)
- Phone vs desktop is a real device check: phones get the rotary speed-dial FAB, tablets/laptops get the icon rail
- Supabase sync across devices with graceful handling of missing tables
- No payments, no subscriptions, no AI

## Deployment
```bash
npm run build
# Deploy dist/ to Vercel, Netlify, Render, or Supabase Hosting
```

Every build ships the installable PWA — `dist/` contains the manifest, service
worker (cache version stamped with the build time) and app icons. Serve it over
HTTPS and the one-tap install prompt appears on phones and desktops. The same
`dist/` is what Capacitor packages into the Android / iOS apps (see above).

## License
MIT — free for personal use.
