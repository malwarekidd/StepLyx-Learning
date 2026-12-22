import { describe, expect, it } from "vitest";
import { isByokVerified, type ByokSettings } from "@/lib/byok";
import { loadCurriculum } from "@/lib/curriculum-store";
import { supabase } from "@/integrations/supabase/client";
import { canSelectPdf, MAX_PDF_BYTES, postLoginPath, validatePdfSize } from "@/lib/upload-policy";

describe("upload prerequisites", () => {
  const settings: ByokSettings = { provider: "gemini", model: "gemini-2.5-flash", apiKey: "test-key", baseUrl: "" };
  it("allows internal AI without a personal key", () => {
    expect(canSelectPdf("builtin", false)).toBe(true);
  });
  it("requires verification only for BYOK", () => {
    expect(canSelectPdf("byok", false)).toBe(false);
    expect(canSelectPdf("byok", true)).toBe(true);
  });
  it("blocks missing and unverified keys", () => {
    expect(isByokVerified(null)).toBe(false);
    expect(isByokVerified(settings)).toBe(false);
  });
  it("unlocks only persisted verified valid settings", () => {
    expect(isByokVerified({ ...settings, verified: true })).toBe(true);
    expect(isByokVerified({ ...settings, apiKey: "", verified: true })).toBe(false);
  });
  it("allows PDFs through exactly 250 MB", () => {
    expect(MAX_PDF_BYTES).toBe(262144000);
    expect(validatePdfSize(250 * 1024 * 1024)).toBeNull();
    expect(validatePdfSize(250 * 1024 * 1024 + 1)).not.toBeNull();
    expect(validatePdfSize(21 * 1024 * 1024)).toBeNull();
  });
});

describe("post-login workspace", () => {
  it("defaults to upload rather than the sample path", () => {
    expect(postLoginPath()).toBe("/upload");
    expect(postLoginPath("/learn")).toBe("/upload");
    expect(postLoginPath("//external.test")).toBe("/upload");
    expect(postLoginPath("/lesson/my-lesson")).toBe("/lesson/my-lesson");
  });
  it("does not load sample data for a missing active curriculum", async () => {
    const result = await loadCurriculum(supabase, null);
    expect(result.key).toBe("");
    expect(result.curriculum.units).toEqual([]);
  });
});