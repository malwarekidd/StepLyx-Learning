export const MAX_PDF_BYTES = 250 * 1024 * 1024;

export function canSelectPdf(mode: "builtin" | "byok", verifiedKey: boolean): boolean {
  return mode === "builtin" || verifiedKey;
}

export function validatePdfSize(size: number): string | null {
  return size > MAX_PDF_BYTES ? "Fayl 250 MB-dan böyükdür" : null;
}

export function postLoginPath(path?: string): string {
  if (!path || !path.startsWith("/") || path.startsWith("//")) return "/upload";
  const url = new URL(path, "https://app.local");
  if (["/", "/auth", "/learn"].includes(url.pathname)) return "/upload";
  return url.pathname + url.search;
}