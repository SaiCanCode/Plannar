/**
 * PDF.js wrapper. Loaded lazily (dynamic import) so the engine and worker only
 * download when someone actually opens or attaches a PDF.
 */
import * as pdfjsLib from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfDocument = PDFDocumentProxy;

export async function loadPdfDocument(buffer: ArrayBuffer): Promise<PdfDocument> {
  // PDF.js may transfer the buffer to its worker, so always hand it a copy.
  const copy = new Uint8Array(buffer.slice(0));
  const task = pdfjsLib.getDocument({ data: copy });
  return task.promise;
}

/** Renders page 1 to a small JPEG data URL for the library cover. */
export async function renderPdfCover(pdf: PdfDocument, targetWidth = 280): Promise<string | null> {
  const page = await pdf.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(2, targetWidth / Math.max(1, base.width));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  page.cleanup();
  return canvas.toDataURL("image/jpeg", 0.82);
}
