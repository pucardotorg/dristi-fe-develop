/**
 * Saving one document of a run to the reader's disk: the file itself where the run holds
 * one, otherwise the paper's text, as the product's other composed papers download.
 */
import { localizeForDownload } from "@/lib/court/browser";

/** Hands `blob` to the browser as a download named `filename`. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** A composed paper's text, in the court's download language. */
export function saveText(text: string, name: string): void {
  saveBlob(
    new Blob([localizeForDownload(text)], { type: "text/plain" }),
    `${fileNameOf(name)}.txt`,
  );
}

/** A document's name as a file name: no path separators or characters disks refuse. */
export function fileNameOf(name: string): string {
  const safe = name
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  return safe || "document";
}
