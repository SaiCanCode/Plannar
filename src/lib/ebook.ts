/**
 * eBook helpers: format detection, file validation and metadata extraction.
 *
 * Used when a file is attached to a library book so the title, author, page
 * estimate and cover can be filled in automatically. Heavy parsers (JSZip for
 * EPUB, PDF.js for PDF) are imported lazily so the main bundle stays light.
 */

import type { EbookFormat } from "./readerDb";

export const MAX_EBOOK_BYTES = 80 * 1024 * 1024;
export const EBOOK_ACCEPT =
  ".epub,.pdf,.txt,.md,.markdown,application/epub+zip,application/pdf,text/plain,text/markdown";

/** ~300 words per page is the usual trade-paperback estimate. */
export const WORDS_PER_PAGE = 300;

export interface EbookMeta {
  title: string | null;
  author: string | null;
  /** Exact page count for PDF, word-count estimate for EPUB/TXT/MD. */
  pages: number | null;
  coverDataUrl: string | null;
}

export const EMPTY_META: EbookMeta = {
  title: null,
  author: null,
  pages: null,
  coverDataUrl: null,
};

export function detectEbookFormat(fileName: string, mime = ""): EbookFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".epub") || mime === "application/epub+zip") return "epub";
  if (lower.endsWith(".pdf") || mime === "application/pdf") return "pdf";
  if (lower.endsWith(".md") || lower.endsWith(".markdown") || mime === "text/markdown") return "md";
  if (lower.endsWith(".txt") || mime === "text/plain") return "txt";
  return null;
}

export function ebookFormatLabel(format: EbookFormat): string {
  switch (format) {
    case "epub":
      return "EPUB";
    case "pdf":
      return "PDF";
    case "md":
      return "Markdown";
    case "txt":
      return "Text";
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function estimatePagesFromWords(words: number): number {
  return Math.max(1, Math.round(words / WORDS_PER_PAGE));
}

export function countWords(text: string): number {
  const matches = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return matches ? matches.length : 0;
}

export function titleFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "");
  let cleaned = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  // "slow-mornings" -> "Slow Mornings", but leave intentional capitalisation alone.
  if (cleaned && cleaned === cleaned.toLowerCase()) {
    cleaned = cleaned.replace(/\b\p{L}/gu, (ch) => ch.toUpperCase());
  }
  return cleaned || "Untitled";
}

/** Returns why a file cannot be used, or null when it looks fine. */
export function validateEbookFile(file: { name: string; type: string; size: number }): string | null {
  const format = detectEbookFormat(file.name, file.type);
  if (!format) {
    return "Unsupported file. Choose an EPUB, PDF, TXT or Markdown (.md) file.";
  }
  if (file.size === 0) return "That file is empty.";
  if (file.size > MAX_EBOOK_BYTES) {
    return `That file is too large (${formatBytes(file.size)}). The limit is ${formatBytes(MAX_EBOOK_BYTES)}.`;
  }
  return null;
}

function cleanMeta(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return null;
  if (/^(untitled|unknown|none|null|anonymous)$/i.test(trimmed)) return null;
  return trimmed;
}

/* ------------------------------------------------------------------ */
/* EPUB                                                                */
/* ------------------------------------------------------------------ */

