/**
 * Local reader storage (IndexedDB).
 *
 * eBook files never leave the device — they live in IndexedDB so PLANNAR can
 * open them offline and without a Storage bucket. Reading position, progress
 * and finished focus sessions are kept here too; page counts are synced to the
 * normal `books` table so the Library widget stays up to date across devices.
 */

export type EbookFormat = "epub" | "pdf" | "txt" | "md";

export interface BookFileMeta {
  bookId: string;
  name: string;
  format: EbookFormat;
  size: number;
  addedAt: string;
  /** Word-count estimate (EPUB/TXT/MD) or exact page count (PDF). */
  estimatedPages: number | null;
  title?: string | null;
  author?: string | null;
}

export interface StoredBookFile extends BookFileMeta {
  data: ArrayBuffer;
}

export interface ReaderLocation {
  /** EPUB CFI (or href fallback). */
  cfi?: string;
  /** PDF page number (1-based). */
  page?: number;
  /** TXT/MD scroll offset in px. */
  scroll?: number;
}

export interface ReaderProgress {
  bookId: string;
  location: ReaderLocation;
  /** 0..1 overall position in the book. */
  percent: number;
  pagesRead: number;
  totalPages: number | null;
  updatedAt: string;
}

export interface ReadingSessionRecord {
  id: string;
  bookId: string;
  startedAt: string;
  endedAt: string;
  seconds: number;
  minutes: number;
  pagesRead: number;
  percentFrom: number;
  percentTo: number;
  plannedMinutes: number;
  finishedNaturally: boolean;
  sound: string;
}

const DB_NAME = "plannar-reader";
const DB_VERSION = 1;
const STORE_META = "meta";
const STORE_FILES = "files";
const STORE_PROGRESS = "progress";
const STORE_SESSIONS = "sessions";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "bookId" });
      }
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, { keyPath: "bookId" });
      }
      if (!db.objectStoreNames.contains(STORE_PROGRESS)) {
        db.createObjectStore(STORE_PROGRESS, { keyPath: "bookId" });
      }
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        const sessions = db.createObjectStore(STORE_SESSIONS, { keyPath: "id" });
        sessions.createIndex("bookId", "bookId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open reader storage."));
    request.onblocked = () => reject(new Error("Reader storage is blocked by another tab."));
  });
}

async function runTx(
  stores: string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => void
): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    let tx: IDBTransaction;
    try {
      tx = db.transaction(stores, mode);
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Reader storage write failed."));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("Reader storage write was aborted."));
    };
    try {
      work(tx);
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // ignore
      }
      reject(error);
    }
  });
}

async function getOne<T>(store: string, key: IDBValidKey): Promise<T | null> {
  const db = await openDb();
  return new Promise<T | null>((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const request = tx.objectStore(store).get(key);
    request.onsuccess = () => resolve((request.result as T | undefined) ?? null);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

async function getAll<T>(store: string): Promise<T[]> {
  const db = await openDb();
  return new Promise<T[]>((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const request = tx.objectStore(store).getAll();
    request.onsuccess = () => resolve((request.result as T[]) ?? []);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

/* ------------------------------------------------------------------ */
/* Files                                                               */
/* ------------------------------------------------------------------ */

export async function saveBookFile(input: {
  bookId: string;
  name: string;
  format: EbookFormat;
  size: number;
  data: ArrayBuffer;
  estimatedPages?: number | null;
  title?: string | null;
  author?: string | null;
}): Promise<BookFileMeta> {
  const meta: BookFileMeta = {
    bookId: input.bookId,
    name: input.name,
    format: input.format,
    size: input.size,
    addedAt: new Date().toISOString(),
    estimatedPages: input.estimatedPages ?? null,
    title: input.title ?? null,
    author: input.author ?? null,
  };
  await runTx([STORE_META, STORE_FILES], "readwrite", (tx) => {
    tx.objectStore(STORE_META).put(meta);
    tx.objectStore(STORE_FILES).put({ bookId: input.bookId, data: input.data });
  });
  notifyReaderChanged();
  return meta;
}

export async function getBookFile(bookId: string): Promise<StoredBookFile | null> {
  const [meta, file] = await Promise.all([
    getOne<BookFileMeta>(STORE_META, bookId),
    getOne<{ bookId: string; data: ArrayBuffer }>(STORE_FILES, bookId),
  ]);
  if (!meta || !file) return null;
  return { ...meta, data: file.data };
}

/** Metadata for every stored eBook (no file bytes loaded). */
export async function listBookFileMetas(): Promise<Record<string, BookFileMeta>> {
  const metas = await getAll<BookFileMeta>(STORE_META);
  const map: Record<string, BookFileMeta> = {};
  for (const meta of metas) map[meta.bookId] = meta;
  return map;
}

export async function deleteBookFile(bookId: string): Promise<void> {
  await runTx([STORE_META, STORE_FILES], "readwrite", (tx) => {
    tx.objectStore(STORE_META).delete(bookId);
    tx.objectStore(STORE_FILES).delete(bookId);
  });
  notifyReaderChanged();
}

/* ------------------------------------------------------------------ */
/* Progress                                                            */
/* ------------------------------------------------------------------ */

export async function getReaderProgress(bookId: string): Promise<ReaderProgress | null> {
  return getOne<ReaderProgress>(STORE_PROGRESS, bookId);
}

export async function saveReaderProgress(progress: ReaderProgress): Promise<void> {
  await runTx([STORE_PROGRESS], "readwrite", (tx) => {
    tx.objectStore(STORE_PROGRESS).put(progress);
  });
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

export async function addReadingSession(record: ReadingSessionRecord): Promise<void> {
  await runTx([STORE_SESSIONS], "readwrite", (tx) => {
    tx.objectStore(STORE_SESSIONS).put(record);
  });
}

export async function listReadingSessions(bookId: string): Promise<ReadingSessionRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, "readonly");
    const request = tx.objectStore(STORE_SESSIONS).index("bookId").getAll(bookId);
    request.onsuccess = () => {
      const rows = ((request.result as ReadingSessionRecord[]) ?? []).sort((a, b) =>
        b.endedAt.localeCompare(a.endedAt)
      );
      resolve(rows);
    };
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

/* ------------------------------------------------------------------ */
/* Cleanup                                                             */
/* ------------------------------------------------------------------ */

/** Removes the file, progress and session log for a deleted book. */
export async function deleteBookData(bookId: string): Promise<void> {
  const db = await openDb();
  const sessionIds = await new Promise<IDBValidKey[]>((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, "readonly");
    const request = tx.objectStore(STORE_SESSIONS).index("bookId").getAllKeys(bookId);
    request.onsuccess = () => resolve(request.result ?? []);
    request.onerror = () => reject(request.error);
  });
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_META, STORE_FILES, STORE_PROGRESS, STORE_SESSIONS], "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
    tx.objectStore(STORE_META).delete(bookId);
    tx.objectStore(STORE_FILES).delete(bookId);
    tx.objectStore(STORE_PROGRESS).delete(bookId);
    for (const key of sessionIds) tx.objectStore(STORE_SESSIONS).delete(key);
  });
  db.close();
  notifyReaderChanged();
}

/* ------------------------------------------------------------------ */
/* Change notifications                                                */
/* ------------------------------------------------------------------ */

const READER_EVENT = "plannar:reader-changed";

export function notifyReaderChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(READER_EVENT));
}

export function onReaderChanged(handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = () => handler();
  window.addEventListener(READER_EVENT, listener);
  return () => window.removeEventListener(READER_EVENT, listener);
}
