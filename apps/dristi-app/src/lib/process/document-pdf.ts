import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

import { buildProcessDocument } from "./document";
import type { CourtProcess } from "./types";

/*
 * The process paper as a one-page A4 PDF, for the sandbox until the backend serves the
 * signed document (`TPL-01`). Same words as `buildProcessDocument`; the layout follows
 * the paper the court prints: court and case centred, the title, the body, the date and
 * the signature line at the foot.
 */

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 72;
const INK = rgb(0.1, 0.1, 0.1);
const MUTED = rgb(0.38, 0.38, 0.38);

/** Standard fonts carry WinAnsi only: anything else would throw, so it is replaced. */
function safe(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E -ÿ–—•…]/g, "?");
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of safe(text).split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function buildProcessPdf(process: CourtProcess): Promise<Blob> {
  const paper = buildProcessDocument(process);
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${paper.title} · ${paper.caseNumber}`);
  const regular = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const page = pdf.addPage(A4);
  const width = A4[0] - MARGIN * 2;
  let y = A4[1] - MARGIN;

  const centred = (text: string, font: PDFFont, size: number) => {
    const value = safe(text);
    page.drawText(value, {
      x: (A4[0] - font.widthOfTextAtSize(value, size)) / 2,
      y,
      size,
      font,
      color: INK,
    });
    y -= size * 1.5;
  };
  const block = (text: string, size = 12, color = INK) => {
    for (const line of wrap(text, regular, size, width)) {
      page.drawText(line, { x: MARGIN, y, size, font: regular, color });
      y -= size * 1.45;
    }
    y -= size * 0.8;
  };

  centred(paper.court, bold, 12);
  centred(paper.caseLine, regular, 12);
  centred(paper.caseName, regular, 12);
  y -= 18;
  centred(paper.title, bold, 16);
  y -= 12;
  if (paper.addressee) block(paper.addressee);
  for (const paragraph of paper.paragraphs) block(paragraph);
  block(paper.channel);
  block(paper.dated, 12, MUTED);
  const signature = safe(paper.signature);
  page.drawText(signature, {
    x: A4[0] - MARGIN - regular.widthOfTextAtSize(signature, 12),
    y: Math.min(y - 24, MARGIN + 24),
    size: 12,
    font: regular,
    color: MUTED,
  });

  const bytes = await pdf.save();
  return new Blob([bytes.slice().buffer], { type: "application/pdf" });
}