function resolveZipPath(baseDir: string, href: string): string {
  const decoded = decodeURIComponent(href.split("#")[0]);
  const joined = decoded.startsWith("/") ? decoded.slice(1) : `${baseDir}${decoded}`;
  const parts: string[] = [];
  for (const part of joined.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

function stripMarkup(html: string): string {
  return html
    .replace(/<(head|style|script|nav)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x[0-9a-f]+;|&#\d+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstTextByLocalName(parent: Document | Element, localName: string): string | null {
  const all = Array.from(parent.getElementsByTagName("*"));
  const node = all.find((el) => el.localName.toLowerCase() === localName);
  const text = node?.textContent?.trim();
  return text || null;
}

async function imageBlobToCoverDataUrl(blob: Blob, maxWidth = 320): Promise<string | null> {
  if (typeof document === "undefined") return null;
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Image failed to load"));
      image.src = url;
    });
    const width = img.naturalWidth || maxWidth;
    const height = img.naturalHeight || maxWidth * 1.4;
    const scale = Math.min(1, maxWidth / width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function extractEpubMeta(buffer: ArrayBuffer, fileName: string): Promise<EbookMeta> {
  const meta: EbookMeta = { ...EMPTY_META, title: titleFromFileName(fileName) };
  let JSZipCtor: typeof import("jszip") | null = null;
  try {
    const mod = await import("jszip");
    JSZipCtor = (mod.default ?? mod) as unknown as typeof import("jszip");
  } catch {
    return meta;
  }

  let zip: import("jszip");
  try {
    zip = await JSZipCtor.loadAsync(buffer);
  } catch {
    return meta;
  }

  try {
    const containerXml = await zip.file("META-INF/container.xml")?.async("string");
    const parser = new DOMParser();
    let opfPath: string | null = null;
    if (containerXml) {
      const containerDoc = parser.parseFromString(containerXml, "application/xml");
      const rootfile = Array.from(containerDoc.getElementsByTagName("*")).find(
        (el) => el.localName === "rootfile"
      );
      opfPath = rootfile?.getAttribute("full-path") ?? null;
    }
    if (!opfPath) {
      // Fall back to any .opf in the archive.
      opfPath = Object.keys(zip.files).find((name) => name.toLowerCase().endsWith(".opf")) ?? null;
    }
    if (!opfPath) return meta;

    const opfText = await zip.file(opfPath)?.async("string");
    if (!opfText) return meta;
    const opf = parser.parseFromString(opfText, "application/xml");
    const baseDir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";

    meta.title = cleanMeta(firstTextByLocalName(opf, "title")) ?? meta.title;
    meta.author = cleanMeta(firstTextByLocalName(opf, "creator"));

    const elements = Array.from(opf.getElementsByTagName("*"));
    const manifestItems = elements
      .filter((el) => el.localName === "item")
      .map((el) => ({
        id: el.getAttribute("id") ?? "",
        href: el.getAttribute("href") ?? "",
        mediaType: el.getAttribute("media-type") ?? "",
        properties: el.getAttribute("properties") ?? "",
      }));
    const byId = new Map(manifestItems.map((item) => [item.id, item]));

    // Cover image: EPUB2 <meta name="cover">, EPUB3 cover-image, or a sensible guess.
    const metaCover = elements
      .find((el) => el.localName === "meta" && el.getAttribute("name") === "cover")
      ?.getAttribute("content");
    const coverItem =
      (metaCover ? byId.get(metaCover) : undefined) ??
      manifestItems.find((item) => /(^|\s)cover-image(\s|$)/.test(item.properties)) ??
      manifestItems.find(
        (item) => /^image\//.test(item.mediaType) && /cover/i.test(`${item.id} ${item.href}`)
      );
    if (coverItem) {
      try {
        const coverFile = zip.file(resolveZipPath(baseDir, coverItem.href));
        if (coverFile) {
          const blob = await coverFile.async("blob");
          const typed = new Blob([blob], { type: coverItem.mediaType || "image/jpeg" });
          meta.coverDataUrl = await imageBlobToCoverDataUrl(typed);
        }
      } catch {
        // cover is optional
      }
    }

    // Word count across the spine -> estimated pages.
    const spineRefs = elements
      .filter((el) => el.localName === "itemref")
      .map((el) => el.getAttribute("idref") ?? "");
    let words = 0;
    const maxChapters = 400;
    let chapters = 0;
    for (const idref of spineRefs) {
      if (chapters >= maxChapters) break;
      const item = byId.get(idref);
      if (!item || !/html|xml/.test(item.mediaType)) continue;
      const entry = zip.file(resolveZipPath(baseDir, item.href));
      if (!entry) continue;
      try {
        const html = await entry.async("string");
        words += countWords(stripMarkup(html));
      } catch {
        // skip unreadable chapter
      }
      chapters += 1;
    }
    if (words > 0) meta.pages = estimatePagesFromWords(words);
  } catch {
    // Keep whatever we found so far; the file can still be attached.
  }
  return meta;
}

/* ------------------------------------------------------------------ */
/* PDF                                                                 */
/* ------------------------------------------------------------------ */

async function extractPdfMeta(buffer: ArrayBuffer, fileName: string): Promise<EbookMeta> {
  const meta: EbookMeta = { ...EMPTY_META, title: titleFromFileName(fileName) };
  try {
    const { loadPdfDocument, renderPdfCover } = await import("./pdfEngine");
    const pdf = await loadPdfDocument(buffer);
    try {
      meta.pages = pdf.numPages;
      try {
        const info = await pdf.getMetadata();
        const details = (info.info ?? {}) as { Title?: unknown; Author?: unknown };
        meta.title = cleanMeta(details.Title) ?? meta.title;
        meta.author = cleanMeta(details.Author);
      } catch {
        // metadata is optional
      }
      try {
        meta.coverDataUrl = await renderPdfCover(pdf, 280);
      } catch {
        // cover is optional
      }
    } finally {
      await pdf.destroy().catch(() => {});
    }
  } catch {
    // Unreadable PDF: still attach the file, the reader will explain the issue.
  }
  return meta;
}

/* ------------------------------------------------------------------ */
/* Plain text / Markdown                                               */
/* ------------------------------------------------------------------ */

function decodeText(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: false }).decode(buffer).replace(/^\uFEFF/, "");
  } catch {
    return "";
  }
}

export function extractTextMeta(text: string, fileName: string, format: "txt" | "md"): EbookMeta {
  const meta: EbookMeta = { ...EMPTY_META, title: titleFromFileName(fileName) };
  if (format === "md") {
    const heading = text.match(/^\s*#\s+(.+)$/m);
    if (heading) meta.title = cleanMeta(heading[1].replace(/[*_`]/g, "")) ?? meta.title;
    const byline = text.match(/^\s*(?:by|author:?)\s+(.+)$/im);
    if (byline) meta.author = cleanMeta(byline[1].replace(/[*_`]/g, "")) ?? null;
  }
  const words = countWords(text);
  if (words > 0) meta.pages = estimatePagesFromWords(words);
  return meta;
}

/* ------------------------------------------------------------------ */
/* Public entry point                                                  */
/* ------------------------------------------------------------------ */

export async function extractEbookMeta(
  buffer: ArrayBuffer,
  format: EbookFormat,
  fileName: string
): Promise<EbookMeta> {
  try {
    switch (format) {
      case "epub":
        return await extractEpubMeta(buffer, fileName);
      case "pdf":
        return await extractPdfMeta(buffer, fileName);
      case "txt":
        return extractTextMeta(decodeText(buffer), fileName, "txt");
      case "md":
        return extractTextMeta(decodeText(buffer), fileName, "md");
    }
  } catch {
    return { ...EMPTY_META, title: titleFromFileName(fileName) };
  }
}

/** Quick sanity check that the file content matches its extension. */
export function looksLikeFormat(buffer: ArrayBuffer, format: EbookFormat): boolean {
  const bytes = new Uint8Array(buffer.slice(0, 5));
  const ascii = String.fromCharCode(...bytes);
  if (format === "pdf") return ascii.startsWith("%PDF");
  if (format === "epub") return bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK"
  return true;
}
