import { createFileRoute } from "@tanstack/react-router";

import { ProfileEditor } from "@/components/learn/ProfileEditor";
import { TopBar } from "@/components/learn/TopBar";
import { profileQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/profile")({
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery()),
  head: () => ({
    meta: [
      { title: "Profili redaktə et — steplyx-learning" },
      { name: "description", content: "Ləqəbini, profil şəklini, bannerini və bionu yenilə." },
      { property: "og:title", content: "Profili redaktə et — steplyx-learning" },
      { property: "og:description", content: "Ləqəbini, profil şəklini, bannerini və bionu yenilə." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  return (
    <div className="min-h-screen bg-glow">
      <TopBar />
      <main className="mx-auto max-w-2xl px-4 pb-16 pt-6">
        <div className="mb-5">
          <h1 className="text-2xl font-extrabold">Profili redaktə et</h1>
          <p className="mt-1 text-sm text-muted-foreground">Profil məlumatlarını və görünüşünü yenilə.</p>
        </div>
        <ProfileEditor />
      </main>
    </div>
  );
}
