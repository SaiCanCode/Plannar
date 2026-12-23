import {
  forwardRef,
  Fragment,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { countWords, estimatePagesFromWords } from "@/lib/ebook";
import type { ReaderEngineHandle, ReaderEngineProps } from "./types";

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/* ------------------------------------------------------------------ */
/* Tiny, safe Markdown renderer (no HTML injection)                    */
/* ------------------------------------------------------------------ */

const INLINE_PATTERN = /(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\))/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  INLINE_PATTERN.lastIndex = 0;
  let index = 0;
  while ((match = INLINE_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index++}`;
    if (token.startsWith("**") || token.startsWith("__")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      nodes.push(
        <code key={key} className="rd-inline-code">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("[")) {
      const close = token.indexOf("](");
      const label = token.slice(1, close);
      const href = token.slice(close + 2, -1);
      nodes.push(
        <a key={key} href={href} target="_blank" rel="noreferrer noopener" className="rd-link">
          {label}
        </a>
      );
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

type MdBlock =
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "quote"; lines: string[] }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "code"; lines: string[] }
  | { kind: "hr" };

function parseMarkdown(source: string): MdBlock[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: MdBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const fence = line.match(/^\s*```/);
    if (fence) {
      i += 1;
      const code: string[] = [];
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push({ kind: "code", lines: code });
      continue;
    }
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (heading) {
      blocks.push({ kind: "heading", level: heading[1].length, text: heading[2] });
      i += 1;
      continue;
    }
    if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      blocks.push({ kind: "hr" });
      i += 1;
      continue;
    }
    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      blocks.push({ kind: "quote", lines: quote });
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ""));
        i += 1;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""));
        i += 1;
      }
      blocks.push({ kind: "ol", items });
      continue;
    }
    const para: string[] = [line.trim()];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*(```|#{1,6}\s|>|[-*+]\s+|\d+[.)]\s+)/.test(lines[i]) &&
      !/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ kind: "paragraph", text: para.join(" ") });
  }
  return blocks;
}

function MarkdownView({ source }: { source: string }) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return (
    <>
      {blocks.map((block, index) => {
        const key = `b-${index}`;
        switch (block.kind) {
          case "heading": {
            const level = Math.min(4, Math.max(2, block.level));
            const Tag = (`h${level}` as unknown) as "h2";
            return (
              <Tag key={key} className="rd-md-heading">
                {renderInline(block.text, key)}
              </Tag>
            );
          }
          case "paragraph":
            return (
              <p key={key} className="rd-md-p">
                {renderInline(block.text, key)}
              </p>
            );
          case "quote":
            return (
              <blockquote key={key} className="rd-md-quote">
                {block.lines.map((line, j) => (
                  <p key={`${key}-${j}`}>{renderInline(line, `${key}-${j}`)}</p>
                ))}
              </blockquote>
            );
          case "ul":
            return (
              <ul key={key} className="rd-md-list rd-md-ul">
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`}>{renderInline(item, `${key}-${j}`)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={key} className="rd-md-list rd-md-ol">
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`}>{renderInline(item, `${key}-${j}`)}</li>
                ))}
              </ol>
            );
          case "code":
            return (
              <pre key={key} className="rd-md-code">
                <code>{block.lines.join("\n")}</code>
              </pre>
            );
          case "hr":
            return <hr key={key} className="rd-md-hr" />;
          default:
            return <Fragment key={key} />;
        }
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Reader                                                              */
/* ------------------------------------------------------------------ */

/**
 * TXT / Markdown renderer: a continuous scrolling column with a viewport
 * based pager (one screen = one "page" for Next / Previous). Reading progress
 * is measured against a word-count page estimate so the Library stays in sync.
 */
export const TextReader = forwardRef<ReaderEngineHandle, ReaderEngineProps>(function TextReader(props, ref) {
  const { data, format, prefs, initialLocation, onPosition, onReady } = props;

  const text = useMemo(() => {
    try {
      return new TextDecoder("utf-8", { fatal: false }).decode(data).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    } catch {
      return "";
    }
  }, [data]);

  const estimatedPages = useMemo(() => Math.max(1, estimatePagesFromWords(countWords(text))), [text]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef(0);
  const callbacksRef = useRef({ onPosition, onReady });
  callbacksRef.current = { onPosition, onReady };
  const initialScrollRef = useRef(initialLocation.scroll ?? null);
  const estimatedRef = useRef(estimatedPages);
  estimatedRef.current = estimatedPages;

  const report = () => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const scrollTop = Math.min(maxScroll, Math.max(0, el.scrollTop));
    const percent = maxScroll <= 0 ? 1 : clamp01(scrollTop / maxScroll);
    const totalDisplay = Math.max(1, Math.ceil(el.scrollHeight / Math.max(1, el.clientHeight)));
    const currentDisplay = scrollTop >= maxScroll - 2 ? totalDisplay : Math.min(totalDisplay, Math.floor(scrollTop / Math.max(1, el.clientHeight)) + 1);
    const total = estimatedRef.current;
    callbacksRef.current.onPosition({
      location: { scroll: el.scrollTop },
      percent,
      totalPages: total,
      pagesRead: Math.round(percent * total),
      displayPage: currentDisplay,
      displayTotalPages: totalDisplay,
    });
  };

  const scrollByPage = (direction: 1 | -1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(180, el.clientHeight * 0.9) * direction;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    try {
      el.scrollBy({ top: step, behavior: reduce ? "auto" : "smooth" });
    } catch {
      el.scrollTop += step;
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      next: () => scrollByPage(1),
      prev: () => scrollByPage(-1),
      goTo: (target) => {
        const el = scrollRef.current;
        if (!el) return;
        if (typeof target === "number") {
          el.scrollTo({ top: Math.max(0, (target - 1) * el.clientHeight), behavior: "auto" });
          report();
        }
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  /* Restore the saved scroll offset once, then announce readiness. */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const saved = initialScrollRef.current;
    if (saved && saved > 0) {
      requestAnimationFrame(() => {
        el.scrollTop = Math.min(saved, Math.max(0, el.scrollHeight - el.clientHeight));
        report();
      });
    } else {
      report();
    }
    callbacksRef.current.onReady?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  /* Recompute pager numbers when typography or viewport size changes. */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let timer = 0;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(report, 120);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, prefs.fontSize, prefs.lineHeight, prefs.font, prefs.width]);

  useEffect(() => {
    return () => cancelAnimationFrame(frameRef.current);
  }, []);

  const handleScroll = () => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      report();
    });
  };

  return (
    <div
      ref={scrollRef}
      className="text-reader"
      data-testid="text-reader"
      data-format={format}
      onScroll={handleScroll}
      tabIndex={-1}
      aria-label="Book text"
    >
      <article
        className="text-page"
        style={{
          fontSize: `${prefs.fontSize}px`,
          lineHeight: prefs.lineHeight,
          fontFamily:
            prefs.font === "serif"
              ? 'Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif'
              : 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
        }}
      >
        {format === "md" ? (
          <MarkdownView source={text} />
        ) : (
          text.split(/\n{2,}/).map((block, index) => (
            <p key={index} className="rd-md-p rd-plain-p">
              {block}
            </p>
          ))
        )}
      </article>
    </div>
  );
});
