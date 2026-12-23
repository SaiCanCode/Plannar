import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { loadPdfDocument, type PdfDocument } from "@/lib/pdfEngine";
import type { ReaderEngineHandle, ReaderEngineProps } from "./types";

/**
 * PDF renderer: draws one page at a time onto a canvas, fitted to the reading
 * area and re-rendered at device pixel ratio for crisp text.
 */
export const PdfReader = forwardRef<ReaderEngineHandle, ReaderEngineProps>(function PdfReader(props, ref) {
  const { data, initialPage, onPosition, onReady, onError } = props;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const docRef = useRef<PdfDocument | null>(null);
  const pageRef = useRef(1);
  const numPagesRef = useRef(0);
  const renderTokenRef = useRef(0);
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);
  const [page, setPage] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);
  const callbacksRef = useRef({ onPosition, onReady, onError });
  callbacksRef.current = { onPosition, onReady, onError };
  const initialPageRef = useRef(initialPage ?? 1);

  const report = useCallback((nextPage: number, total: number) => {
    callbacksRef.current.onPosition({
      location: { page: nextPage },
      percent: total > 0 ? Math.min(1, Math.max(0, nextPage / total)) : 0,
      totalPages: total,
      pagesRead: nextPage,
    });
  }, []);

  const draw = useCallback(async (targetPage: number) => {
    const doc = docRef.current;
    const canvas = canvasRef.current;
    const scroll = scrollRef.current;
    if (!doc || !canvas || !scroll) return;
    const token = ++renderTokenRef.current;
    try {
      try {
        renderTaskRef.current?.cancel();
      } catch {
        // previous render already finished
      }
      const pdfPage = await doc.getPage(targetPage);
      if (token !== renderTokenRef.current) return;

      const base = pdfPage.getViewport({ scale: 1 });
      const styles = window.getComputedStyle(scroll);
      const padX = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
      const padY = parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);
      const availW = Math.max(120, scroll.clientWidth - padX);
      const availH = Math.max(120, scroll.clientHeight - padY);
      // Fit the whole page inside the reading area; never upscale beyond 2.4x.
      const fit = Math.min(availW / base.width, availH / base.height, 2.4);
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const viewport = pdfPage.getViewport({ scale: fit });
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      canvas.width = Math.max(1, Math.round(viewport.width * dpr));
      canvas.height = Math.max(1, Math.round(viewport.height * dpr));
      canvas.style.width = `${Math.round(viewport.width)}px`;
      canvas.style.height = `${Math.round(viewport.height)}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, viewport.width, viewport.height);

      const task = pdfPage.render({ canvasContext: ctx, viewport });
      renderTaskRef.current = task;
      await task.promise;
      if (token !== renderTokenRef.current) return;
      renderTaskRef.current = null;
      pdfPage.cleanup();
      setBusy(false);
      scroll.scrollTop = 0;
    } catch (error) {
      const name = (error as { name?: string } | null)?.name;
      if (name === "RenderingCancelledException") return;
      if (token !== renderTokenRef.current) return;
      setBusy(false);
    }
  }, []);

  const goToPage = useCallback(
    (next: number) => {
      const total = numPagesRef.current;
      if (total <= 0) return;
      const clamped = Math.min(total, Math.max(1, Math.round(next)));
      if (clamped === pageRef.current) return;
      pageRef.current = clamped;
      setPage(clamped);
      report(clamped, total);
    },
    [report]
  );

  useImperativeHandle(
    ref,
    () => ({
      next: () => goToPage(pageRef.current + 1),
      prev: () => goToPage(pageRef.current - 1),
      goTo: (target) => {
        if (typeof target === "number") goToPage(target);
        else if (typeof target === "string" && /^\d+$/.test(target)) goToPage(parseInt(target, 10));
      },
    }),
    [goToPage]
  );

  /* Load the document once per file. */
  useEffect(() => {
    let disposed = false;
    setBusy(true);
    setFailed(null);

    loadPdfDocument(data)
      .then((doc) => {
        if (disposed) {
          void doc.destroy().catch(() => {});
          return;
        }
        docRef.current = doc;
        numPagesRef.current = doc.numPages;
        setNumPages(doc.numPages);
        const start = Math.min(doc.numPages, Math.max(1, initialPageRef.current || 1));
        pageRef.current = start;
        setPage(start);
        report(start, doc.numPages);
        callbacksRef.current.onReady?.();
      })
      .catch((error) => {
        if (disposed) return;
        console.error("Failed to open PDF:", error);
        const message = "Couldn't open this PDF. It may be password-protected or damaged.";
        setFailed(message);
        setBusy(false);
        callbacksRef.current.onError?.(message);
      });

    return () => {
      disposed = true;
      renderTokenRef.current += 1;
      try {
        renderTaskRef.current?.cancel();
      } catch {
        // ignore
      }
      renderTaskRef.current = null;
      const doc = docRef.current;
      docRef.current = null;
      if (doc) void doc.destroy().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  /* Redraw whenever the page changes or the reading area resizes. */
  useEffect(() => {
    if (!docRef.current || page < 1) return;
    void draw(page);
  }, [page, draw, numPages]);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    let timer = 0;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (docRef.current && pageRef.current >= 1) void draw(pageRef.current);
      }, 140);
    });
    observer.observe(scroll);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [draw]);

  return (
    <div className="pdf-reader" data-testid="pdf-reader" aria-label={`PDF page ${page} of ${numPages || "?"}`}>
      <div ref={scrollRef} className="pdf-scroll">
        <div className="pdf-sheet-wrap">
          <canvas
            ref={canvasRef}
            className="pdf-canvas"
            style={{ visibility: busy && !failed ? "hidden" : "visible" }}
          />
          {busy && !failed && (
            <div className="pdf-loading" role="status">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Rendering page…</span>
            </div>
          )}
          {failed && (
            <div className="pdf-loading" role="alert">
              <span>{failed}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
