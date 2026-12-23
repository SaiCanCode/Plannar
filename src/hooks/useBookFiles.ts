import { useCallback, useEffect, useState } from "react";
import {
  listBookFileMetas,
  onReaderChanged,
  type BookFileMeta,
} from "@/lib/readerDb";
import { onDataChanged } from "@/lib/events";

/**
 * Metadata for eBooks stored on this device, keyed by book id.
 * Refreshes whenever a file is attached/removed or a book is deleted.
 */
export function useBookFiles() {
  const [files, setFiles] = useState<Record<string, BookFileMeta>>({});

  const refresh = useCallback(async () => {
    try {
      setFiles(await listBookFileMetas());
    } catch (error) {
      console.error("Failed to read local eBooks:", error);
      setFiles({});
    }
  }, []);

  useEffect(() => {
    void refresh();
    const offReader = onReaderChanged(() => void refresh());
    const offBooks = onDataChanged("books", () => void refresh());
    return () => {
      offReader();
      offBooks();
    };
  }, [refresh]);

  return { files, refresh };
}
