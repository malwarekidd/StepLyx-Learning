import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { validateProfileImage, type ProfileFormValues, type ProfileImageKind } from "@/lib/profile";

const PROFILE_SELECT = "nickname, display_name, bio, avatar_url, banner_url";

type ProfileRow = {
  nickname: string | null;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  banner_url: string | null;
};

export type ProfileDto = {
  nickname: string;
  bio: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
};

export async function signProfileImagePaths(
  supabase: SupabaseClient<Database>,
  paths: (string | null)[],
): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  const urls = new Map<string, string>();
  if (!unique.length) return urls;
  const { data, error } = await supabase.storage.from("profile-images").createSignedUrls(unique, 3600);
  if (error) throw new Error("Şəkillər yüklənmədi. Yenidən cəhd et.");
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}

async function toProfileDto(supabase: SupabaseClient<Database>, row: ProfileRow): Promise<ProfileDto> {
  const urls = await signProfileImagePaths(supabase, [row.avatar_url, row.banner_url]);
  return {
    nickname: row.nickname ?? row.display_name,
    bio: row.bio,
    avatarUrl: row.avatar_url ? (urls.get(row.avatar_url) ?? null) : null,
    bannerUrl: row.banner_url ? (urls.get(row.banner_url) ?? null) : null,
  };
}

export async function getOwnProfile(supabase: SupabaseClient<Database>, userId: string): Promise<ProfileDto> {
  const { data, error } = await supabase.from("profiles").select(PROFILE_SELECT).eq("id", userId).maybeSingle();
  if (error) throw new Error("Profil məlumatları oxunmadı. Yenidən cəhd et.");
  if (!data) throw new Error("Profil tapılmadı.");
  return toProfileDto(supabase, data);
}

async function uploadProfileImage(
  supabase: SupabaseClient<Database>,
  userId: string,
  kind: ProfileImageKind,
  file: File,
): Promise<string> {
  const invalid = validateProfileImage(file, kind);
  if (invalid) throw new Error(invalid);
  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const path = `${userId}/${kind}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("profile-images").upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw new Error("Şəkil yüklənmədi. Yenidən cəhd et.");
  return path;
}

export async function saveOwnProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: ProfileFormValues & { avatar: File | null; banner: File | null },
): Promise<ProfileDto> {
  const { data: current, error: currentError } = await supabase
    .from("profiles")
    .select("avatar_url, banner_url")
    .eq("id", userId)
    .maybeSingle();
  if (currentError) throw new Error("Profil məlumatları oxunmadı. Yenidən cəhd et.");
  if (!current) throw new Error("Profil tapılmadı.");

  const avatarPath = input.avatar ? await uploadProfileImage(supabase, userId, "avatar", input.avatar) : current.avatar_url;
  const bannerPath = input.banner ? await uploadProfileImage(supabase, userId, "banner", input.banner) : current.banner_url;
  const { data: updated, error } = await supabase
    .from("profiles")
    .update({
      nickname: input.nickname,
      bio: input.bio,
      avatar_url: avatarPath,
      banner_url: bannerPath,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .select(PROFILE_SELECT)
    .single();

  if (error?.code === "23505") throw new Error("Bu ləqəb artıq istifadə olunur. Başqa ləqəb seç.");
  if (error) throw new Error("Profil saxlanılmadı. Yenidən cəhd et.");
  return toProfileDto(supabase, updated);
}
