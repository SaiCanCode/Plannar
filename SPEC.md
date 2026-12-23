# PLANNAR — Product Specification

**Project:** PLANNAR (stylized P·L·A·N·N·A·R)  
**Stack:** React + TypeScript, Supabase (Auth, Database, Realtime), Tailwind CSS, Vite  
**Design:** Aesthetic dashboard — everything visible at once, fully color-customizable, character/anime-themed  
**Status:** v1.1 — Build phase (personal use, no payments)

---

## 1. Product Vision

PLANNAR is a personal operating system for people who need to **lock in**.  
If you don't see it, you don't do it. So PLANNAR puts your whole day on one screen:

- Your schedule (time-blocked, hour by hour)
- Your to-do list (checkable, daily reset)
- Your 9 goals (progress bars, always visible)
- Your books (reading tracker, ribbon progress)
- Your habits & streaks (water, sleep, journal, focus)
- Quick capture (dump thoughts, auto-file)

**No payments. No subscriptions. No AI. No checkout.** It's yours, free, personal.

---

## 2. Core Philosophy

| Principle | What it means for PLANNAR |
|-----------|--------------------------|
| **Dashboard-first** | Login → see everything. No digging. |
| **Force the lock-in** | Big, unmissable time blocks. "5 hours now" is a first-class citizen. |
| **Daily reset** | To-dos refresh every day. Yesterday doesn't clutter today. |
| **Visible goals** | Your 9 goals are always on screen, with progress. |
| **Fully color-customizable** | Every color on screen is yours to change — background, surface, text, accents, borders, widgets. |
| **Character / anime theming** | Bring your favorite character vibes into the UI — character-inspired palettes, avatars, mood accents. |
| **Offline-first** | Works without internet. Syncs when you're back online. |

---

## 3. Feature Modules (MVP)

### 3.1 Dashboard (Home)
Single screen, grid layout:
- **Today's date + greeting** ("Good morning, lock in.")
- **Quick capture** — type anything, it files to task/goal/journal/expense
- **Today's Schedule** — time-blocked rows (e.g., 9am–2pm deep work)
- **To-Do List** — checkable items, daily reset at midnight
- **9 Goals** — each with title, target, progress bar (0–100%)
- **Book Tracker** — current book, pages read, ribbon visualization
- **Habit Streaks** — water, sleep, journal, focus; fire emoji streaks

### 3.2 Schedule / Time-Blocking
- Add blocks: title, start time, end time, color
- Drag/resize (desktop), tap to edit (mobile)
- "Focus mode" — highlight one block, hide the rest

### 3.3 To-Do List
- Title, optional time, priority (low/med/high), category
- Check to complete → strikes through, moves to "Done" section
- Daily reset: incomplete tasks can carry forward or be dismissed

### 3.4 Goals (Your 9 Things)
- 9 goal slots (user-defined)
- Each: title, description, target date, progress % (manual or task-linked)
- Visual progress ring or bar
- "Goal of the day" spotlight

### 3.5 Book Tracker
- Current book: title, author, cover image (upload or URL)
- Pages read / total pages → ribbon fills visually
- Log pages per day
- Completed books gallery

