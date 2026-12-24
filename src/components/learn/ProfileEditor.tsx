import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, CheckCircle2, Loader2, UserRound } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { profileFormSchema } from "@/lib/profile";
import { saveProfile } from "@/lib/profile.functions";
import { profileQuery } from "@/lib/queries";
import { validateProfileImage, type ProfileImageKind } from "@/lib/profile";

function useImagePreview(file: File | null, fallback: string): string {
  const [preview, setPreview] = useState(fallback);
  useEffect(() => {
    if (!file) {
      setPreview(fallback);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file, fallback]);
  return preview;
}

export function ProfileEditor() {
  const { data: profile } = useSuspenseQuery(profileQuery());
  const queryClient = useQueryClient();
  const save = useServerFn(saveProfile);
  const [nickname, setNickname] = useState(profile.nickname);
  const [bio, setBio] = useState(profile.bio);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const avatarPreview = useImagePreview(avatarFile, profile.avatarUrl ?? "/default-avatar.svg");
  const bannerPreview = useImagePreview(bannerFile, profile.bannerUrl ?? "/default-banner.svg");

  const mutation = useMutation({
    mutationFn: async (values: { nickname: string; bio: string }) => {
      const form = new FormData();
      form.set("nickname", values.nickname);
      form.set("bio", values.bio);
      if (avatarFile) form.set("avatar", avatarFile);
      if (bannerFile) form.set("banner", bannerFile);
      return save({ data: form });
    },
    onSuccess: async () => {
      setAvatarFile(null);
      setBannerFile(null);
      setError("");
      setSuccess("Profil uğurla yeniləndi.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["profile"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["leaderboard"] }),
      ]);
    },
    onError: (cause) => {
      setSuccess("");
      setError(cause instanceof Error ? cause.message : "Profil saxlanılmadı. Yenidən cəhd et.");
    },
  });

  function chooseImage(kind: ProfileImageKind, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const invalid = validateProfileImage(file, kind);
    if (invalid) {
      setSuccess("");
      setError(invalid);
      return;
    }
    setError("");
    setSuccess("");
    if (kind === "avatar") setAvatarFile(file);
    else setBannerFile(file);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = profileFormSchema.safeParse({ nickname, bio });
    if (!parsed.success) {
      setSuccess("");
      setError(parsed.error.issues[0]?.message ?? "Məlumatları yoxla.");
      return;
    }
    setError("");
    setSuccess("");
    mutation.mutate(parsed.data);
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <section className="overflow-hidden rounded-3xl border border-border bg-surface">
        <div className="relative h-44 sm:h-52">
          <img
            src={bannerPreview}
            alt="Banner önizləməsi"
            width={1200}
            height={360}
            fetchPriority="high"
            className="size-full object-cover"
          />
          <label
            htmlFor="profile-banner"
            className="absolute bottom-3 right-3 flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background/85 px-3 py-2 text-xs font-bold backdrop-blur transition-colors hover:bg-surface-raised"
          >
            <Camera className="size-4" /> Banneri dəyiş
          </label>
          <input
            id="profile-banner"
            aria-label="Banner şəkli"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => chooseImage("banner", event)}
          />
        </div>
        <div className="px-5 pb-5">
          <div className="-mt-12 flex items-end gap-3">
            <div className="relative size-24 shrink-0">
              <img
                src={avatarPreview}
                alt="Profil şəkli önizləməsi"
                width={96}
                height={96}
                className="size-24 rounded-full border-4 border-surface bg-surface-raised object-cover"
              />
              <label
                htmlFor="profile-avatar"
                aria-label="Profil şəkli seç"
                className="absolute -bottom-1 -right-1 grid size-8 cursor-pointer place-items-center rounded-full border-2 border-surface bg-primary text-primary-foreground transition-colors hover:brightness-110"
              >
                <Camera className="size-4" />
              </label>
              <input
                id="profile-avatar"
                aria-label="Profil şəkli"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => chooseImage("avatar", event)}
              />
            </div>
            <div className="min-w-0 pb-1">
              <p className="truncate font-display text-lg font-extrabold">{nickname.trim() || "Şagird"}</p>
              <p className="text-xs text-muted-foreground">Profil önizləməsi</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">JPG, PNG və ya WebP · Profil şəkli maks. 2 MB · Banner maks. 5 MB</p>
        </div>
      </section>

      <section className="space-y-5 rounded-3xl border border-border bg-surface p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary">
            <UserRound className="size-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold">Şəxsi məlumatlar</h2>
            <p className="text-xs text-muted-foreground">Ləqəb və avatar liderlər cədvəlində görünür.</p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="profile-nickname">Ləqəb</Label>
          <Input
            id="profile-nickname"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={20}
            autoComplete="nickname"
            placeholder="Ləqəbini yaz"
            aria-describedby="nickname-hint"
            className="h-11 rounded-xl border-border bg-background"
          />
          <p id="nickname-hint" className="text-xs text-muted-foreground">3–20 simvol. Başqa istifadəçidə olmayan ləqəb seç.</p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="profile-bio">Bio</Label>
            <span className="text-xs text-muted-foreground">{bio.length}/160</span>
          </div>
          <Textarea
            id="profile-bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={160}
            rows={4}
            placeholder="Özün haqqında qısa məlumat yaz..."
            className="resize-none rounded-xl border-border bg-background"
          />
        </div>

        {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {success && (
          <p role="status" className="flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 p-3 text-sm text-success">
            <CheckCircle2 className="size-4 shrink-0" /> {success}
          </p>
        )}

        <Button type="submit" variant="brand" size="lg" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
          {mutation.isPending ? "Saxlanılır..." : "Dəyişiklikləri saxla"}
        </Button>
      </section>
    </form>
  );
}
