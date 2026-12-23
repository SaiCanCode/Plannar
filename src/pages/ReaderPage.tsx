import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Feather,
  ListTree,
  Loader2,
  Settings2,
  Timer,
} from "lucide-react";
import { useBooks } from "@/hooks/useBooks";
import { cn } from "@/lib/utils";
import type { Book } from "@/types";
import { ambientAudio } from "@/lib/ambientAudio";
import { themeAudio } from "@/lib/themeAudio";
import {
  addReadingSession,
  getBookFile,
  getReaderProgress,
  saveReaderProgress,
  type ReaderLocation,
  type StoredBookFile,
} from "@/lib/readerDb";
import {
  loadReaderPrefs,
  saveReaderPrefs,
  type FocusConfig,
  type ReaderPrefs,
} from "@/lib/readerPrefs";
import { EpubReader } from "@/components/reader/EpubReader";
import { PdfReader } from "@/components/reader/PdfReader";
import { TextReader } from "@/components/reader/TextReader";
import { FocusSetupModal } from "@/components/reader/FocusSetupModal";
import { ReaderSettings } from "@/components/reader/ReaderSettings";
import { TocDrawer } from "@/components/reader/TocDrawer";
import { FocusHud } from "@/components/reader/FocusHud";
import { SessionCompleteModal, type SessionSummary } from "@/components/reader/SessionCompleteModal";
import {
  READER_SURFACE_COLORS,
  type ReaderEngineHandle,
  type ReaderPosition,
  type TocEntry,
} from "@/components/reader/types";

interface PositionSnapshot {
  location: ReaderLocation;
  percent: number;
  totalPages: number | null;
  pagesRead: number;
  displayPage?: number;
  displayTotalPages?: number;
}

interface ActiveFocus {
  config: FocusConfig;
  startedAt: number;
  endsAt: number;
}

