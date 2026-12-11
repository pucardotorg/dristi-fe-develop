"use client";

/**
 * Reading uploaded files back for display: object URLs for images, page-1 renders for
 * PDFs, and a hook that gives a screen a displayable image for any stored file.
 * Everything is browser-only and cached by file id for the life of the tab.
 */

import * as React from "react";

import { getCaseFilingRepository, getRepository } from "./data";
import type { StoredFileRef } from "./types";

export function isPdfRef(ref: StoredFileRef | null | undefined): boolean {
  return !!ref && (ref.type === "application/pdf" || ref.ext === "PDF");
}

/** "2.1 MB" / "640 KB" from bytes. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "1:07" from seconds. */
export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * A video file's own duration, read from its metadata via a throwaway `<video>` element.
 * `null` when the browser cannot determine it (unsupported codec, corrupt file) — the
 * caller falls back to a file-size cap in that case, since duration cannot be enforced.
 */
export function readVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = () => done(null);
    video.src = url;
  });
}

const blobCache = new Map<string, Promise<Blob | null>>();

export function getFileBlob(id: string): Promise<Blob | null> {
  let p = blobCache.get(id);
  if (!p) {
    p = getRepository()
      .getFile(id)
      .then((f) => f?.blob ?? null)
      .catch(() => null);
    blobCache.set(id, p);
  }
  return p;
}

export function forgetFile(id: string) {
  blobCache.delete(id);
  const url = urlCache.get(id);
  if (url) {
    URL.revokeObjectURL(url);
    urlCache.delete(id);
  }
  pageCache.delete(id);
}

/** Drop a stored file for good: its cached previews here and its bytes in the file store. */
export function discardStoredFile(id: string) {
  forgetFile(id);
  void getRepository().deleteFile(id);
}

const urlCache = new Map<string, string>();

/** Object URL for the raw bytes (images render directly; PDFs open in an iframe). */
export async function getFileUrl(id: string): Promise<string | null> {
  const hit = urlCache.get(id);
  if (hit) return hit;
  const blob = await getFileBlob(id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urlCache.set(id, url);
  return url;
}

/* ───────────────────────────── PDF rendering ───────────────────────────── */

export type RenderedPage = {
  /** PNG data URL of page 1. */
  dataUrl: string;
  width: number;
  height: number;
  /** Text layer of page 1, when the PDF has one (empty for scans). */
  text: string;
  /** Text items with positions, in page pixel space at the render scale. */
  items: { str: string; x: number; y: number; w: number; h: number }[];
};

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

async function pdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((m) => {
      m.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
      return m;
    });
  }
  return pdfjsPromise;
}

const pageCache = new Map<string, Promise<RenderedPage | null>>();

/**
 * Render a PDF page (page 1 by default) to a PNG (long edge ≈ `maxEdge`px) and pull its text
 * layer. Cached per file id when one is given; a page other than 1 gets its own cache key, so
 * page 1 stays keyed by the bare `cacheId` (what `discardStoredFile` clears).
 */