### 3.6 Habits & Streaks
- Habits: water (glasses), sleep (hours), journal (entry), focus (deep work blocks)
- Streak counter with "saved day" buffer (missed day doesn't kill streak if you have buffer)
- Fire emoji 🔥 on active streak

### 3.7 Quick Capture
- Global input: "What's on your mind?"
- Auto-suggests routing: task / goal / journal / book note / expense
- One-tap filing

### 3.8 Auth & Sync
- Firebase Auth (email/password)
- Firestore: all data scoped to `userId`
- Offline: Firestore persistence + local queue
- Sync on reconnect

### 3.9 Theme & Character Customization (Core)
- **Full color palette editor:** background, surface, primary text, secondary text, accent, border, success, danger
- **Preset themes:** Paper, Slate, Sage, Dune, Night + anime-inspired character palettes
- **Character mode:** Pick a character vibe → auto-applies matching colors + optional avatar/badge
- **Custom accent color:** single color picker applied to buttons, active states, progress bars
- **Persisted:** Theme saved to localStorage + synced to Firestore

---

## 4. Data Model (Firestore)

### users
```
{ uid, email, displayName, photoURL, theme, colors (JSON), characterId, avatarUrl, createdAt }
```

### colors (user theme override)
```
{
  background: string (hex),
  surface: string (hex),
  textPrimary: string (hex),
  textSecondary: string (hex),
  accent: string (hex),
  accentHover: string (hex),
  border: string (hex),
  success: string (hex),
  danger: string (hex)
}
```

### tasks
```
{ id, userId, title, dueDate, dueTime, completed, completedAt, priority, category, goalId, order, createdAt, updatedAt }
```

### goals
```
{ id, userId, title, description, targetDate, progress (0-100), status (active/paused/completed), order, createdAt, updatedAt }
```

### schedule_blocks
```
{ id, userId, title, start (timestamp), end (timestamp), color, allDay, createdAt, updatedAt }
```

### books
```
{ id, userId, title, author, coverUrl, totalPages, pagesRead, status (reading/completed/paused), createdAt, updatedAt }
```

### habits
```
{ id, userId, kind (water/sleep/journal/focus), count, streak, savedDays, lastDate, createdAt, updatedAt }
```

### journal_entries
```
{ id, userId, entryDate (unique), content, mood (1-5), sleepHours, waterGlasses, createdAt, updatedAt }
```

---

## 5. Design System (Fully Customizable)

### CSS Variables (injected from user theme)
`--pl-bg`, `--pl-surface`, `--pl-text`, `--pl-text-muted`, `--pl-accent`, `--pl-accent-hover`, `--pl-border`, `--pl-success`, `--pl-danger`

### Character Palettes (examples)
| Character Vibe | Background | Accent | Text | Feel |
|---------------|------------|--------|------|------|
| Paper | #FAF9F6 | #D97706 | #1A1A1A | Warm calm |
| Slate | #F1F5F9 | #2563EB | #0F172A | Cool focus |
| Night | #0F172A | #38BDF8 | #F8FAFC | Dark moon |
| Sakura | #FFF1F2 | #EC4899 | #881337 | Anime spring |
| Neon | #0B0F19 | #22D3EE | #F0FDF4 | Cyberpunk |
| Forest | #F0FDF4 | #15803D | #14532D | Nature |
| Lavender | #F5F3FF | #7C3AED | #4C1D95 | Dreamy |

---

## 6. Tech Stack

| Layer | Tool |
|-------|------|
| Framework | React 18 + TypeScript |
| Build tool | Vite |
| Styling | Tailwind CSS + CSS variables for dynamic theming |
| Backend | Supabase (Auth, PostgreSQL, Realtime) |
| State | Zustand (lightweight) + Supabase real-time subscriptions |
| Forms | React Hook Form |
| Icons | Lucide React |
| Color picker | Native `<input type="color">` |
| Date | date-fns |
| Deploy | Vercel / Netlify / Supabase Hosting |

---

## 7. Folder Structure

```
plannar/
├── SPEC.md
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
├── index.html
├── .env.example
├── README.md
└── src/
    ├── firebase.ts
    ├── types.ts
    ├── store.ts          # UI store with full theme + character state
    ├── lib/
    │   ├── utils.ts
    │   └── theme.ts      # Theme helpers, character palettes, CSS var injection
    ├── components/
    │   ├── layout/
    │   │   ├── Sidebar.tsx
    │   │   └── DashboardLayout.tsx
    │   ├── widgets/
    │   │   ├── QuickCapture.tsx
    │   │   ├── TodaySchedule.tsx
    │   │   ├── TodoList.tsx
    │   │   ├── GoalsGrid.tsx
    │   │   ├── BookTracker.tsx
    │   │   └── HabitStreaks.tsx
    │   ├── ui/
    │   │   ├── Button.tsx
    │   │   ├── Input.tsx
    │   │   ├── Card.tsx
    │   │   └── Badge.tsx
    │   └── theme/
    │       ├── ColorPicker.tsx
    │       ├── ThemePresets.tsx
    │       └── CharacterPicker.tsx
    ├── pages/
    │   ├── Dashboard.tsx
    │   ├── Login.tsx
    │   ├── Register.tsx
    │   └── Settings.tsx
    ├── hooks/
    │   ├── useAuth.ts
    │   └── useTheme.ts
    └── App.tsx
```

---

## 8. MVP Success Criteria

- [ ] Login/register works
- [ ] Dashboard loads with all widgets visible
- [ ] Add/check off to-do items
- [ ] Create time-blocked schedule entries
- [ ] Set up 9 goals with progress
- [ ] Track one book with pages read
- [ ] Firebase sync across devices (login on phone + laptop)
- [ ] Full color customization (background, surface, text, accent, border)
- [ ] Character/theme presets including anime-inspired palettes
- [ ] Theme persists across sessions

---

## 9. What You Need to Do (Supabase Setup)

1. Go to [Supabase](https://app.supabase.com/)
2. Create project "plannar"
3. Enable Authentication → Email/Password
4. Create database tables (see schema below)
5. Copy your URL and ANON key from Project Settings → API
6. Create `.env` file in project root (copy from `.env.example`)
7. Run `npm install` then `npm run dev`

**Database schema (run in Supabase SQL Editor):**
```sql
create table tasks (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  title text not null,
  due_date date,
  due_time time,
  completed boolean default false,
  completed_at timestamptz,
  priority text default 'medium',
  category text,
  goal_id uuid,
  "order" integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
-- repeat for goals, schedule_blocks, books, habits, journal_entries
alter table tasks enable row level security;
create policy "user owns tasks" on tasks for all using (auth.uid() = user_id);
```

---

## 10. Next Build Step

Start with the **Dashboard page** — the one screen that shows everything. Then add Auth, then Firebase wiring, then the full theme/character customization panel.

---

**Note:** There are no payments, no Stripe, no checkout, no subscription. This is a personal tool for you.