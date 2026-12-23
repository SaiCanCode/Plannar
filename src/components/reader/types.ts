import type { EbookFormat, ReaderLocation } from "@/lib/readerDb";
import type { ReaderPrefs, ReaderSurface } from "@/lib/readerPrefs";

export interface ReaderPosition {
  location: ReaderLocation;
  /** 0..1 */
  percent: number;
  /** Exact page count when the format knows it (PDF). */
  totalPages?: number | null;
  /** Exact pages read when the format reports it (PDF page number). */
  pagesRead?: number;
  /** Viewport pager numbers for reflowable text files. */
  displayPage?: number;
  displayTotalPages?: number;
}

export interface TocEntry {
  id?: string;
  href: string;
  label: string;
  subitems?: TocEntry[];
}

export interface ReaderEngineHandle {
  next: () => void;
  prev: () => void;
  goTo: (target: string | number) => void;
}

export interface ReaderEngineProps {
  data: ArrayBuffer;
  format: EbookFormat;
  fileName: string;
  prefs: ReaderPrefs;
  initialLocation: ReaderLocation;
  /** 1-based starting page for PDFs. */
  initialPage?: number;
  onPosition: (position: ReaderPosition) => void;
  onToc?: (toc: TocEntry[]) => void;
  onChapter?: (label: string | null) => void;
  onReady?: () => void;
  onError?: (message: string) => void;
  /** Fired when the reader content itself sees pointer/key activity (e.g. inside an EPUB iframe). */
  onActivity?: () => void;
}

export interface ReaderSurfaceColors {
  bg: string;
  text: string;
  link: string;
  selection: string;
}

/** Colours injected into EPUB chapter iframes (kept in sync with reader.css). */
export const READER_SURFACE_COLORS: Record<ReaderSurface, ReaderSurfaceColors> = {
  paper: { bg: "#FAF6EE", text: "#2B2620", link: "#9A5B13", selection: "rgba(217, 119, 6, 0.25)" },
  sepia: { bg: "#F2E7D3", text: "#46362A", link: "#8A4B1E", selection: "rgba(180, 83, 9, 0.25)" },
  night: { bg: "#10151F", text: "#C9D1DB", link: "#7DD3FC", selection: "rgba(56, 189, 248, 0.3)" },
  black: { bg: "#000000", text: "#BDBDBD", link: "#A5B4FC", selection: "rgba(165, 180, 252, 0.3)" },
};
