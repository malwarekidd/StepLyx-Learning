import { buildOutline, textToc, type Heading, type PdfPage } from "@/lib/pdf-structure";
import { validatePdfSize } from "@/lib/upload-policy";

export const PDF_LIMITS = { maxPages: 60, maxChars: 120_000, minChars: 200 };

export class PdfTextError extends Error {
  constructor(
    public kind: "unreadable" | "password" | "scanned",
    message: string,
  ) {
    super(message);
    this.name = "PdfTextError";
  }
}

export const usableLength = (text: string) => text.replace(/\[Səhifə \d+\]/g, "").replace(/\s+/g, "").length;

export async function extractPdfText(file: File, onPage?: (page: number, total: number) => void) {
  const invalidSize = validatePdfSize(file.size);
  if (invalidSize) throw new Error(invalidSize);
  const pdfjs = await import("pdfjs-dist");
  const { default: workerSrc } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let doc;
  try {
    doc = await task.promise;
  } catch (e) {
    if ((e as Error).name === "PasswordException") throw new PdfTextError("password", "PDF şifrə ilə qorunur. Şifrəsiz versiyasını yüklə.");
    throw new PdfTextError("unreadable", "PDF faylı oxunmadı — zədələnmiş və ya PDF olmaya bilər.");
  }

  const pages = doc.numPages;
  const limit = pages;
  const pageTexts: PdfPage[] = [];
  const detected: Heading[] = [];
  let text = "";
  const truncated = false;
  for (let i = 1; i <= limit; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    const pageText = content.items
      .map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : ""))
      .join("")
      .replace(/[ \t]+/g, " ")
      .trim();
    pageTexts.push({ page: i, text: pageText });
    const items = content.items.filter(it => "str" in it);
    const heights = items.map(it => "height" in it ? it.height : 0).filter(h => h > 0).sort((a,b) => a-b);
    const bodyHeight = heights[Math.floor(heights.length / 2)] ?? 12;
    for (const it of items) if ("str" in it && "height" in it && it.height > bodyHeight * 1.2 && it.str.trim().length > 2 && it.str.length < 300) detected.push({ title: it.str.trim(), page: i, level: it.height > bodyHeight * 1.55 ? 1 : 2 });
    if (pageText) text += `[Səhifə ${i}]\n${pageText}\n\n`;
    onPage?.(i, limit);

  }
  const headings: Heading[] = [];
  const walk = async (entries: Awaited<ReturnType<typeof doc.getOutline>>, level = 1): Promise<void> => {
    for (const entry of entries ?? []) {
      let dest = typeof entry.dest === 'string' ? await doc.getDestination(entry.dest) : entry.dest;
      if (!dest?.[0]) throw new PdfTextError('unreadable', 'Mündəricatın səhifə istinadı oxunmadı.');
      const page = typeof dest[0] === 'number' ? dest[0] + 1 : await doc.getPageIndex(dest[0]) + 1;
      headings.push({ title: entry.title.trim(), page, level });
      await walk(entry.items, level + 1);
    }
  };
  await walk(await doc.getOutline());
  const toc = headings.length ? headings : textToc(pageTexts);
  const blank = pageTexts.filter(p => !p.text.trim()).map(p => p.page);
  await task.destroy();
  if (blank.length) throw new PdfTextError('scanned', `Bu səhifələrdə mətn oxunmadı: ${blank.join(', ')}. Heç bir səhifə atlanmadı; mətnli/OCR PDF yüklə.`);
  const outline = buildOutline(toc.length ? toc : detected);

  if (usableLength(text) < PDF_LIMITS.minChars)
    throw new PdfTextError("scanned", "PDF-də oxunan mətn tapılmadı — skan edilmiş (şəkil) PDF ola bilər. Mətni seçilə bilən PDF yüklə və ya daxili AI rejimini seç.");
  return { text, pages, truncated, pageTexts, outline, hasToc: toc.length > 0 };
}
