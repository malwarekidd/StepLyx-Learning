import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Check, FileText, FileUp, KeyRound, Loader2, Settings2, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";

import { PdfGenerator } from "@/components/learn/PdfGenerator";
import { ByokSettingsDialog } from "@/components/learn/ByokSettingsDialog";
import { TopBar } from "@/components/learn/TopBar";
import { Button } from "@/components/ui/button";
import { type Curriculum } from "@/data/curriculum";
import { isByokVerified, loadByok, maskKey, PROVIDERS, type ByokSettings } from "@/lib/byok";
import { deleteCurriculum, setActiveCurriculum } from "@/lib/learn.functions";
import { dashboardQuery, useDashboard } from "@/lib/queries";
import { canSelectPdf, validatePdfSize } from "@/lib/upload-policy";

export const Route = createFileRoute("/_authenticated/upload")({
  loader: ({ context }) => context.queryClient.ensureQueryData(dashboardQuery()),
  head: () => ({
    meta: [
      { title: "PDF yüklə — steplyx-learning" },
      { name: "description", content: "Kurikulum PDF-ini yüklə: AI unitləri, dərsləri, sualları və qaydaları çıxarıb öyrənmə yolu qurur." },
      { property: "og:title", content: "PDF yüklə — steplyx-learning" },
      { property: "og:description", content: "Kurikulum PDF-ini yüklə: AI unitləri, dərsləri, sualları və qaydaları çıxarıb öyrənmə yolu qurur." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: UploadPage,
});

const BYOK_STAGES = ["PDF oxunur...", "AI analiz edir...", "Path qurulur..."];
const STAGES = ["PDF yüklənir", "Mətn və bölmələr oxunur", "Qaydalar çıxarılır", "Suallar və variantlar yaradılır", "Öyrənmə yolu qurulur"];
type Mode = "builtin" | "byok";

function UploadPage() {
  const { data } = useDashboard();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const activate = useServerFn(setActiveCurriculum);
  const remove = useServerFn(deleteCurriculum);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState(-1);
  const [preview, setPreview] = useState<{ title: string; curriculum: Curriculum } | null>(null);
  const [mode, setMode] = useState<Mode>("builtin");
  const [byok, setByok] = useState<ByokSettings | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pageInfo, setPageInfo] = useState("");
  const [failure, setFailure] = useState<{ message: string; action?: "settings" | "builtin" | "byok" | undefined } | null>(null);
  const stages = mode === "byok" ? BYOK_STAGES : STAGES;
  const uploadUnlocked = canSelectPdf(mode, isByokVerified(byok));

  const requireKey = () => {
    setSettingsOpen(true);
    setFailure({ message: "PDF yükləmək üçün əvvəlcə öz API açarını daxil et, yoxla və yadda saxla.", action: "settings" });
  };

  useEffect(() => {
    const s = loadByok();
    setByok(s);
  }, []);

  const upload = { isPending: false };

  const pick = (file: File | undefined) => {
    if (!uploadUnlocked) return requireKey();
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Yalnız PDF faylı seç");
      return;
    }
    const invalidSize = validatePdfSize(file.size);
    if (invalidSize) {
      toast.error(invalidSize);
      return;
    }
    setFailure(null);
    setSelectedFile(file);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (!upload.isPending) pick(e.dataTransfer.files[0]);
  };

  const refreshPaths = async () => {
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    await queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
    await router.invalidate();
  };
  const switchPath = useMutation({
    mutationFn: (id: string) => activate({ data: { curriculumId: id } }),
    onSuccess: async () => {
      setPreview(null);
      await refreshPaths();
      toast.success("Aktiv yol dəyişdirildi");
      await navigate({ to: "/learn" });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Yol aktiv edilmədi"),
  });
  const deletePath = useMutation({
    mutationFn: (id: string) => remove({ data: { curriculumId: id } }),
    onSuccess: async () => {
      setPreview(null);
      await refreshPaths();
      toast.success("Yol silindi");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Yol silinmədi"),
  });

  return (
    <div className="min-h-screen bg-glow">
      <TopBar />
      <main className="mx-auto max-w-xl px-4 pb-20 pt-6">
        <h1 className="text-2xl font-extrabold">PDF-dən öyrənmə yolu</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kurikulum və ya dərslik PDF-ini yüklə — AI unitləri, dərs ardıcıllığını, 4 variantlı sualları və hər suala aid qaydanı çıxaracaq.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-1 rounded-2xl border border-border bg-surface p-1" role="tablist">
          {(
            [
              ["builtin", "Daxili AI", Sparkles],
              ["byok", "Öz API açarım", KeyRound],
            ] as const
          ).map(([m, label, Icon]) => (
            <Button variant="ghost" type="button"
              key={m}
              role="tab"
              aria-selected={mode === m}
              disabled={upload.isPending}
              onClick={() => {
                setMode(m);
                setFailure(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-1 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
                mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-4 shrink-0" /> {label}
            </Button>
          ))}
        </div>

        {mode === "byok" && (
          <div className={`mt-3 flex items-center gap-3 rounded-2xl border bg-surface p-3 ${uploadUnlocked ? "border-border" : "border-primary ring-1 ring-primary/30"}`}>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
              <KeyRound className="size-5" />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              {byok ? (
                <>
                  <p className="truncate font-bold">
                    {PROVIDERS[byok.provider].label} · {byok.model}
                  </p>
                  <p className="truncate font-mono text-xs text-muted-foreground">{maskKey(byok.apiKey)}</p>
                  {!uploadUnlocked && <p className="text-xs text-primary">API açarını yoxla və yadda saxla.</p>}
                </>
              ) : (
                <p className="text-primary">Əvvəlcə etibarlı API açarını əlavə et.</p>
              )}
            </div>
            <Button size="sm" variant="chunky" onClick={() => setSettingsOpen(true)}>
              <Settings2 className="size-4" /> {byok ? "Ayarlar" : "Açar əlavə et"}
            </Button>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (uploadUnlocked && !upload.isPending) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => {
            if (upload.isPending) return;
            if (!uploadUnlocked) return requireKey();
            inputRef.current?.click();
          }}
          role="button"
          aria-label="PDF seç"
          aria-disabled={!uploadUnlocked || upload.isPending}
          tabIndex={0}
          onKeyDown={(e) => {
            if (!["Enter", " "].includes(e.key)) return;
            e.preventDefault();
            if (upload.isPending) return;
            if (!uploadUnlocked) return requireKey();
            inputRef.current?.click();
          }}
          className={`mt-4 flex cursor-pointer flex-col items-center rounded-3xl border-2 border-dashed p-8 text-center transition-colors ${
            dragging ? "border-primary bg-primary/10" : "border-border bg-surface hover:border-primary/60"
          } ${upload.isPending ? "pointer-events-none opacity-70" : !uploadUnlocked ? "opacity-60" : ""}`}
        >
          <span className="grid size-16 place-items-center rounded-2xl bg-primary/15 text-primary">
            <UploadCloud className="size-8" />
          </span>
          <p className="mt-4 font-display text-lg font-extrabold">PDF-i bura at</p>
          <p className="text-sm text-muted-foreground">və ya klikləyib seç · max. 250 MB</p>
          <input ref={inputRef} type="file" disabled={!uploadUnlocked || upload.isPending} accept="application/pdf,.pdf" className="hidden" onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        <PdfGenerator file={selectedFile} mode={mode} byok={byok} onDone={(r) => { setPreview(r); setFailure(null); toast.success("Öyrənmə yolu yadda saxlanıldı"); queryClient.invalidateQueries({queryKey:["dashboard"]}); }} onError={(e) => { setFailure({message:e.message}); toast.error(e.message); }} />

        {stage >= 0 && (
          <ol className="mt-6 space-y-2 rounded-3xl border border-border bg-surface p-5">
            {stages.map((s, i) => {
              const done = i < stage;
              const current = i === stage && upload.isPending;
              return (
                <li key={s} className={`flex items-center gap-3 text-sm font-semibold ${done ? "text-foreground" : current ? "text-primary" : "text-muted-foreground"}`}>
                  <span className={`grid size-6 place-items-center rounded-full ${done ? "bg-success text-success-foreground" : current ? "bg-primary/20" : "bg-surface-raised"}`}>
                    {done ? <Check className="size-3.5" strokeWidth={3} /> : current ? <Loader2 className="size-3.5 animate-spin" /> : null}
                  </span>
                  {s}
                  {mode !== "builtin" && i === 0 && pageInfo && <span className="ml-auto text-xs font-medium text-muted-foreground">{pageInfo}</span>}
                </li>
              );
            })}
            {upload.isPending && <p className="pt-2 text-xs text-muted-foreground">Böyük PDF-lər 1-2 dəqiqə çəkə bilər.</p>}
          </ol>
        )}

        {failure && !upload.isPending && (
          <div role="alert" className="mt-6 flex items-start gap-3 rounded-3xl border border-destructive/40 bg-destructive/10 p-4">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold">{failure.message}</p>
              {failure.action && (
                <Button
                  size="sm"
                  variant="chunky"
                  className="mt-3"
                  onClick={() => {
                    if (failure.action === "settings") setSettingsOpen(true);
                    else if (failure.action === "byok") {
                      setMode("byok");
                      setSettingsOpen(true);
                      setFailure(null);
                    } else {
                      setMode("builtin");
                      setFailure(null);
                    }
                  }}
                >
                  {failure.action === "settings" ? "AI ayarlarını aç" : failure.action === "byok" ? "Öz açarımla davam et" : "Daxili AI ilə yoxla"}
                </Button>
              )}
            </div>
          </div>
        )}

        {preview && (
          <section className="mt-6 rounded-3xl border border-primary/40 bg-surface p-5 animate-in fade-in slide-in-from-bottom-2">
            <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
              <Sparkles className="size-4" /> Çıxarılan struktur
            </p>
            <h2 className="mt-1 text-xl font-extrabold">{preview.title}</h2>
            <div className="mt-4 space-y-3">
              {preview.curriculum.units.map((u) => (
                <div key={u.id} data-tone={u.tone} className="rounded-2xl border border-border p-3">
                  <p className="font-bold">
                    <span className="mr-2 text-tone">{u.subtitle}</span>
                    {u.title}
                  </p>
                  <ul className="mt-2 space-y-1">
                    {u.lessons.map((l) => (
                      <li key={l.id} className="flex justify-between gap-3 text-sm text-muted-foreground">
                        <span className="truncate">{l.title}</span>
                        <span className="shrink-0">{l.questions.length} sual</span>
                        {l.insufficient && <span className="text-destructive">{l.insufficient}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <Button asChild variant="brand" size="xl" className="mt-5 w-full">
              <Link to="/learn">Yola bax</Link>
            </Button>
          </section>
        )}

        <section className="mt-10">
          <h2 className="text-lg font-extrabold">Mənim yollarım</h2>
          <ul className="mt-3 space-y-2">
            {data.curricula.length === 0 && <li className="text-sm text-muted-foreground">Hələ PDF yüklənməyib.</li>}
            {data.curricula.map((c) => (
              <CurriculumRow
                key={c.id}
                title={c.title}
                meta={`${c.sourceFile} · ${new Date(c.createdAt).toLocaleDateString("az")}`}
                active={data.curriculumKey === c.id}
                 busy={switchPath.isPending || deletePath.isPending || upload.isPending}
                 onActivate={() => switchPath.mutate(c.id)}
                 onDelete={() => deletePath.mutate(c.id)}
              />
            ))}
          </ul>
        </section>
      </main>
      <ByokSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onChange={(s) => {
          setByok(s);
          setFailure(null);
        }}
      />
    </div>
  );
}

function CurriculumRow({ title, meta, active, busy, onActivate, onDelete }: { title: string; meta: string; active: boolean; busy: boolean; onActivate: () => void; onDelete?: () => void }) {
  return (
    <li className={`flex items-center gap-3 rounded-2xl border p-3 ${active ? "border-primary bg-primary/10" : "border-border bg-surface"}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-raised text-primary">
        {active ? <FileUp className="size-5" /> : <FileText className="size-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{meta}</p>
      </div>
      {active ? (
        <span className="text-xs font-extrabold uppercase text-primary">Aktiv</span>
      ) : (
        <Button size="sm" variant="chunky" disabled={busy} onClick={onActivate}>
          Aktiv et
        </Button>
      )}
      {onDelete && (
        <Button variant="ghost" size="icon" disabled={busy} onClick={onDelete} aria-label={`${title} yolunu sil`} className="rounded-lg text-muted-foreground hover:bg-surface-raised hover:text-destructive">
          <Trash2 className="size-4" />
        </Button>
      )}
    </li>
  );
}
