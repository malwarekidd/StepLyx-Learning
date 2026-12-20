CREATE OR REPLACE FUNCTION public.validate_active_curriculum()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NEW.active_curriculum_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.curricula WHERE id = NEW.active_curriculum_id AND owner_id = NEW.id
  ) THEN
    RAISE EXCEPTION 'Kurikulum tapılmadı';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER validate_profile_active_curriculum BEFORE INSERT OR UPDATE OF active_curriculum_id ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.validate_active_curriculum();

CREATE OR REPLACE FUNCTION public.replace_deleted_active_curriculum()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  UPDATE public.profiles SET active_curriculum_id = (
    SELECT id FROM public.curricula WHERE owner_id = OLD.owner_id AND id <> OLD.id
    ORDER BY created_at DESC, id DESC LIMIT 1
  ), updated_at = now()
  WHERE id = OLD.owner_id AND active_curriculum_id = OLD.id;
  RETURN OLD;
END;
$$;
CREATE TRIGGER replace_active_curriculum_before_delete BEFORE DELETE ON public.curricula
FOR EACH ROW EXECUTE FUNCTION public.replace_deleted_active_curriculum();

CREATE OR REPLACE FUNCTION public.get_topic_leaderboard(_viewer uuid, _curriculum_key text, _lesson_id text, _limit integer DEFAULT 50)
RETURNS TABLE(user_id uuid, display_name text, avatar_url text, best_score integer, total integer, accuracy numeric, attempts integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT lp.user_id, p.display_name, p.avatar_url, lp.best_score, lp.total,
    CASE WHEN lp.answered_total > 0 THEN round(lp.correct_total::numeric * 100 / lp.answered_total, 1) ELSE 0 END,
    lp.attempts
  FROM public.lesson_progress lp JOIN public.profiles p ON p.id = lp.user_id
  WHERE lp.curriculum_key = _curriculum_key AND lp.lesson_id = _lesson_id AND lp.user_id = _viewer
  ORDER BY lp.best_score DESC, 6 DESC, lp.attempts ASC
  LIMIT LEAST(GREATEST(_limit, 1), 100);
$$;
REVOKE EXECUTE ON FUNCTION public.get_topic_leaderboard(uuid, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_topic_leaderboard(uuid, text, text, integer) TO service_role;
REVOKE EXECUTE ON FUNCTION public.validate_active_curriculum() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.replace_deleted_active_curriculum() FROM PUBLIC, anon, authenticated;