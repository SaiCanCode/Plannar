import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Book,
  BookOpen,
  BookOpenText,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { WidgetLink } from "@/components/ui/WidgetLink";
import { useBooks } from "@/hooks/useBooks";
import { useBookFiles } from "@/hooks/useBookFiles";
import { cn } from "@/lib/utils";
import type { Book as BookModel } from "@/types";
import {
  deleteBookFile,
  saveBookFile,
  type EbookFormat,
} from "@/lib/readerDb";
import {
  EBOOK_ACCEPT,
  EMPTY_META,
  detectEbookFormat,
  ebookFormatLabel,
  extractEbookMeta,
  formatBytes,
  looksLikeFormat,
  titleFromFileName,
  validateEbookFile,
  type EbookMeta,
} from "@/lib/ebook";

export interface BookItem {
  id: string;
  title: string;
  author: string;
  coverUrl: string | null;
  totalPages: number | null;
  pagesRead: number;
  status: "reading" | "completed" | "paused";
}

const STATUS_LABEL: Record<string, string> = {
  reading: "Reading",
  completed: "Finished",
  paused: "Paused",
};

type BookStatus = BookModel["status"];

function toInt(value: string, fallback = 0): number {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function BookTracker({ className, showLink = true }: { className?: string; showLink?: boolean }) {
  const navigate = useNavigate();
  const { books, loading, addBook, updateBook, deleteBook } = useBooks();
  const { files } = useBookFiles();

  // New-book form
  const [newTitle, setNewTitle] = useState("");
  const [newAuthor, setNewAuthor] = useState("");
  const [newPages, setNewPages] = useState("");
  const [newFile, setNewFile] = useState<File | null>(null);
  const [newFileFormat, setNewFileFormat] = useState<EbookFormat | null>(null);
  const [newFileMeta, setNewFileMeta] = useState<EbookMeta | null>(null);
  const [newFileBusy, setNewFileBusy] = useState(false);
  const [newFileError, setNewFileError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const newFileInputRef = useRef<HTMLInputElement | null>(null);

  // Inline progress editor
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPages, setEditPages] = useState("");
  const [editTotal, setEditTotal] = useState("");
  const [editStatus, setEditStatus] = useState<BookStatus>("reading");

  // eBook attach/replace/remove (existing books)
  const [fileBusyId, setFileBusyId] = useState<string | null>(null);
  const [fileError, setFileError] = useState<{ id: string; message: string } | null>(null);

  const readingCount = books.filter((b) => b.status === "reading").length;

  /* ---------------- new book with optional eBook file ---------------- */

  const resetNewFileInput = () => {
    if (newFileInputRef.current) newFileInputRef.current.value = "";
  };

  const handleNewFile = async (file: File | null) => {
    setNewFileError(null);
    if (!file) {
      setNewFile(null);
      setNewFileFormat(null);
      setNewFileMeta(null);
      return;
    }
    const validation = validateEbookFile(file);
    const format = detectEbookFormat(file.name, file.type);
    if (validation || !format) {
      setNewFileError(validation ?? "Unsupported file.");
      setNewFile(null);
      setNewFileFormat(null);
      setNewFileMeta(null);
      resetNewFileInput();
      return;
    }
    setNewFile(file);
    setNewFileFormat(format);
    setNewFileMeta(null);
    setNewFileBusy(true);
    try {
      const buffer = await file.arrayBuffer();
      if (!looksLikeFormat(buffer, format)) {
        setNewFileError(`That doesn't look like a valid ${ebookFormatLabel(format)} file.`);
        setNewFile(null);
        setNewFileFormat(null);
        resetNewFileInput();
        return;
      }
      const meta = await extractEbookMeta(buffer, format, file.name);
      setNewFileMeta(meta);
      // Autofill only what the reader hasn't typed yet.
      if (meta.title && !newTitle.trim()) setNewTitle(meta.title);
      if (meta.author && !newAuthor.trim()) setNewAuthor(meta.author);
      if (meta.pages && !newPages.trim()) setNewPages(String(meta.pages));
    } catch {
      setNewFileMeta(EMPTY_META);
    } finally {
      setNewFileBusy(false);
    }
  };

  const clearNewFile = () => {
    setNewFile(null);
    setNewFileFormat(null);
    setNewFileMeta(null);
    setNewFileError(null);
    resetNewFileInput();
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adding || newFileBusy) return;
    const title = newTitle.trim() || (newFile ? titleFromFileName(newFile.name) : "");
    if (!title) return;
    setAdding(true);
    setNewFileError(null);
    const total = newPages.trim() ? Math.max(1, toInt(newPages)) : newFileMeta?.pages ?? null;
    const created = await addBook({
      title,
      author: newAuthor.trim(),
      coverUrl: newFileMeta?.coverDataUrl ?? null,
      totalPages: total,
      pagesRead: 0,
      status: "reading",
    });
    if (!created) {
      setAdding(false);
      setNewFileError("Couldn't save the book. Check your connection and try again.");
      return;
    }
    let fileSaveError: string | null = null;
    if (newFile && newFileFormat) {
      try {
        const buffer = await newFile.arrayBuffer();
        await saveBookFile({
          bookId: created.id,
          name: newFile.name,
          format: newFileFormat,
          size: newFile.size,
          data: buffer,
          estimatedPages: newFileMeta?.pages ?? null,
          title: newFileMeta?.title ?? null,
          author: newFileMeta?.author ?? null,
        });
      } catch (error) {
        console.error("Failed to store eBook file:", error);
        fileSaveError = "Book saved, but the eBook file couldn't be stored on this device.";
      }
    }
    setNewTitle("");
    setNewAuthor("");
    setNewPages("");
    setNewFile(null);
    setNewFileFormat(null);
    setNewFileMeta(null);
    resetNewFileInput();
    setNewFileError(fileSaveError);
    setAdding(false);
  };

  /* ---------------- attach / remove file on an existing book ---------------- */

  const handleAttachFile = async (book: BookModel, file: File | null) => {
    if (!file) return;
    setFileError(null);
    const validation = validateEbookFile(file);
    const format = detectEbookFormat(file.name, file.type);
    if (validation || !format) {
      setFileError({ id: book.id, message: validation ?? "Unsupported file." });
      return;
    }
    setFileBusyId(book.id);
    try {
      const buffer = await file.arrayBuffer();
      if (!looksLikeFormat(buffer, format)) {
        setFileError({
          id: book.id,
          message: `That doesn't look like a valid ${ebookFormatLabel(format)} file.`,
        });
        return;
      }
      const meta = await extractEbookMeta(buffer, format, file.name);
      await saveBookFile({
        bookId: book.id,
        name: file.name,
        format,
        size: file.size,
        data: buffer,
        estimatedPages: meta.pages,
        title: meta.title,
        author: meta.author,
      });
      if (meta.pages) {
        // The real file is the source of truth for page count, so align the
        // book's totals with it and clamp any older progress that no longer fits.
        const pagesRead = Math.min(book.pagesRead ?? 0, meta.pages);
        const patch: Partial<BookModel> = {};
        if (book.totalPages !== meta.pages) patch.totalPages = meta.pages;
        if (pagesRead !== (book.pagesRead ?? 0)) patch.pagesRead = pagesRead;
        if (pagesRead >= meta.pages && book.status !== "completed") patch.status = "completed";
        if (!book.coverUrl && meta.coverDataUrl) patch.coverUrl = meta.coverDataUrl;
        if (!book.author && meta.author) patch.author = meta.author;
        if (editingId === book.id) {
          setEditTotal(String(meta.pages));
          setEditPages(String(pagesRead));
        }
        if (Object.keys(patch).length) await updateBook(book.id, patch);
      } else {
        const patch: Partial<BookModel> = {};
        if (!book.coverUrl && meta.coverDataUrl) patch.coverUrl = meta.coverDataUrl;
        if (!book.author && meta.author) patch.author = meta.author;
        if (Object.keys(patch).length) await updateBook(book.id, patch);
      }
    } catch (error) {
      console.error("Failed to attach eBook:", error);
      setFileError({ id: book.id, message: "Couldn't store that eBook on this device. Try again." });
    } finally {
      setFileBusyId(null);
    }
  };

  const handleRemoveFile = async (book: BookModel) => {
    if (
      !window.confirm(
        `Remove the eBook file from "${book.title}"?\n\nYour progress stays, but you'll need to attach the file again to keep reading.`
      )
    ) {
      return;
    }
    setFileError(null);
    setFileBusyId(book.id);
    try {
      await deleteBookFile(book.id);
    } catch (error) {
      console.error("Failed to remove eBook:", error);
      setFileError({ id: book.id, message: "Couldn't remove the eBook file. Try again." });
    } finally {
      setFileBusyId(null);
    }
  };

  /* ---------------- progress editor ---------------- */

  const startEdit = (book: BookModel) => {
    setFileError(null);
    setEditingId(editingId === book.id ? null : book.id);
    setEditPages(String(book.pagesRead ?? 0));
    setEditTotal(book.totalPages ? String(book.totalPages) : "");
    setEditStatus(book.status);
  };

  const saveEdit = async (e: React.FormEvent, book: BookModel) => {
    e.preventDefault();
    const total = editTotal.trim() ? Math.max(1, toInt(editTotal)) : null;
    let pages = toInt(editPages);
    if (total !== null) pages = Math.min(pages, total);
    const status: BookStatus = total !== null && pages >= total ? "completed" : editStatus;
    await updateBook(book.id, { pagesRead: pages, totalPages: total, status });
    setEditingId(null);
  };

  const handleDelete = (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}" from your library?\n\nThis can't be undone.`)) return;
    if (editingId === id) setEditingId(null);
    deleteBook(id);
  };

  const header = (badge: React.ReactNode) => (
    <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
      <div className="flex items-center gap-2.5">
        <span className="icon-tile icon-tile-soft">
          <BookOpen className="h-4 w-4" />
        </span>
        <div>
          <CardTitle className="text-sm">Reading</CardTitle>
          <p className="text-[11px] text-muted">A few pages a day.</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {badge}
        {showLink && <WidgetLink to="/library" label="Open Library page" className="-mr-1.5" />}
      </div>
    </CardHeader>
  );

  if (loading) {
    return (
      <Card className={cn("flex h-full flex-col", className)}>
        {header(<Badge variant="muted">Loading.</Badge>)}
        <CardContent>
          <div className="flex h-40 items-center justify-center text-sm text-muted">Loading books.</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("flex h-full flex-col", className)}>
      {header(
        <Badge variant={readingCount > 0 ? "accent" : "muted"}>
          {readingCount > 0 ? `${readingCount} in progress` : `${books.length} saved`}
        </Badge>
      )}

      <CardContent className="flex flex-1 flex-col">
        {books.length === 0 ? (
          <div className="panel flex flex-1 flex-col items-center justify-center gap-1.5 px-4 py-7 text-center">
            <span className="icon-tile icon-tile-soft !h-10 !w-10 !rounded-xl">
              <BookOpen className="h-5 w-5" />
            </span>
            <p className="text-sm font-medium text-ink">No books in progress</p>
            <p className="max-w-[240px] text-xs leading-relaxed text-muted">
              Add what you're reading and track your pages — or attach an EPUB, PDF or TXT and read it right here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {books.map((book) => {
              const totalPages = book.totalPages ? Number(book.totalPages) : null;
              const pagesRead = Number(book.pagesRead) || 0;
              const pct = totalPages
                ? Math.max(0, Math.min(100, Math.round((pagesRead / totalPages) * 100)))
                : 0;
              const isDone = book.status === "completed";
              const isEditing = editingId === book.id;
              const file = files[book.id];
              const busy = fileBusyId === book.id;
              return (
                <div key={book.id} className="panel panel-hover p-2.5">
                  <div className="flex items-center gap-3">
                    <div className="book-cover flex h-16 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md">
                      {book.coverUrl ? (
                        <img src={book.coverUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Book className="h-5 w-5 text-white/90" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold leading-5 text-ink">{book.title}</div>
                      <div className="truncate text-[11px] text-muted">{book.author || "Unknown author"}</div>
                      <div className="progress-track mt-2 !h-1.5">
                        <div
                          className={isDone ? "progress-fill progress-fill-success" : "progress-fill"}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                        <span className="min-w-0 truncate font-semibold text-muted">
                          {totalPages ? `${pct}% · ${pagesRead}/${totalPages} pages` : `${pagesRead} pages read`}
                        </span>
                        <span
                          className={cn(
                            "shrink-0 font-semibold",
                            isDone ? "text-success" : book.status === "paused" ? "text-muted" : "text-accent"
                          )}
                        >
                          {STATUS_LABEL[book.status] ?? book.status}
                        </span>
                      </div>

                      {file && (
                        <div className="mt-2 flex min-w-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/read/${book.id}`)}
                            aria-label={`Read "${book.title}" in focus mode`}
                            className="btn btn-soft btn-sm !h-8 shrink-0 !px-2.5 !text-xs"
                          >
                            <BookOpenText className="h-3.5 w-3.5" />
                            Read now
                          </button>
                          <span
                            className="min-w-0 truncate text-[10px] font-semibold uppercase tracking-wide text-muted"
                            title={file.name}
                          >
                            {ebookFormatLabel(file.format)} · {formatBytes(file.size)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => startEdit(book)}
                        aria-label={isEditing ? `Close editor for "${book.title}"` : `Update progress for "${book.title}"`}
                        aria-expanded={isEditing}
                        title={isEditing ? "Close editor" : "Update pages"}
                        className="icon-ghost-btn icon-ghost-btn-edit !h-7 !w-7"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(book.id, book.title)}
                        aria-label={`Delete book "${book.title}"`}
                        title="Delete book"
                        className="icon-ghost-btn !h-7 !w-7"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <form onSubmit={(e) => saveEdit(e, book)} className="mt-3 space-y-2.5 border-t border-border pt-3">
                      <div className="grid grid-cols-3 gap-2">
                        <label className="block min-w-0">
                          <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                            Pages read
                          </span>
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            aria-label={`Pages read in "${book.title}"`}
                            value={editPages}
                            onChange={(e) => setEditPages(e.target.value)}
                            className="input mt-1 !h-9 !px-2.5 !text-xs"
                          />
                        </label>
                        <label className="block min-w-0">
                          <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                            Total pages
                          </span>
                          <input
                            type="number"
                            min={1}
                            inputMode="numeric"
                            placeholder="Optional"
                            aria-label={`Total pages of "${book.title}"`}
                            value={editTotal}
                            onChange={(e) => setEditTotal(e.target.value)}
                            className="input mt-1 !h-9 !px-2.5 !text-xs"
                          />
                        </label>
                        <label className="block min-w-0">
                          <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                            Status
                          </span>
                          <select
                            aria-label={`Reading status of "${book.title}"`}
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as BookStatus)}
                            className="input mt-1 !h-9 !px-2 !text-xs"
                          >
                            <option value="reading">Reading</option>
                            <option value="paused">Paused</option>
                            <option value="completed">Finished</option>
                          </select>
                        </label>
                      </div>

                      <div className="rounded-xl border border-border px-3 py-2.5 tint-muted">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted" />
                            {busy ? (
                              <span className="text-[11px] font-semibold text-muted">Reading file…</span>
                            ) : file ? (
                              <span className="min-w-0 truncate text-[11px] text-muted" title={file.name}>
                                <span className="font-bold uppercase text-ink">{ebookFormatLabel(file.format)}</span>{" "}
                                · {file.name} · {formatBytes(file.size)}
                              </span>
                            ) : (
                              <span className="text-[11px] text-muted">
                                No eBook attached — add an EPUB, PDF or TXT to read here.
                              </span>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <label
                              className={cn(
                                "btn btn-ghost btn-sm !h-7 cursor-pointer !px-2 !text-[11px]",
                                busy && "pointer-events-none opacity-50"
                              )}
                            >
                              <Upload className="h-3 w-3" />
                              {file ? "Replace" : "Attach eBook"}
                              <input
                                type="file"
                                accept={EBOOK_ACCEPT}
                                aria-label={`${file ? "Replace" : "Attach"} eBook file for "${book.title}"`}
                                className="sr-only"
                                onChange={(e) => {
                                  const picked = e.target.files?.[0] ?? null;
                                  e.target.value = "";
                                  void handleAttachFile(book, picked);
                                }}
                              />
                            </label>
                            {file && (
                              <button
                                type="button"
                                onClick={() => void handleRemoveFile(book)}
                                disabled={busy}
                                aria-label={`Remove eBook file from "${book.title}"`}
                                title="Remove eBook file"
                                className="icon-ghost-btn !h-7 !w-7"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        {fileError?.id === book.id && (
                          <p role="alert" className="mt-2 text-[11px] font-medium text-danger">
                            {fileError.message}
                          </p>
                        )}
                      </div>

                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                          Cancel
                        </Button>
                        <Button type="submit" variant="primary" size="sm">
                          Save progress
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleAdd} className="mt-4 space-y-2 border-t border-border pt-4">
          <Input
            aria-label="Book title"
            placeholder="New book title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <Input
                aria-label="Author"
                placeholder="Author"
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
              />
            </div>
            <div className="w-[4.75rem] shrink-0">
              <Input
                aria-label="Total pages"
                type="number"
                min={1}
                inputMode="numeric"
                placeholder="Pages"
                value={newPages}
                onChange={(e) => setNewPages(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              aria-label="Add book"
              disabled={adding || newFileBusy}
              className="shrink-0 !px-3.5"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              Add
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {newFile ? (
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-border px-2.5 py-1.5 tint-muted">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg tint-accent text-accent">
                  <Paperclip className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-ink" title={newFile.name}>
                  {newFileBusy ? "Reading file details…" : (
                    <>
                      <span className="font-bold uppercase text-accent">{newFileFormat ? ebookFormatLabel(newFileFormat) : "eBook"}</span>{" "}
                      · {newFile.name} · {formatBytes(newFile.size)}
                    </>
                  )}
                </span>
                {!adding && !newFileBusy && (
                  <button
                    type="button"
                    onClick={clearNewFile}
                    aria-label="Remove selected eBook file"
                    title="Remove file"
                    className="icon-ghost-btn !h-6 !w-6"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            ) : (
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border px-2.5 py-1.5 text-[11px] font-semibold text-muted transition-colors hover:border-accent hover:text-accent">
                <Paperclip className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Attach eBook to read here — EPUB, PDF or TXT (optional)</span>
                <input
                  ref={newFileInputRef}
                  type="file"
                  accept={EBOOK_ACCEPT}
                  aria-label="eBook file"
                  className="sr-only"
                  onChange={(e) => {
                    const picked = e.target.files?.[0] ?? null;
                    void handleNewFile(picked);
                  }}
                />
              </label>
            )}
          </div>
          {newFile && !newFileBusy && newFileMeta && (newFileMeta.title || newFileMeta.author || newFileMeta.pages) && (
            <p className="text-[10px] leading-relaxed text-muted">
              {newFileMeta.title ? `“${newFileMeta.title}”` : ""}
              {newFileMeta.author ? ` by ${newFileMeta.author}` : ""}
              {newFileMeta.pages ? ` · ${newFileMeta.pages} pages detected` : ""}
              {" — edit the fields above if you like."}
            </p>
          )}
          {newFile && !newFileBusy && newFileMeta === EMPTY_META && (
            <p className="text-[10px] leading-relaxed text-muted">
              Couldn't read the book details from this file — you can still add it and read it.
            </p>
          )}
          {newFileError && (
            <p role="alert" className="text-[11px] font-medium text-danger">
              {newFileError}
            </p>
          )}
          <p className="flex items-center gap-1.5 text-[10px] leading-relaxed text-muted">
            <Upload className="h-3 w-3 shrink-0" />
            eBook files stay private on this device. Opening one takes PLANNAR into reading focus mode.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
