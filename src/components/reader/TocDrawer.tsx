import { useEffect } from "react";
import { ListTree, X } from "lucide-react";
import type { TocEntry } from "./types";
import { cn } from "@/lib/utils";

interface TocDrawerProps {
  toc: TocEntry[];
  currentChapter: string | null;
  onSelect: (href: string) => void;
  onClose: () => void;
}

function TocList({
  entries,
  depth,
  currentChapter,
  onSelect,
}: {
  entries: TocEntry[];
  depth: number;
  currentChapter: string | null;
  onSelect: (href: string) => void;
}) {
  return (
    <ul className="rd-toc-list">
      {entries.map((entry, index) => {
        const active = currentChapter === entry.label;
        return (
          <li key={entry.id ?? `${entry.href}-${index}`}>
            <button
              type="button"
              onClick={() => onSelect(entry.href)}
              className={cn("rd-toc-item", active && "rd-toc-item-active")}
              style={{ paddingLeft: `${0.85 + depth * 0.9}rem` }}
            >
              {entry.label}
            </button>
            {entry.subitems && entry.subitems.length > 0 && (
              <TocList
                entries={entry.subitems}
                depth={depth + 1}
                currentChapter={currentChapter}
                onSelect={onSelect}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Slide-over table of contents for EPUBs. */
export function TocDrawer({ toc, currentChapter, onSelect, onClose }: TocDrawerProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="rd-drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label="Table of contents" data-testid="toc-drawer" className="rd-drawer">
        <div className="rd-drawer-head">
          <span className="rd-drawer-title">
            <ListTree className="h-4 w-4" />
            Contents
          </span>
          <button type="button" onClick={onClose} aria-label="Close table of contents" className="rd-icon-btn">
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav className="rd-drawer-body" aria-label="Chapters">
          {toc.length === 0 ? (
            <p className="rd-hint">This book didn't include a table of contents.</p>
          ) : (
            <TocList entries={toc} depth={0} currentChapter={currentChapter} onSelect={onSelect} />
          )}
        </nav>
      </aside>
    </div>
  );
}