export function renderPdfFirstPage(
  blob: Blob,
  opts: { maxEdge?: number; cacheId?: string; page?: number } = {},
): Promise<RenderedPage | null> {
  const { maxEdge = 1600, cacheId, page: pageNumber = 1 } = opts;
  const key = cacheId ? (pageNumber === 1 ? cacheId : `${cacheId}#${pageNumber}`) : undefined;
  if (key) {
    const hit = pageCache.get(key);
    if (hit) return hit;
  }
  const p = (async () => {
    try {
      const lib = await pdfjs();
      const data = new Uint8Array(await blob.arrayBuffer());
      const task = lib.getDocument({ data });
      const doc = await task.promise;
      const page = await doc.getPage(Math.min(Math.max(1, pageNumber), doc.numPages));
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(4, maxEdge / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      const content = await page.getTextContent();
      const items: RenderedPage["items"] = [];
      const lines: string[] = [];
      for (const it of content.items) {
        if (!("str" in it)) continue;
        const [a, , , d, e, f] = it.transform as number[];
        const h = Math.abs(d || a) * scale;
        const x = e * scale;
        const y = viewport.height - f * scale - h;
        items.push({ str: it.str, x, y, w: (it.width ?? 0) * scale, h });
        lines.push(it.str + (it.hasEOL ? "\n" : " "));
      }
      const text = lines
        .join("")
        .replace(/[ \t]+\n/g, "\n")
        .trim();
      const out: RenderedPage = {
        dataUrl: canvas.toDataURL("image/png"),
        width: canvas.width,
        height: canvas.height,
        text,
        items,
      };
      await task.destroy();
      return out;
    } catch {
      return null;
    }
  })();
  if (key) pageCache.set(key, p);
  return p;
}

/* ─────────────────────── Documents the case holds, not this browser ─────────────────────── */

const CASE_DOCUMENT_REF_PREFIX = "case-document:";

/**
 * The id a draft gives the file of a document that lives on the backend case and not in this
 * browser (a draft hydrated for a correction). It stands in for a stored upload's id, so a
 * slot can show the document's name and size and a flag can name "the file scrutiny saw";
 * `useFilePreview` streams it from the case instead of reading the local store.
 */
export function caseDocumentRefId(caseDocumentId: string): string {
  return `${CASE_DOCUMENT_REF_PREFIX}${caseDocumentId}`;
}

/** Whether a file id names a document held on the case rather than a local upload. */
export function isCaseDocumentRefId(fileId: string): boolean {
  return fileId.startsWith(CASE_DOCUMENT_REF_PREFIX);
}

/** Extract the case-document id from a case-document ref id, or `null` if it is not one. */
export function parseCaseDocumentRefId(fileId: string): string | null {
  if (!isCaseDocumentRefId(fileId)) return null;
  return fileId.slice(CASE_DOCUMENT_REF_PREFIX.length);
}

/* ───────────────────────────── Preview hook ────────────────────────────── */

export type FilePreview =
  | { status: "loading" }
  | { status: "missing" }
  | {
      status: "ready";
      kind: "image" | "pdf" | "other";
      imageUrl: string | null;
      fileUrl: string | null;
    };

/**
 * A displayable picture of a stored file: the image itself, page 1 of a PDF, or nothing
 * (unsupported type). `fileUrl` is the raw object URL for "open original".
 *
 * The file comes from this browser's own upload (`ref`), or — when the draft was hydrated
 * from the backend and holds no local blob — from the case via `source`
 * (`caseId`/`caseDocumentId`), streamed through the repository. `ref` still carries the
 * name/type hints when both are present.
 */
export function useFilePreview(
  ref: StoredFileRef | null | undefined,
  source?: { caseId: string; caseDocumentId: string } | null,
): FilePreview {
  // A document held on the case has no local blob, whatever stands in for it on the draft.
  const id = ref && !isCaseDocumentRefId(ref.id) ? ref.id : null;
  const type = ref?.type ?? "";
  const ext = ref?.ext ?? "";
  const caseId = source?.caseId ?? null;
  const docId = source?.caseDocumentId ?? null;
  // A local upload is keyed by its file id; a backend document by its case-document id.
  const key = id ?? (docId ? `doc:${docId}` : null);
  // Keyed so a new file reads as "loading" without resetting state in the effect.
  const [result, setResult] = React.useState<{ key: string; preview: FilePreview } | null>(null);

  React.useEffect(() => {
    if (!key) return;
    let cancelled = false;
    let created: string | null = null;
    (async () => {
      let blob: Blob | null = null;
      let fileUrl: string | null = null;
      if (id) {
        blob = await getFileBlob(id);
        if (blob) fileUrl = await getFileUrl(id);
      } else if (caseId && docId) {
        try {
          blob = await getCaseFilingRepository().openDocument(caseId, docId);
        } catch {
          blob = null;
        }
        if (blob) {
          created = URL.createObjectURL(blob);
          fileUrl = created;
        }
      }
      if (cancelled) {
        if (created) URL.revokeObjectURL(created);
        return;
      }
      if (!blob) {
        setResult({ key, preview: { status: "missing" } });
        return;
      }
      const mime = type || blob.type || "";
      if (mime.startsWith("image/")) {
        setResult({ key, preview: { status: "ready", kind: "image", imageUrl: fileUrl, fileUrl } });
        return;
      }
      if (mime === "application/pdf" || ext === "PDF") {
        const page = await renderPdfFirstPage(blob, { cacheId: key });
        if (cancelled) return;
        setResult({
          key,
          preview: { status: "ready", kind: "pdf", imageUrl: page?.dataUrl ?? null, fileUrl },
        });
        return;
      }
      setResult({ key, preview: { status: "ready", kind: "other", imageUrl: null, fileUrl } });
    })();
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [key, id, type, ext, caseId, docId]);

  if (!key) return { status: "missing" };
  return result && result.key === key ? result.preview : { status: "loading" };
}