interface SessionSnapshot {
  startedAt: number;
  percentFrom: number;
  pagesFrom: number;
  totalPages: number | null;
  config: FocusConfig;
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

const EMPTY_POSITION: PositionSnapshot = {
  location: {},
  percent: 0,
  totalPages: null,
  pagesRead: 0,
};

export function ReaderPage() {
  const { bookId } = useParams<{ bookId: string }>();
  const navigate = useNavigate();
  const { books, loading: booksLoading, updateBook } = useBooks();

  const [prefs, setPrefs] = useState<ReaderPrefs>(() => loadReaderPrefs());
  const [file, setFile] = useState<StoredBookFile | null>(null);
  const [fileLoading, setFileLoading] = useState(true);
  const [fileMissing, setFileMissing] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [initialLocation, setInitialLocation] = useState<ReaderLocation>({});
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [toc, setToc] = useState<TocEntry[]>([]);
  const [chapter, setChapter] = useState<string | null>(null);
  const [position, setPosition] = useState<PositionSnapshot>(EMPTY_POSITION);

  const [setupOpen, setSetupOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [focus, setFocus] = useState<ActiveFocus | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [chromeVisible, setChromeVisible] = useState(true);

  const book = useMemo(
    () => (bookId ? books.find((b) => b.id === bookId) ?? null : null),
    [books, bookId]
  );

  /* ---------------------------------------------------------------- */
  /* Refs kept in sync for async callbacks                            */
  /* ---------------------------------------------------------------- */

  const engineRef = useRef<ReaderEngineHandle | null>(null);
  const bookRef = useRef<Book | null>(book);
  bookRef.current = book;
  const fileRef = useRef<StoredBookFile | null>(file);
  fileRef.current = file;
  const bookIdRef = useRef<string | undefined>(bookId);
  bookIdRef.current = bookId;
  const posRef = useRef<PositionSnapshot>(EMPTY_POSITION);
  const focusRef = useRef<ActiveFocus | null>(null);
  const sessionRef = useRef<SessionSnapshot | null>(null);
  const flushTimerRef = useRef(0);
  const autoPromptedRef = useRef(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const enteredFullscreenRef = useRef(false);
  const originalAlertRef = useRef<typeof window.alert | null>(null);

  /* ---------------------------------------------------------------- */
  /* Load the eBook file + saved position from IndexedDB              */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;
    autoPromptedRef.current = false;
    setFile(null);
    setFileLoading(true);
    setFileMissing(false);
    setStorageError(null);
    setEngineError(null);
    setEngineReady(false);
    setToc([]);
    setChapter(null);
    setSummary(null);
    setSetupOpen(false);
    setSettingsOpen(false);
    setTocOpen(false);
    posRef.current = EMPTY_POSITION;
    setPosition(EMPTY_POSITION);
    setInitialLocation({});

    if (!bookId) {
      setFileLoading(false);
      setFileMissing(true);
      return;
    }

    (async () => {
      try {
        const [stored, progress] = await Promise.all([getBookFile(bookId), getReaderProgress(bookId)]);
        if (cancelled) return;
        if (!stored) {
          setFileMissing(true);
          setFileLoading(false);
          return;
        }
        setInitialLocation(progress?.location ?? {});
        setFile(stored);
        setFileLoading(false);
      } catch (error) {
        if (cancelled) return;
        console.error("Failed to open local reader storage:", error);
        setStorageError("Couldn't open this eBook from local storage on this browser.");
        setFileLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bookId]);

  /* ---------------------------------------------------------------- */
  /* Progress persistence                                             */
  /* ---------------------------------------------------------------- */

  const flushProgress = useCallback(async () => {
    window.clearTimeout(flushTimerRef.current);
    flushTimerRef.current = 0;
    const p = posRef.current;
    const f = fileRef.current;
    const b = bookRef.current;
    const id = bookIdRef.current;
    if (!f || !id) return;

    const totalPages = p.totalPages ?? b?.totalPages ?? f.estimatedPages ?? null;
    const pagesRead = Math.max(0, p.pagesRead);

    try {
      await saveReaderProgress({
        bookId: id,
        location: p.location,
        percent: p.percent,
        pagesRead,
        totalPages,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Failed to save reading position:", error);
    }

    if (!b || !totalPages || totalPages <= 0) return;
    const clampedPages = Math.min(totalPages, Math.max(0, Math.round(pagesRead)));
    const nextStatus: Book["status"] =
      p.percent >= 0.995 ? "completed" : b.status === "completed" ? "reading" : b.status;
    const nextTotal = b.totalPages ?? totalPages;
    if (b.pagesRead === clampedPages && b.totalPages === nextTotal && b.status === nextStatus) return;

    // Optimistically update the ref so the next flush doesn't repeat the PATCH.
    bookRef.current = { ...b, pagesRead: clampedPages, totalPages: nextTotal, status: nextStatus };
    try {
      await updateBook(id, { pagesRead: clampedPages, totalPages: nextTotal, status: nextStatus });
    } catch (error) {
      console.error("Failed to sync reading progress:", error);
    }
  }, [updateBook]);

  const scheduleFlush = useCallback(() => {
    window.clearTimeout(flushTimerRef.current);
    flushTimerRef.current = window.setTimeout(() => {
      void flushProgress();
    }, 900);
  }, [flushProgress]);

  const handlePosition = useCallback(
    (next: ReaderPosition) => {
      const b = bookRef.current;
      const f = fileRef.current;
      const totalPages = next.totalPages ?? b?.totalPages ?? f?.estimatedPages ?? null;
      const percent = Number.isFinite(next.percent) ? Math.min(1, Math.max(0, next.percent)) : 0;
      const pagesRead =
        next.pagesRead !== undefined
          ? Math.max(0, next.pagesRead)
          : totalPages
            ? Math.round(percent * totalPages)
            : 0;
      const snapshot: PositionSnapshot = {
        location: next.location,
        percent,
        totalPages,
        pagesRead,
        displayPage: next.displayPage,
        displayTotalPages: next.displayTotalPages,
      };
      posRef.current = snapshot;
      setPosition(snapshot);
      scheduleFlush();
    },
    [scheduleFlush]
  );

  /* Flush pending progress when leaving the reader or the tab. */
  useEffect(() => {
    const onPageHide = () => {
      void flushProgress();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.clearTimeout(flushTimerRef.current);
      void flushProgress();
    };
  }, [flushProgress]);

  /* ---------------------------------------------------------------- */
  /* Preferences                                                      */
  /* ---------------------------------------------------------------- */

  const updatePrefs = useCallback((next: ReaderPrefs) => {
    setPrefs(next);
    saveReaderPrefs(next);
  }, []);

  const updateFocusConfig = useCallback((next: FocusConfig) => {
    setPrefs((prev) => {
      const merged = { ...prev, focus: next };
      saveReaderPrefs(merged);
      return merged;
    });
  }, []);

  /* ---------------------------------------------------------------- */
  /* Focus session helpers                                            */
  /* ---------------------------------------------------------------- */

  const installAlertMute = useCallback(() => {
    if (originalAlertRef.current) return;
    originalAlertRef.current = window.alert;
    window.alert = () => {};
  }, []);

  const restoreAlerts = useCallback(() => {
    if (!originalAlertRef.current) return;
    window.alert = originalAlertRef.current;
    originalAlertRef.current = null;
  }, []);

  const requestWakeLock = useCallback(async () => {
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
      };
      if (!nav.wakeLock || typeof nav.wakeLock.request !== "function") return;
      const sentinel = await nav.wakeLock.request("screen");
      if (!focusRef.current) {
        void sentinel.release().catch(() => {});
        return;
      }
      wakeLockRef.current = sentinel;
    } catch {
      // Battery saver / unsupported browser: reading still works.
    }
  }, []);

  const releaseWakeLock = useCallback(() => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    if (!sentinel) return;
    try {
      void sentinel.release().catch(() => {});
    } catch {
      // ignore
    }
  }, []);

  const enterFullscreen = useCallback(async () => {
    try {
      if (typeof document === "undefined") return;
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        enteredFullscreenRef.current = true;
      }
    } catch {
      // Fullscreen can be blocked (iframes, permissions): stay windowed.
    }
  }, []);

  const exitFullscreen = useCallback(() => {
    if (!enteredFullscreenRef.current) return;
    enteredFullscreenRef.current = false;
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
  }, []);

  const finishFocus = useCallback(
    async (natural: boolean) => {
      const active = focusRef.current;
      const session = sessionRef.current;
      if (!active || !session) return;
      focusRef.current = null;
      sessionRef.current = null;
      setFocus(null);
      restoreAlerts();
      releaseWakeLock();
      exitFullscreen();
      delete document.documentElement.dataset.readerFocus;
      delete document.documentElement.dataset.readerAmbience;
      ambientAudio.stop();
      themeAudio.setSuppressed(false);
      if (natural) {
        window.setTimeout(() => ambientAudio.chime(), 140);
      }

      const endedAt = Date.now();
      const seconds = natural
        ? session.config.minutes * 60
        : Math.max(1, Math.round((endedAt - session.startedAt) / 1000));

      await flushProgress();
      const pos = posRef.current;
      const totalPages = pos.totalPages ?? session.totalPages;
      const pagesRead = Math.max(0, Math.round(pos.pagesRead - session.pagesFrom));
      const result: SessionSummary = {
        natural,
        seconds,
        pagesRead,
        percentFrom: session.percentFrom,
        percentTo: pos.percent,
        totalPages,
        plannedMinutes: session.config.minutes,
        sound: session.config.sound,
      };
      setSummary(result);

      try {
        const id =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        await addReadingSession({
          id,
          bookId: bookIdRef.current ?? "",
          startedAt: new Date(session.startedAt).toISOString(),
          endedAt: new Date(endedAt).toISOString(),
          seconds,
          minutes: Math.round((seconds / 60) * 10) / 10,
          pagesRead,
          percentFrom: session.percentFrom,
          percentTo: pos.percent,
          plannedMinutes: session.config.minutes,
          finishedNaturally: natural,
          sound: session.config.sound,
        });
      } catch (error) {
        console.error("Failed to save reading session:", error);
      }
    },
    [exitFullscreen, flushProgress, releaseWakeLock, restoreAlerts]
  );
  const finishFocusRef = useRef(finishFocus);
  finishFocusRef.current = finishFocus;

  /* Lets engine content (e.g. the EPUB iframe) reveal the hidden toolbar. */
  const activityHandlerRef = useRef<() => void>(() => {});
  const handleReaderActivity = useCallback(() => activityHandlerRef.current(), []);

  const startFocus = useCallback(
    (config: FocusConfig) => {
      const now = Date.now();
      const pos = posRef.current;
      const active: ActiveFocus = {
        config,
        startedAt: now,
        endsAt: now + config.minutes * 60 * 1000,
      };
      sessionRef.current = {
        startedAt: now,
        percentFrom: pos.percent,
        pagesFrom: pos.pagesRead,
        totalPages: pos.totalPages,
        config,
      };
      focusRef.current = active;
      setFocus(active);
      setRemainingSec(config.minutes * 60);
      setSummary(null);
      setSetupOpen(false);
      setSettingsOpen(false);
      setTocOpen(false);
      setChromeVisible(false);

      // Sound must start inside the click gesture so autoplay is allowed.
      if (config.sound !== "off") ambientAudio.start(config.sound, config.volume);
      else ambientAudio.stop();
      // A focus session should stay distraction-free: pause any theme ambience.
      themeAudio.setSuppressed(true);
      if (config.keepAwake) void requestWakeLock();
      if (config.fullscreen) void enterFullscreen();
      if (config.muteAlerts) installAlertMute();
      document.documentElement.dataset.readerFocus = "on";
      if (config.hideAmbience) document.documentElement.dataset.readerAmbience = "paused";
      else delete document.documentElement.dataset.readerAmbience;
    },
    [enterFullscreen, installAlertMute, requestWakeLock]
  );

  /* Countdown tick. */
  useEffect(() => {
    if (!focus) return;
    const tick = () => {
      const left = Math.max(0, (focus.endsAt - Date.now()) / 1000);
      setRemainingSec(left);
      if (left <= 0) {
        void finishFocusRef.current(true);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [focus]);

  /* Leave guard while a focus session is running and alerts are muted. */
  const focusActive = focus !== null;
  const focusConfig = focus?.config ?? prefs.focus;
  useEffect(() => {
    if (!focusActive) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (focusRef.current?.config.muteAlerts) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const onVisibility = () => {
      if (!document.hidden && focusRef.current?.config.keepAwake) void requestWakeLock();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [focusActive, requestWakeLock]);

  /* Clean up everything if the reader unmounts mid-session. */
  useEffect(() => {
    return () => {
      focusRef.current = null;
      sessionRef.current = null;
      restoreAlerts();
      releaseWakeLock();
      if (enteredFullscreenRef.current) {
        enteredFullscreenRef.current = false;
        try {
          if (document.fullscreenElement && document.exitFullscreen) void document.exitFullscreen().catch(() => {});
        } catch {
          // ignore
        }
      }
      delete document.documentElement.dataset.readerFocus;
      delete document.documentElement.dataset.readerAmbience;
      ambientAudio.stop();
      themeAudio.setSuppressed(false);
    };
  }, [releaseWakeLock, restoreAlerts]);

  /* Auto-hide the toolbar during focus after a little inactivity. */
  const hideToolbarActive = focusActive && focusConfig.hideToolbar;
  useEffect(() => {
    if (!hideToolbarActive) {
      activityHandlerRef.current = () => {};
      setChromeVisible(true);
      return;
    }
    let timer = 0;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setChromeVisible(false), 2800);
    };
    const onActivity = () => {
      setChromeVisible(true);
      schedule();
    };
    activityHandlerRef.current = onActivity;
    setChromeVisible(true);
    schedule();
    window.addEventListener("pointermove", onActivity);
    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("keydown", onActivity);
    window.addEventListener("touchstart", onActivity, { passive: true });
    return () => {
      activityHandlerRef.current = () => {};
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", onActivity);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("touchstart", onActivity);
    };
  }, [hideToolbarActive]);

  /* First time the book is ready, offer the focus setup sheet. */
  useEffect(() => {
    if (engineReady && !autoPromptedRef.current) {
      autoPromptedRef.current = true;
      setSetupOpen(true);
    }
  }, [engineReady]);

  /* Keyboard page turns. */
  const modalOpen = setupOpen || summary !== null || tocOpen;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (modalOpen || settingsOpen) {
        if (e.key === "Escape" && settingsOpen && !modalOpen) setSettingsOpen(false);
        return;
      }
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        engineRef.current?.next();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        engineRef.current?.prev();
      } else if (e.key === "Escape") {
        setSettingsOpen(false);
        setTocOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen, settingsOpen]);

  /* ---------------------------------------------------------------- */
  /* Render                                                           */
  /* ---------------------------------------------------------------- */

  const surface = READER_SURFACE_COLORS[prefs.surface];
  const shellStyle = useMemo(
    () =>
      ({
        "--rd-bg": surface.bg,
        "--rd-text": surface.text,
        "--rd-link": surface.link,
        "--rd-selection": surface.selection,
        "--rd-page-max": prefs.width === "narrow" ? "35rem" : prefs.width === "wide" ? "62rem" : "47rem",
      }) as CSSProperties,
    [surface, prefs.width]
  );

  const showLoading = fileLoading || (booksLoading && !book);
  const bookMissing = !showLoading && !storageError && !book && !fileMissing;
  const showReader = Boolean(file && !showLoading && !fileMissing && !bookMissing && book);
  const headerHidden = focusActive && focusConfig.hideToolbar && !chromeVisible;
  const hideProgress = focusActive && focusConfig.hideProgress;
  const pct = Math.round(position.percent * 100);

  let progressLabel = `${pct}%`;
  if (file?.format === "pdf" && position.totalPages) {
    progressLabel = `${pct}% · Page ${Math.max(1, position.pagesRead)} of ${position.totalPages}`;
  } else if ((file?.format === "txt" || file?.format === "md") && position.displayPage) {
    progressLabel = `Page ${position.displayPage} of ${position.displayTotalPages} · ${pct}%`;
  } else if (file?.format === "epub" && position.totalPages) {
    progressLabel = `${pct}% · ~${position.pagesRead} of ${position.totalPages} pages`;
  }

  const bookTitle = book?.title ?? file?.title ?? "Untitled";
  const subtitle = chapter || book?.author || file?.author || file?.name || "";

  return (
    <div
      className="reader-shell"
      data-testid="reader-shell"
      data-surface={prefs.surface}
      data-format={file?.format ?? ""}
      data-focus={focusActive ? "on" : "off"}
      style={shellStyle}
    >
      <header className={cn("rd-header", headerHidden && "rd-chrome-hidden")}>
        <div className="rd-header-left">
          <button
            type="button"
            onClick={() => navigate("/library")}
            aria-label="Back to library"
            title="Back to library"
            className="rd-icon-btn"
          >
            <ArrowLeft className="h-[18px] w-[18px]" />
          </button>
          <div className="rd-title-wrap">
            <div className="rd-title" data-testid="reader-title">
              {showReader ? bookTitle : "Reader"}
            </div>
            {showReader && subtitle && <div className="rd-subtitle">{subtitle}</div>}
          </div>
        </div>

        <div className="rd-header-right">
          {showReader && !hideProgress && (
            <div className="rd-progress" data-testid="reader-progress" title="Reading progress">
              {progressLabel}
            </div>
          )}
          {showReader && toc.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setTocOpen((v) => !v);
                setSettingsOpen(false);
              }}
              aria-label="Table of contents"
              aria-expanded={tocOpen}
              title="Table of contents"
              className="rd-icon-btn"
            >
              <ListTree className="h-[18px] w-[18px]" />
            </button>
          )}
          {showReader && (
            <button
              type="button"
              onClick={() => {
                setSettingsOpen((v) => !v);
                setTocOpen(false);
              }}
              aria-label="Reader settings"
              aria-expanded={settingsOpen}
              title="Reading settings"
              className={cn("rd-icon-btn", settingsOpen && "rd-icon-btn-active")}
            >
              <Settings2 className="h-[18px] w-[18px]" />
            </button>
          )}
          {showReader && !focusActive && (
            <button
              type="button"
              onClick={() => {
                setSetupOpen(true);
                setSettingsOpen(false);
              }}
              aria-label="Start reading focus"
              className="rd-btn rd-btn-primary rd-btn-sm rd-header-focus"
            >
              <Timer className="h-4 w-4" />
              <span>Focus</span>
            </button>
          )}
        </div>

        {showReader && !hideProgress && (
          <div className="rd-progress-bar" aria-hidden="true">
            <span style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
          </div>
        )}
      </header>

      <main className="rd-stage">
        {showLoading && (
          <div className="rd-center" role="status" data-testid="reader-loading">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="rd-center-title">Opening your book…</p>
          </div>
        )}

        {!showLoading && storageError && (
          <div className="rd-empty" data-testid="reader-empty">
            <span className="rd-empty-icon">
              <Feather className="h-6 w-6" />
            </span>
            <h2 className="rd-empty-title">Couldn't open local storage</h2>
            <p className="rd-empty-text">{storageError}</p>
            <button type="button" className="rd-btn rd-btn-primary" onClick={() => navigate("/library")}>
              Back to Library
            </button>
          </div>
        )}

        {!showLoading && !storageError && (fileMissing || bookMissing) && (
          <div className="rd-empty" data-testid="reader-empty">
            <span className="rd-empty-icon">
              <BookOpen className="h-6 w-6" />
            </span>
            <h2 className="rd-empty-title">
              {bookMissing ? "This book isn't in your library" : "No eBook attached yet"}
            </h2>
            <p className="rd-empty-text">
              {bookMissing
                ? "It may have been deleted. Head back to the Library to pick another book."
                : book
                  ? `“${book.title}” doesn't have a file on this device yet. Open Library, edit the book, and attach an EPUB, PDF, TXT or Markdown file to read it here.`
                  : "Open Library and attach an EPUB, PDF, TXT or Markdown file to read it here."}
            </p>
            <button type="button" className="rd-btn rd-btn-primary" onClick={() => navigate("/library")}>
              Back to Library
            </button>
          </div>
        )}

        {showReader && file && engineError && (
          <div className="rd-empty" data-testid="reader-empty">
            <span className="rd-empty-icon">
              <Feather className="h-6 w-6" />
            </span>
            <h2 className="rd-empty-title">This file won't open</h2>
            <p className="rd-empty-text">{engineError}</p>
            <button type="button" className="rd-btn rd-btn-primary" onClick={() => navigate("/library")}>
              Back to Library
            </button>
          </div>
        )}

        {showReader && file && !engineError && (
          <>
            {file.format === "epub" && (
              <EpubReader
                ref={engineRef}
                data={file.data}
                format="epub"
                fileName={file.name}
                prefs={prefs}
                initialLocation={initialLocation}
                onPosition={handlePosition}
                onToc={setToc}
                onChapter={setChapter}
                onReady={() => setEngineReady(true)}
                onError={setEngineError}
                onActivity={handleReaderActivity}
              />
            )}
            {file.format === "pdf" && (
              <PdfReader
                ref={engineRef}
                data={file.data}
                format="pdf"
                fileName={file.name}
                prefs={prefs}
                initialLocation={initialLocation}
                initialPage={initialLocation.page ?? 1}
                onPosition={handlePosition}
                onReady={() => setEngineReady(true)}
                onError={setEngineError}
              />
            )}
            {(file.format === "txt" || file.format === "md") && (
              <TextReader
                ref={engineRef}
                data={file.data}
                format={file.format}
                fileName={file.name}
                prefs={prefs}
                initialLocation={initialLocation}
                onPosition={handlePosition}
                onReady={() => setEngineReady(true)}
                onError={setEngineError}
              />
            )}
          </>
        )}
      </main>

      {showReader && !engineError && !summary && (
        <>
          <button
            type="button"
            className="rd-edge rd-edge-prev"
            aria-label="Previous page"
            title="Previous page"
            onClick={() => engineRef.current?.prev()}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            className="rd-edge rd-edge-next"
            aria-label="Next page"
            title="Next page"
            onClick={() => engineRef.current?.next()}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}

      {settingsOpen && showReader && (
        <ReaderSettings prefs={prefs} onChange={updatePrefs} onClose={() => setSettingsOpen(false)} />
      )}

      {tocOpen && showReader && (
        <TocDrawer
          toc={toc}
          currentChapter={chapter}
          onSelect={(href) => {
            engineRef.current?.goTo(href);
            setTocOpen(false);
          }}
          onClose={() => setTocOpen(false)}
        />
      )}

      {focusActive && (
        <FocusHud
          remainingSeconds={remainingSec}
          plannedSeconds={focusConfig.minutes * 60}
          sound={focusConfig.sound}
          hideTimer={focusConfig.hideTimer}
          onEnd={() => void finishFocusRef.current(false)}
        />
      )}

      {setupOpen && showReader && (
        <FocusSetupModal
          config={prefs.focus}
          bookTitle={bookTitle}
          onChange={updateFocusConfig}
          onStart={startFocus}
          onClose={() => setSetupOpen(false)}
        />
      )}

      {summary && (
        <SessionCompleteModal
          summary={summary}
          bookTitle={bookTitle}
          onTakeBreak={() => navigate("/library")}
          onKeepReading={() => setSummary(null)}
        />
      )}
    </div>
  );
}

export default ReaderPage;
