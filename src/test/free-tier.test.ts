import { describe, expect, it } from "vitest";

import { FREE_TIER_ERRORS, freeTierErrorCode, hasFreeTierError } from "@/lib/free-tier";

describe("free Gemini tier", () => {
  it("maps only HTTP 429 to the free-tier quota error", () => {
    expect(freeTierErrorCode(429)).toBe("QUOTA_EXCEEDED");
    expect(freeTierErrorCode(400)).toBeNull();
    expect(freeTierErrorCode(500)).toBeNull();
  });

  it("recognizes server errors without exposing the API key", () => {
    expect(hasFreeTierError(new Error("Request failed: FREE_TIER_UNAVAILABLE"), FREE_TIER_ERRORS.unavailable)).toBe(true);
    expect(hasFreeTierError(new Error("Request failed"), FREE_TIER_ERRORS.quota)).toBe(false);
  });
});
