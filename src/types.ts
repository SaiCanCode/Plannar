export type UserRole = "free" | "lifetime";

export interface PLUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  theme: string;
  accentColor: string;
  role: UserRole;
  createdAt: any;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  dueDate: string | null; // YYYY-MM-DD
  dueTime: string | null; // HH:MM
  completed: boolean;
  completedAt: string | null;
  priority: "low" | "medium" | "high";
  category: string;
  goalId: string | null;
  order: number;
  createdAt: any;
  updatedAt: any;
}

export interface Goal {
  id: string;
  userId: string;
  title: string;
  description: string;
  targetDate: string | null;
  progress: number; // 0-100
  status: "active" | "paused" | "completed";
  order: number;
  createdAt: any;
  updatedAt: any;
}

export interface ScheduleBlock {
  id: string;
  userId: string;
  title: string;
  start: any; // Firestore timestamp
  end: any;
  color: string;
  allDay: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface Book {
  id: string;
  userId: string;
  title: string;
  author: string;
  coverUrl: string | null;
  totalPages: number | null;
  pagesRead: number;
  status: "reading" | "completed" | "paused";
  createdAt: any;
  updatedAt: any;
}

export interface Habit {
  id: string;
  userId: string;
  /** Built-ins use "focus" | "water" | "sleep" | "journal"; user-created habits store "custom:<urlencoded name>". */
  kind: string;
  count: number;
  streak: number;
  savedDays: number;
  lastDate: string | null;
  createdAt: any;
  updatedAt: any;
}

export interface JournalEntry {
  id: string;
  userId: string;
  entryDate: string; // YYYY-MM-DD
  content: string;
  mood: number | null; // 1-5
  sleepHours: number | null;
  waterGlasses: number | null;
  createdAt: any;
  updatedAt: any;
}

export interface CaptureEntry {
  id: string;
  userId: string;
  rawText: string;
  kind: "task" | "goal" | "journal" | "book" | "expense";
  moduleId: string | null;
  createdAt: any;
}

export interface Expense {
  id: string;
  userId: string;
  title: string;
  amount: number;
  category: string;
  spentAt: string; // YYYY-MM-DD
  createdAt: any;
  updatedAt: any;
}

export interface ExerciseLog {
  id: string;
  userId: string;
  exerciseId: string;
  exerciseName: string;
  category: string;
  durationMin: number;
  calories: number;
  loggedAt: any;
  createdAt: any;
}

export interface BodyStats {
  heightCm: number | null;
  weightKg: number | null;
  age: number | null;
}
