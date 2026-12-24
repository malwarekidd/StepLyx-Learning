import { z } from "zod";

export type ProfileImageKind = "avatar" | "banner";

export const profileFormSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(3, "Ləqəb ən azı 3 simvol olmalıdır.")
    .max(20, "Ləqəb maksimum 20 simvol ola bilər."),
  bio: z.string().trim().max(160, "Bio maksimum 160 simvol ola bilər."),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export function validateProfileImage(
  file: { name: string; type: string; size: number },
  kind: ProfileImageKind,
): string | null {
  const label = kind === "avatar" ? "Profil şəkli" : "Banner";
  if (file.type !== "image/jpeg" && file.type !== "image/png" && file.type !== "image/webp") {
    return `${label} yalnız JPG, PNG və ya WebP formatında olmalıdır.`;
  }
  if (file.size <= 0) return `${label} boş fayl ola bilməz.`;
  const max = kind === "avatar" ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
  if (file.size > max) return `${label} maksimum ${kind === "avatar" ? "2 MB" : "5 MB"} ola bilər.`;
  return null;
}
