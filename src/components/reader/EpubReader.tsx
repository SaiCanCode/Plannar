import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import ePub, { type Book as EpubBook, type NavItem, type Rendition } from "epubjs";
import type { ReaderEngineHandle, ReaderEngineProps, TocEntry } from "./types";
import { READER_SURFACE_COLORS } from "./types";

const THEME_NAME = "plannar-reading";

function mapToc(items: NavItem[] | undefined): TocEntry[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && item.href)
    .map((item) => ({
      id: item.id,
      href: item.href,
      label: (item.label || "Untitled").replace(/\s+/g, " ").trim(),
      subitems: item.subitems && item.subitems.length ? mapToc(item.subitems) : undefined,
    }));
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function normaliseHref(href: string): string {
  return decodeURIComponent(href.split("#")[0]).replace(/^\.?\//, "");
}

function flattenToc(entries: TocEntry[]): Array<{ href: string; label: string }> {
  const out: Array<{ href: string; label: string }> = [];
  const walk = (list: TocEntry[]) => {
    for (const entry of list) {
      out.push({ href: normaliseHref(entry.href), label: entry.label });
      if (entry.subitems?.length) walk(entry.subitems);
    }
  };
  walk(entries);
  return out;
}

/**
 * EPUB renderer: paginated chapters in a sandboxed iframe via epub.js.
 * Supports CFI resume, table of contents, typography + reading surface themes.
 */
export const EpubReader = forwardRef<ReaderEngineHandle, ReaderEngineProps>(function EpubReader(props, ref) {
  const { data, prefs, initialLocation, onPosition, onToc, onChapter, onReady, onError, onActivity } = props;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const bookRef = useRef<EpubBook | null>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const applyThemeRef = useRef<(() => void) | null>(null);
  const tocRef = useRef<Array<{ href: string; label: string }>>([]);
  const latestCfiRef = useRef<string | null>(null);
  const locationsReadyRef = useRef(false);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const callbacksRef = useRef({ onPosition, onToc, onChapter, onError, onReady, onActivity });
  callbacksRef.current = { onPosition, onToc, onChapter, onError, onReady, onActivity };
  const initialLocationRef = useRef(initialLocation);
  initialLocationRef.current = initialLocation;

  useImperativeHandle(
    ref,
    () => ({
      next: () => {
        const rendition = renditionRef.current;
        if (!rendition) return;
        void Promise.resolve(rendition.next()).catch(() => {});
      },
      prev: () => {
        const rendition = renditionRef.current;
        if (!rendition) return;
        void Promise.resolve(rendition.prev()).catch(() => {});
      },
      goTo: (target) => {
        const rendition = renditionRef.current;
        if (!rendition || target === undefined) return;
        const result = typeof target === "number" ? rendition.display(target) : rendition.display(target);
        void Promise.resolve(result).catch(() => {});
      },
    }),
    []
  );

  /* Create the book + rendition once per file. */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let book: EpubBook | null = null;
    let rendition: Rendition | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let resizeTimer = 0;
    let displayTimer = 0;

    const init = () => {
      if (disposed) return;

      let currentBook: EpubBook;
      try {
        currentBook = ePub(data);
      } catch {
        callbacksRef.current.onError?.("Couldn't open this EPUB file.");
        return;
      }
      book = currentBook;
      bookRef.current = currentBook;
      locationsReadyRef.current = false;
      tocRef.current = [];

      let current: Rendition;
      try {
        current = currentBook.renderTo(host, {
          width: "100%",
          height: "100%",
          flow: "paginated",
          spread: "auto",
          allowScriptedContent: false,
        });
      } catch {
        callbacksRef.current.onError?.("Couldn't display this EPUB file.");
        try {
          currentBook.destroy();
        } catch {
          // ignore
        }
        book = null;
        bookRef.current = null;
        return;
      }
      rendition = current;
      renditionRef.current = current;

      // Pointer / key activity inside the chapter iframe should reveal the toolbar too.
      try {
        current.hooks.content.register((contents: { document?: Document }) => {
          const doc = contents.document;
          if (!doc) return;
          const ping = () => callbacksRef.current.onActivity?.();
          doc.addEventListener("pointermove", ping, { passive: true });
          doc.addEventListener("pointerdown", ping, { passive: true });
          doc.addEventListener("keydown", ping);
          doc.addEventListener("touchstart", ping, { passive: true });
        });
      } catch {
        // not critical for reading
      }

      const applyTheme = () => {
        const active = renditionRef.current;
        if (!active || disposed) return;
        const p = prefsRef.current;
        const surface = READER_SURFACE_COLORS[p.surface];
        const family =
          p.font === "serif"
            ? 'Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif'
            : 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif';
        try {
          active.themes.registerRules(THEME_NAME, {
            "html, body": {
              background: "transparent !important",
              color: `${surface.text} !important`,
              "font-family": `${family} !important`,
              "font-size": `${p.fontSize}px !important`,
              "line-height": `${p.lineHeight} !important`,
              margin: "0 !important",
              padding: "0 !important",
              "overflow-wrap": "break-word",
            },
            "p, li, div, span, td, th, blockquote, dt, dd, figcaption, caption, a, strong, em, b, i": {
              color: `${surface.text} !important`,
              "font-family": `${family} !important`,
            },
            "p, li, blockquote, dd": {
              "line-height": `${p.lineHeight} !important`,
            },
            "p": {
              margin: "0 0 0.85em !important",
            },
            "h1, h2, h3, h4, h5, h6": {
              color: `${surface.text} !important`,
              "font-family": `${family} !important`,
              "line-height": "1.28 !important",
            },
            "a, a:visited": {
              color: `${surface.link} !important`,
              "text-decoration-color": `${surface.link} !important`,
            },
            "img, svg, image": {
              "max-width": "100% !important",
              height: "auto !important",
            },
            "::selection": {
              background: surface.selection,
            },
          });
          active.themes.select(THEME_NAME);
        } catch {
          // theming failures should never block reading
        }
      };
      applyThemeRef.current = applyTheme;
      applyTheme();

      const recompute = () => {
        const cfi = latestCfiRef.current;
        if (!cfi || disposed) return;
        let percent = 0;
        if (locationsReadyRef.current) {
          try {
            percent = clamp01(currentBook.locations.percentageFromCfi(cfi));
          } catch {
            percent = 0;
          }
        }
        callbacksRef.current.onPosition({ location: { cfi }, percent });
      };

      current.on("relocated", (location: unknown) => {
        if (disposed) return;
        const loc = location as {
          start?: { cfi?: string; href?: string; index?: number; displayed?: { page?: number; total?: number } };
          atEnd?: boolean;
        };
        const start = loc?.start ?? {};
        const cfi = typeof start.cfi === "string" ? start.cfi : null;
        if (cfi) latestCfiRef.current = cfi;

        let percent: number | null = null;
        if (locationsReadyRef.current && cfi) {
          try {
            percent = clamp01(currentBook.locations.percentageFromCfi(cfi));
          } catch {
            percent = null;
          }
        }
        if (percent === null || percent === undefined) {
          // Fallback while locations are still being generated: chapter progress.
          const spineLength = Math.max(1, (currentBook.spine as unknown as { length?: number }).length ?? 1);
          const index = typeof start.index === "number" ? start.index : 0;
          const displayed = start.displayed ?? {};
          const totalInSection = Math.max(1, displayed.total ?? 1);
          const pageInSection = Math.max(0, (displayed.page ?? 1) - 1);
          percent = clamp01((index + Math.min(1, pageInSection / totalInSection)) / spineLength);
          if (loc.atEnd) percent = Math.max(percent, 0.995);
        }
        if (cfi) callbacksRef.current.onPosition({ location: { cfi }, percent });

        // Current chapter label for the header.
        const href = normaliseHref(start.href ?? "");
        if (href) {
          let label = href;
          for (const entry of tocRef.current) {
            if (href === entry.href || href.endsWith(entry.href) || entry.href.endsWith(href)) {
              if (entry.href.length >= label.length || label === href) label = entry.label;
            }
          }
          callbacksRef.current.onChapter?.(label);
        }
      });

      // Keep the pagination in sync with the container size.
      resizeObserver = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        if (!rect || disposed) return;
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          if (disposed || !renditionRef.current) return;
          if (rect.width < 20 || rect.height < 20) return;
          try {
            renditionRef.current.resize(rect.width, rect.height);
          } catch {
            // ignore
          }
        }, 120);
      });
      resizeObserver.observe(host);

      /* epub.js occasionally loses the iframe load event while rendering a
         paginated section, leaving display() pending forever with a blank
         book. The watchdog re-issues the same display request so the reader
         self-heals instead of dead-ending. */
      const displayWithWatchdog = async (target?: string) => {
        let settled = false;
        const shown = (target ? current.display(target) : current.display()).then(() => {
          settled = true;
        });
        await Promise.race([
          shown,
          new Promise<void>((resolve) => {
            window.clearTimeout(displayTimer);
            displayTimer = window.setTimeout(resolve, 9000);
          }),
        ]);
        window.clearTimeout(displayTimer);
        if (!settled) throw new Error("EPUB display timed out");
      };

      (async () => {
        try {
          await currentBook.ready;
          if (disposed) return;
          try {
            const navigation = await currentBook.loaded.navigation;
            if (!disposed && navigation?.toc) {
              const toc = mapToc(navigation.toc);
              tocRef.current = flattenToc(toc);
              callbacksRef.current.onToc?.(toc);
            }
          } catch {
            // books without a TOC still read fine
          }
          const startCfi = initialLocationRef.current.cfi;
          try {
            await displayWithWatchdog(startCfi || undefined);
          } catch {
            if (disposed) return;
            // One retry on the same target, then a plain display as last resort.
            try {
              await displayWithWatchdog(startCfi || undefined);
            } catch {
              if (disposed) return;
              try {
                await displayWithWatchdog();
              } catch {
                callbacksRef.current.onError?.("Couldn't open this EPUB file. It may be corrupted.");
                return;
              }
            }
          }
          if (disposed) return;
          callbacksRef.current.onReady?.();
          // Generate locations in the background for accurate percentages.
          try {
            await currentBook.locations.generate(1400);
            if (disposed) return;
            locationsReadyRef.current = true;
            recompute();
          } catch {
            // fallback percentages remain in use
          }
        } catch {
          if (!disposed) {
            callbacksRef.current.onError?.("Couldn't open this EPUB file. It may be corrupted or protected.");
          }
        }
      })();
    };

    // Defer creation by a tick so React StrictMode's throwaway first mount never
    // opens and destroys the same ArrayBuffer twice before epub.js finishes loading.
    const initTimer = window.setTimeout(init, 0);

    return () => {
      disposed = true;
      window.clearTimeout(initTimer);
      window.clearTimeout(resizeTimer);
      window.clearTimeout(displayTimer);
      try {
        resizeObserver?.disconnect();
      } catch {
        // ignore
      }
      applyThemeRef.current = null;
      renditionRef.current = null;
      bookRef.current = null;
      try {
        rendition?.destroy();
      } catch {
        // ignore
      }
      try {
        book?.destroy();
      } catch {
        // ignore
      }
    };
  }, [data]);

  /* Typography / surface changes are applied live. */
  useEffect(() => {
    applyThemeRef.current?.();
  }, [prefs.surface, prefs.fontSize, prefs.lineHeight, prefs.font]);

  return (
    <div
      ref={hostRef}
      className="epub-host h-full w-full"
      aria-label="Book pages"
      data-testid="epub-reader"
    />
  );
});
