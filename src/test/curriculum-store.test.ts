import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { loadCurriculum, persistActiveCurriculum } from "@/lib/curriculum-store";

const userId = "00000000-0000-4000-8000-000000000001";
const pathId = "00000000-0000-4000-8000-000000000002";
function client(options: { missingPath?: boolean; missingProfile?: boolean; writeError?: string } = {}) {
  const path = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: options.missingPath ? null : { id: pathId }, error: null }) };
  const profile = { update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), single: vi.fn().mockImplementation(async () => ({ data: options.missingProfile ? null : { active_curriculum_id: profile.update.mock.calls[0]?.[0]?.active_curriculum_id }, error: options.writeError ? { message: options.writeError } : null })) };
  const from = vi.fn((table: string) => table === "curricula" ? path : profile);
  return { db: { from } as unknown as SupabaseClient<Database>, from, path, profile };
}

describe("owned curriculum selection", () => {
  it("keeps a new account empty without querying a default course", async () => {
    const { db, from } = client();
    const result = await loadCurriculum(db, null);
    expect(result.key).toBe("");
    expect(result.curriculum.units).toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });
  it("does not revive the retired demo key", async () => {
    const { db, from } = client();
    expect((await loadCurriculum(db, "sample")).curriculum.units).toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });
  it("writes exactly one active path to the learner's profile and verifies it", async () => {
    const { db, path, profile } = client();
    expect(await persistActiveCurriculum(db, userId, pathId)).toEqual({ ok: true, curriculumId: pathId });
    expect(path.eq).toHaveBeenCalledWith("owner_id", userId);
    expect(profile.eq).toHaveBeenCalledWith("id", userId);
    expect(profile.update).toHaveBeenCalledWith(expect.objectContaining({ active_curriculum_id: pathId }));
    expect(profile.single).toHaveBeenCalledOnce();
  });
  it("rejects missing or inaccessible paths before changing the active selection", async () => {
    const { db, profile } = client({ missingPath: true });
    await expect(persistActiveCurriculum(db, userId, pathId)).rejects.toThrow("Kurikulum tapılmadı");
    expect(profile.update).not.toHaveBeenCalled();
  });
  it("does not report success for a zero-row profile update", async () => {
    await expect(persistActiveCurriculum(client({ missingProfile: true }).db, userId, pathId)).rejects.toThrow("Aktiv yol yadda saxlanmadı");
  });
  it("surfaces database write failures instead of silently switching the UI", async () => {
    await expect(persistActiveCurriculum(client({ writeError: "write failed" }).db, userId, pathId)).rejects.toThrow("write failed");
  });
  it("can persist an empty active selection", async () => {
    expect(await persistActiveCurriculum(client().db, userId, null)).toEqual({ ok: true, curriculumId: null });
  });
});