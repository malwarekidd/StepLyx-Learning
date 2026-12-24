import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { profileFormSchema } from "@/lib/profile";

function formText(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function formFile(form: FormData, key: string): File | null {
  const value = form.get(key);
  return value && typeof value !== "string" ? value : null;
}

export const getProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getOwnProfile } = await import("@/lib/profile.server");
    return getOwnProfile(context.supabase, context.userId);
  });

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: FormData) => {
    if (!(input instanceof FormData)) throw new Error("Profil məlumatları düzgün göndərilməyib.");
    const values = profileFormSchema.parse({ nickname: formText(input, "nickname"), bio: formText(input, "bio") });
    return { ...values, avatar: formFile(input, "avatar"), banner: formFile(input, "banner") };
  })
  .handler(async ({ data, context }) => {
    const { saveOwnProfile } = await import("@/lib/profile.server");
    return saveOwnProfile(context.supabase, context.userId, data);
  });
