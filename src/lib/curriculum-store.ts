import type { SupabaseClient } from "@supabase/supabase-js";

import type { Curriculum } from "@/data/curriculum";
import type { Database } from "@/integrations/supabase/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface LoadedCurriculum {
  key: string;
  title: string;
  curriculum: Curriculum;
}

const emptyCurriculum = (): LoadedCurriculum => ({
  key: "",
  title: "PDF yüklə",
  curriculum: { source: { file: "PDF seçilməyib", pages: 0, subject: "", grade: "" }, sections: [], rules: [], units: [] },
});

export async function loadCurriculum(
  supabase: SupabaseClient<Database>,
  key: string | null | undefined,
): Promise<LoadedCurriculum> {
  if (!key || !UUID.test(key)) return emptyCurriculum();
  const { data, error } = await supabase.from("curricula").select("id, title, data").eq("id", key).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return emptyCurriculum();
  return { key: data.id, title: data.title, curriculum: data.data as unknown as Curriculum };
}

export async function persistActiveCurriculum(supabase: SupabaseClient<Database>, userId: string, curriculumId: string | null) {
  if (curriculumId) {
    const { data, error } = await supabase.from("curricula").select("id").eq("id", curriculumId).eq("owner_id", userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("Kurikulum tapılmadı");
  }
  const { data, error } = await supabase.from("profiles")
    .update({ active_curriculum_id: curriculumId, updated_at: new Date().toISOString() })
    .eq("id", userId).select("active_curriculum_id").single();
  if (error) throw new Error(error.message);
  if (!data || data.active_curriculum_id !== curriculumId) throw new Error("Aktiv yol yadda saxlanmadı. Yenidən cəhd et.");
  return { ok: true, curriculumId: data.active_curriculum_id };
}
