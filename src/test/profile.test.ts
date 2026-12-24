import { describe, expect, it } from "vitest";

import { profileFormSchema, validateProfileImage } from "@/lib/profile";

describe("profile validation", () => {
  it("accepts a trimmed nickname and bio", () => {
    expect(profileFormSchema.parse({ nickname: "  Ayxan  ", bio: "  Salam  " })).toEqual({ nickname: "Ayxan", bio: "Salam" });
  });

  it("rejects nicknames outside 3–20 characters", () => {
    expect(profileFormSchema.safeParse({ nickname: "ab", bio: "" }).success).toBe(false);
    expect(profileFormSchema.safeParse({ nickname: "a".repeat(21), bio: "" }).success).toBe(false);
  });

  it("rejects a bio over 160 characters", () => {
    expect(profileFormSchema.safeParse({ nickname: "Ayxan", bio: "a".repeat(161) }).success).toBe(false);
  });

  it("accepts JPG, PNG and WebP images within the avatar limit", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) {
      expect(validateProfileImage({ name: "avatar", type, size: 2 * 1024 * 1024 }, "avatar")).toBeNull();
    }
  });

  it("rejects unsupported formats and oversized images", () => {
    expect(validateProfileImage({ name: "avatar.gif", type: "image/gif", size: 100 }, "avatar")).toContain("JPG, PNG");
    expect(validateProfileImage({ name: "avatar.png", type: "image/png", size: 2 * 1024 * 1024 + 1 }, "avatar")).toContain("2 MB");
    expect(validateProfileImage({ name: "banner.png", type: "image/png", size: 5 * 1024 * 1024 + 1 }, "banner")).toContain("5 MB");
  });
});
