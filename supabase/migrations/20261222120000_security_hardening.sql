-- Security & scalability hardening (runs after 20261222100000_rebrand_vidhigya.sql and
-- 20261222110000_vidhigya_exam_taxonomy.sql).
--
--  1. One PAN-India batch per code (bulk-import resolves PAN-India batches by code).
--  2. Partial marking is proportional; NULL mark fallbacks follow Vidhigya defaults
--     (+1 / 0) instead of the JEE-era +4 / -1. Unused one-off scoring helpers dropped.
--  3. CHECK constraints on the sign of negative-mark columns.
--  4. cbt_verify_password: service role only (cbt-login edge function).
--  5. get_profile_lock_fields: no anon access; returns a row only to the student, an
--     admin, or staff with students permission at the student's centre.
--  6. Trigger functions: no direct EXECUTE for PUBLIC / anon / authenticated.
--  7. Fixed search_path on the NTA rank helpers and _pct_decode.
--  8. Duplicate indexes dropped.
--  9. Indexes for question-bank filters and the kiosk roll-number lookup.
--
-- Idempotent: every statement can run again safely.

-- ── 1. Unique PAN-India batch code ───────────────────────────────────────────
-- Per-centre batches are already unique via course_batches_centre_code_uniq
-- (centre_id, code) WHERE course_id IS NULL, and course batches via
-- course_batches_course_id_code_key (course_id, code). Neither covers centre_id IS NULL
-- (NULLs are distinct), yet bulk-import picks a PAN-India batch by code alone.
DO $pan$
DECLARE
  v_dupes text;
BEGIN
  IF to_regclass('public.course_batches_pan_code_uniq') IS NOT NULL THEN
    RETURN;
  END IF;
  SELECT string_agg(format('%s (%s rows)', c, n), ', ')
  INTO v_dupes
  FROM (
    SELECT lower(code) AS c, count(*) AS n
    FROM public.course_batches
    WHERE centre_id IS NULL AND code IS NOT NULL
    GROUP BY lower(code)
    HAVING count(*) > 1
  ) d;
  IF v_dupes IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot add course_batches_pan_code_uniq: duplicate PAN-India batch codes: %. Rename or merge them first.', v_dupes;
  END IF;
  CREATE UNIQUE INDEX course_batches_pan_code_uniq
    ON public.course_batches (lower(code))
    WHERE centre_id IS NULL AND code IS NOT NULL;
END
$pan$;

-- ── 2. Scoring ───────────────────────────────────────────────────────────────
-- score_test_attempt: copied from the live definition (= 20261009100000) with only these
-- changes:
--   * mcq-multi partial (no wrong option picked):  round(q_max * correct_picked / correct_count, 2)
--     (was: 1 mark per correct option, capped at q_max)
--   * match-the-following partial:                 round(q_max * pair_correct / pair_total, 2)
--     (was: floor(q_max / pairs) per pair, at least 1)
--   * any wrong option picked in mcq-multi still scores marks_wrong (rule unchanged).
--   * NULL fallbacks: marks_correct 4 -> 1, marks_wrong -1 -> 0.
-- Existing attempts keep their stored scores until the test is re-scored (rescore_test()).
CREATE OR REPLACE FUNCTION public.score_test_attempt(_attempt_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  attempt RECORD;
  q RECORD;
  user_ans jsonb;
  selected jsonb;
  num_val numeric;
  is_correct boolean;
  is_attempted boolean;
  q_marks numeric;
  q_max numeric;
  total_score numeric := 0;
  correct_count int := 0;
  total_count int := 0;
  attempted_count int := 0;
  subject_data jsonb := '{}'::jsonb;
  subject_meta jsonb := '{}'::jsonb;
  per_question jsonb := '[]'::jsonb;
  meta_questions jsonb := '[]'::jsonb;
  subj_key text;
  subj_display text;
  pct numeric;
  lower_count int;
  total_attempts int;
  correct_arr jsonb;
  selected_arr jsonb;
  exact boolean;
  any_wrong boolean;
  selected_count int;
  correct_count_arr int;
  per_correct_marks numeric;
  k_text text;
  pair_total int;
  pair_correct int;
  pair_any boolean;
  pair_correct_val text;
  pair_user_val text;
  cmp_correct jsonb;
  correct_picked int;
  has_selection boolean;
  multi_res jsonb;
  multi_matched int;
  multi_entered int;
  spec jsonb;
  snap jsonb;
  e_count int;
  e_values numeric[];
  e_order boolean;
  e_mode text;
  e_partial boolean;
  e_num numeric;
  e_tol numeric;
  e_rmin numeric;
  e_rmax numeric;
  scalar_text text;
BEGIN
  SELECT * INTO attempt FROM public.test_attempts WHERE id = _attempt_id;
  IF attempt IS NULL THEN RAISE EXCEPTION 'Attempt not found'; END IF;

  -- Marks always follow the answer key as it stands now, so a later correction applies
  -- to every submitted attempt when the test is re-scored.

  FOR q IN SELECT * FROM public.test_questions WHERE test_id = attempt.test_id ORDER BY position LOOP
    total_count := total_count + 1;
    user_ans := COALESCE(attempt.answers -> q.id::text, NULL);
    selected := user_ans -> 'selected';
    is_correct := false;
    is_attempted := false;
    q_marks := 0;
    q_max := COALESCE(q.marks_correct, 1);

    has_selection := NOT (
      selected IS NULL OR selected = 'null'::jsonb
      OR (jsonb_typeof(selected) = 'array' AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(selected) e(v) WHERE trim(e.v) <> ''))
      OR (jsonb_typeof(selected) = 'object' AND selected = '{}'::jsonb)
      OR (jsonb_typeof(selected) = 'string' AND length(trim(both '"' from selected::text)) = 0)
    );

    -- BONUS: award full marks regardless of attempt
    IF COALESCE(q.is_bonus, false) THEN
      is_correct := true;
      is_attempted := has_selection;
      IF has_selection THEN attempted_count := attempted_count + 1; END IF;
      q_marks := q_max;
      correct_count := correct_count + 1;
    ELSIF NOT has_selection THEN
      q_marks := COALESCE(q.marks_unanswered, 0);
    ELSE
      is_attempted := true;
      attempted_count := attempted_count + 1;

      CASE COALESCE(q.question_type, 'mcq-single')
        WHEN 'mcq-multi' THEN
          correct_arr := COALESCE(q.correct_answer, '[]'::jsonb);
          selected_arr := CASE WHEN jsonb_typeof(selected) = 'array' THEN selected ELSE jsonb_build_array(selected) END;
          selected_count := jsonb_array_length(selected_arr);
          correct_count_arr := jsonb_array_length(correct_arr);
          SELECT EXISTS (
            SELECT 1 FROM jsonb_array_elements(selected_arr) s
            WHERE NOT (correct_arr @> jsonb_build_array(s.value))
          ) INTO any_wrong;
          exact := (correct_arr @> selected_arr) AND (selected_arr @> correct_arr);
          SELECT COUNT(*)::int INTO correct_picked
          FROM jsonb_array_elements(selected_arr) s
          WHERE correct_arr @> jsonb_build_array(s.value);

          IF exact THEN
            is_correct := true; q_marks := q_max;
          ELSIF any_wrong THEN
            q_marks := COALESCE(q.marks_wrong, 0);
          ELSIF q.partial_marking AND correct_picked > 0 THEN
            -- Proportional: each correct option picked earns q_max / (number of correct options).
            q_marks := round(q_max * correct_picked / GREATEST(correct_count_arr, 1), 2);
          ELSE
            q_marks := 0;
          END IF;

        WHEN 'match-following', 'matching-list' THEN
          correct_arr := COALESCE(q.correct_answer, '{}'::jsonb);
          pair_total := 0; pair_correct := 0; pair_any := false;
          IF jsonb_typeof(correct_arr) = 'object' AND jsonb_typeof(selected) = 'object' THEN
            FOR k_text IN SELECT jsonb_object_keys(correct_arr) LOOP
              pair_total := pair_total + 1;
              pair_correct_val := correct_arr ->> k_text;
              pair_user_val := selected ->> k_text;
              IF pair_user_val IS NOT NULL AND length(pair_user_val) > 0 THEN
                pair_any := true;
                IF pair_user_val = pair_correct_val THEN pair_correct := pair_correct + 1; END IF;
              END IF;
            END LOOP;
          END IF;
          IF pair_total > 0 AND pair_correct = pair_total THEN
            is_correct := true; q_marks := q_max;
          ELSIF q.partial_marking AND pair_correct > 0 THEN
            -- Proportional: each correctly matched pair earns q_max / (number of pairs).
            q_marks := round(q_max * pair_correct / GREATEST(pair_total, 1), 2);
          ELSIF pair_any THEN
            q_marks := COALESCE(q.marks_wrong, 0);
          ELSE
            q_marks := COALESCE(q.marks_unanswered, 0);
          END IF;

        WHEN 'numerical', 'integer' THEN
          e_count   := COALESCE(q.answer_count, 1);
          e_values  := q.numerical_answers;
          e_order   := COALESCE(q.answer_order_matters, false);
          e_mode    := 'any';
          e_partial := COALESCE(q.partial_marking, false);
          e_num     := q.numerical_answer;
          e_tol     := COALESCE(q.tolerance, 0);
          e_rmin    := q.answer_range_min;
          e_rmax    := q.answer_range_max;

          IF e_count > 1 AND e_values IS NOT NULL THEN
            -- Any one accepted value earns full marks.
            IF public.numeric_any_match(selected, e_values, e_tol) THEN
              is_correct := true; q_marks := q_max;
            ELSE
              q_marks := COALESCE(q.marks_wrong, 0);
            END IF;
          ELSIF e_count > 1 AND e_values IS NOT NULL THEN
            multi_res := public.numeric_multi_match(selected, e_values, e_tol, e_order);
            multi_matched := (multi_res ->> 'matched')::int;
            multi_entered := (multi_res ->> 'entered')::int;
            IF multi_matched = e_count AND multi_entered = e_count THEN
              is_correct := true; q_marks := q_max;
            ELSIF e_partial AND multi_matched > 0 AND multi_entered = multi_matched THEN
              q_marks := round(q_max * multi_matched / e_count, 2);
            ELSE
              q_marks := COALESCE(q.marks_wrong, 0);
            END IF;
          ELSE
            -- Single-answer rule. If the student's screen had several boxes, use the first filled one.
            IF jsonb_typeof(selected) = 'array' THEN
              scalar_text := (SELECT e.v FROM jsonb_array_elements_text(selected) WITH ORDINALITY e(v, ord)
                              WHERE trim(e.v) <> '' ORDER BY e.ord LIMIT 1);
            ELSE
              scalar_text := selected #>> '{}';
            END IF;
            BEGIN num_val := scalar_text::numeric;
            EXCEPTION WHEN OTHERS THEN num_val := NULL; END;
            IF num_val IS NULL THEN
              q_marks := COALESCE(q.marks_wrong, 0);
            ELSIF e_rmin IS NOT NULL AND e_rmax IS NOT NULL THEN
              IF num_val >= LEAST(e_rmin, e_rmax) AND num_val <= GREATEST(e_rmin, e_rmax) THEN
                is_correct := true; q_marks := q_max;
              ELSE
                q_marks := COALESCE(q.marks_wrong, 0);
              END IF;
            ELSIF e_num IS NOT NULL AND abs(num_val - e_num) <= e_tol THEN
              is_correct := true; q_marks := q_max;
            ELSE
              q_marks := COALESCE(q.marks_wrong, 0);
            END IF;
          END IF;

        ELSE
          cmp_correct := q.correct_answer;
          IF jsonb_typeof(cmp_correct) = 'object' AND cmp_correct ? 'value' THEN
            cmp_correct := cmp_correct -> 'value';
          END IF;
          IF cmp_correct = selected THEN
            is_correct := true;
          ELSIF jsonb_typeof(cmp_correct) = 'array' AND jsonb_typeof(selected) <> 'array'
                AND cmp_correct @> jsonb_build_array(selected) THEN
            is_correct := true;
          ELSIF jsonb_typeof(cmp_correct) IS NOT NULL
                AND (cmp_correct #>> '{}') = (selected #>> '{}') THEN
            is_correct := true;
          END IF;
          IF is_correct THEN
            q_marks := q_max;
          ELSE
            q_marks := COALESCE(q.marks_wrong, 0);
          END IF;
      END CASE;

      IF is_correct THEN
        correct_count := correct_count + 1;
      END IF;
    END IF;

    total_score := total_score + q_marks;

    subj_display := COALESCE(NULLIF(trim(q.subject), ''), 'General');
    subj_key := initcap(lower(subj_display));
    subject_data := jsonb_set(
      subject_data, ARRAY[subj_key],
      COALESCE(subject_data -> subj_key, jsonb_build_object(
          'total', 0, 'correct', 0, 'attempted', 0, 'score', 0, 'max_score', 0,
          'label', subj_key
        ))
        || jsonb_build_object(
          'total', COALESCE((subject_data -> subj_key ->> 'total')::int, 0) + 1,
          'correct', COALESCE((subject_data -> subj_key ->> 'correct')::int, 0) + (CASE WHEN is_correct THEN 1 ELSE 0 END),
          'attempted', COALESCE((subject_data -> subj_key ->> 'attempted')::int, 0) + (CASE WHEN is_attempted THEN 1 ELSE 0 END),
          'score', COALESCE((subject_data -> subj_key ->> 'score')::numeric, 0) + q_marks,
          'max_score', COALESCE((subject_data -> subj_key ->> 'max_score')::numeric, 0) + q_max,
          'label', subj_key
        ),
      true
    );

    subject_meta := jsonb_set(
      subject_meta, ARRAY[subj_key],
      to_jsonb(COALESCE((subject_meta ->> subj_key)::numeric, 0) + q_marks),
      true
    );

    per_question := per_question || jsonb_build_array(jsonb_build_object(
      'question_id', q.id,
      'position', q.position,
      'subject', subj_key,
      'is_correct', is_correct,
      'is_attempted', is_attempted,
      'is_bonus', COALESCE(q.is_bonus, false),
      'score', q_marks,
      'max_score', q_max
    ));

    meta_questions := meta_questions || jsonb_build_array(jsonb_build_object(
      'question_id', q.id,
      'position', q.position,
      'subject', subj_key,
      'attempted', is_attempted,
      'is_correct', is_correct,
      'is_bonus', COALESCE(q.is_bonus, false),
      'marks', q_marks,
      'max_marks', q_max
    ));
  END LOOP;

  SELECT COUNT(*), COUNT(*) FILTER (WHERE score < total_score)
    INTO total_attempts, lower_count
  FROM (
    SELECT DISTINCT ON (user_id) user_id, score
    FROM public.test_attempts
    WHERE test_id = attempt.test_id AND submitted_at IS NOT NULL AND id <> _attempt_id
    ORDER BY user_id, score DESC NULLS LAST
  ) prior;

  pct := CASE WHEN total_attempts > 0 THEN ROUND(100.0 * lower_count / total_attempts) ELSE NULL END;

  UPDATE public.test_attempts
  SET score = total_score,
      total_questions = total_count,
      correct_answers = correct_count,
      percentile = pct,
      submitted_at = COALESCE(submitted_at, now()),
      time_spent_seconds = COALESCE(time_spent_seconds, EXTRACT(EPOCH FROM (now() - started_at))::int),
      metadata = COALESCE(metadata, '{}'::jsonb)
                 || jsonb_build_object(
                      'subjects', subject_meta,
                      'questions', meta_questions,
                      'attempted', attempted_count,
                      'correct', correct_count,
                      'total', total_count
                    ),
      result = jsonb_build_object(
        'score', total_score, 'correct', correct_count, 'total', total_count,
        'attempted', attempted_count,
        'subjects', subject_data, 'per_question', per_question,
        'percentile_within_prior', pct
      )
  WHERE id = _attempt_id;

  RETURN jsonb_build_object('score', total_score, 'correct', correct_count, 'total', total_count, 'percentile', pct);
END;
$function$;

-- get_test_result_bundle: subject max marks fall back to +1 (was +4) for a NULL marks_correct.
CREATE OR REPLACE FUNCTION public.get_test_result_bundle(_attempt_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_attempt RECORD;
  v_test RECORD;
  v_subjects jsonb;
  v_rank jsonb;
  v_student_centre uuid;
  v_authorized boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_attempt FROM public.test_attempts WHERE id = _attempt_id;
  IF v_attempt IS NULL THEN RAISE EXCEPTION 'Attempt not found'; END IF;

  v_authorized := v_attempt.user_id = auth.uid()
    OR public.is_admin_or_super(auth.uid())
    OR public.has_role(auth.uid(), 'teacher'::app_role);
  IF NOT v_authorized THEN
    SELECT centre_id INTO v_student_centre FROM public.profiles WHERE user_id = v_attempt.user_id;
    IF v_student_centre IS NOT NULL THEN
      v_authorized := public.has_permission(auth.uid(), 'test_platform', 'view', v_student_centre);
    END IF;
  END IF;
  IF NOT v_authorized THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT id, title, ends_at, auto_release, results_released_at, total_marks
  INTO v_test
  FROM public.tests
  WHERE id = v_attempt.test_id;

  SELECT COALESCE(jsonb_object_agg(subj, jsonb_build_object('total', total, 'max_score', max_score)), '{}'::jsonb)
  INTO v_subjects
  FROM (
    SELECT COALESCE(NULLIF(trim(q.subject), ''), 'General') AS subj,
           count(*) AS total,
           SUM(COALESCE(q.marks_correct, 1)) AS max_score
    FROM public.test_questions q
    WHERE q.test_id = v_attempt.test_id
    GROUP BY 1
  ) s;

  v_rank := public.get_test_rank(_attempt_id);

  RETURN jsonb_build_object(
    'attempt', jsonb_build_object(
      'id', v_attempt.id,
      'user_id', v_attempt.user_id,
      'test_id', v_attempt.test_id,
      'test_name', v_attempt.test_name,
      'score', v_attempt.score,
      'total_questions', v_attempt.total_questions,
      'correct_answers', v_attempt.correct_answers,
      'percentile', v_attempt.percentile,
      'time_spent_seconds', v_attempt.time_spent_seconds,
      'metadata', v_attempt.metadata,
      'status', v_attempt.status,
      'submitted_at', v_attempt.submitted_at,
      'answers', v_attempt.answers
    ),
    'test', CASE WHEN v_test IS NULL THEN NULL ELSE jsonb_build_object(
      'id', v_test.id,
      'title', v_test.title,
      'ends_at', v_test.ends_at,
      'auto_release', v_test.auto_release,
      'results_released_at', v_test.results_released_at,
      'total_marks', v_test.total_marks
    ) END,
    'subjects_max', v_subjects,
    'rank', v_rank
  );
END;
$function$;

-- One-off backfill helpers from 20260614013959 / 20260614015028. Nothing calls them
-- (no function body, policy, edge function or app code; pg_depend empty on live) and
-- they carry stale JEE-era scoring (+4 / -1 fallbacks, whole-mark partials).
DROP FUNCTION IF EXISTS public._recompute_attempt(uuid);
DROP FUNCTION IF EXISTS public._backfill_subject_metadata_for_attempt(uuid);

-- ── 3. Sign of negative-mark columns ─────────────────────────────────────────
-- tests.wrong_marks, test_questions.marks_wrong and question_bank.marks_wrong store the
-- penalty as a negative number (defaults -0.25; the app writes them through
-- normaliseWrongMarks(), which returns -|n|). subtopic_quiz_questions.negative_marks
-- stores it as a positive magnitude (default 0.25). Existing rows with the wrong sign
-- are flipped to the convention before the constraint is added (none on live).
DO $marks$
BEGIN
  UPDATE public.tests SET wrong_marks = -abs(wrong_marks) WHERE wrong_marks > 0;
  UPDATE public.test_questions SET marks_wrong = -abs(marks_wrong) WHERE marks_wrong > 0;
  UPDATE public.question_bank SET marks_wrong = -abs(marks_wrong) WHERE marks_wrong > 0;
  UPDATE public.subtopic_quiz_questions SET negative_marks = abs(negative_marks) WHERE negative_marks < 0;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.tests'::regclass
                 AND conname = 'tests_wrong_marks_not_positive') THEN
    ALTER TABLE public.tests
      ADD CONSTRAINT tests_wrong_marks_not_positive CHECK (wrong_marks <= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.test_questions'::regclass
                 AND conname = 'test_questions_marks_wrong_not_positive') THEN
    ALTER TABLE public.test_questions
      ADD CONSTRAINT test_questions_marks_wrong_not_positive CHECK (marks_wrong <= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.question_bank'::regclass
                 AND conname = 'question_bank_marks_wrong_not_positive') THEN
    ALTER TABLE public.question_bank
      ADD CONSTRAINT question_bank_marks_wrong_not_positive CHECK (marks_wrong <= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.subtopic_quiz_questions'::regclass
                 AND conname = 'subtopic_quiz_questions_negative_marks_not_negative') THEN
    ALTER TABLE public.subtopic_quiz_questions
      ADD CONSTRAINT subtopic_quiz_questions_negative_marks_not_negative CHECK (negative_marks >= 0);
  END IF;
END
$marks$;

-- ── 4. cbt_verify_password: service role only ───────────────────────────────
-- Checks a roll number + password against auth.users. Its only caller is the cbt-login
-- edge function, which uses the service-role client. Callable by anon it was an
-- unthrottled password oracle.
REVOKE EXECUTE ON FUNCTION public.cbt_verify_password(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cbt_verify_password(text, text) TO service_role;

-- ── 5. get_profile_lock_fields ───────────────────────────────────────────────
-- Used only inside the WITH CHECK of the profiles policy "Centre staff update their
-- students" (centre staff with students/edit at the student's centre), so authenticated
-- keeps EXECUTE. As a SECURITY DEFINER RPC it returned any user's centre / batch /
-- roll number to anyone; it now returns the row only to the student, an admin /
-- super admin, or staff with students view/edit permission at the student's (stored)
-- centre. For the policy that is the same set of callers, so its behaviour is unchanged.
CREATE OR REPLACE FUNCTION public.get_profile_lock_fields(_user_id uuid)
 RETURNS TABLE(centre_id uuid, school_id uuid, batch_id uuid, roll_number text, is_offline_student boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.centre_id, p.school_id, p.batch_id, p.roll_number, p.is_offline_student
  FROM public.profiles p
  WHERE p.user_id = _user_id
    AND auth.uid() IS NOT NULL
    AND (
      p.user_id = auth.uid()
      OR public.is_admin_or_super(auth.uid())
      OR (p.centre_id IS NOT NULL AND (
            public.has_permission(auth.uid(), 'students', 'edit', p.centre_id)
            OR public.has_permission(auth.uid(), 'students', 'view', p.centre_id)))
    )
$function$;
REVOKE EXECUTE ON FUNCTION public.get_profile_lock_fields(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_profile_lock_fields(uuid) TO authenticated, service_role;

-- cbt_live_tests_for_batch(uuid): superseded by cbt_live_tests_for_me() (the kiosk page
-- calls that one after cbt-login has signed the student in). Nothing calls the old
-- function; anon never needs it (it lists live kiosk tests for any batch id).
REVOKE EXECUTE ON FUNCTION public.cbt_live_tests_for_batch(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cbt_live_tests_for_batch(uuid) TO authenticated, service_role;
-- enquiry_recently_submitted(text, text) is left callable by anon on purpose: the public
-- contact form (ContactPage) uses it for duplicate-submission checks.

-- ── 6. Trigger functions: no caller EXECUTE ──────────────────────────────────
-- PostgreSQL checks EXECUTE on a trigger function only when the trigger is created, not
-- when it fires, so revoking it changes nothing for writes but removes them from the
-- exposed RPC surface (/rest/v1/rpc rejects them anyway; this silences the advisor and
-- avoids surprises). Only functions in schema public that RETURN trigger.
DO $trg$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.prorettype = 'trigger'::regtype
      AND NOT EXISTS (SELECT 1 FROM pg_depend d
                      WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
  END LOOP;
END
$trg$;

-- ── 7. Fixed search_path ─────────────────────────────────────────────────────
DO $sp$
DECLARE
  v_sig text;
BEGIN
  FOREACH v_sig IN ARRAY ARRAY[
    'public.nta_norm_subject(text)',
    'public.nta_subject_order(text)',
    'public.nta_wrong_ratio(numeric, numeric)',
    'public.nta_rank(jsonb, text)',
    'public._pct_decode(text)'
  ] LOOP
    IF to_regprocedure(v_sig) IS NOT NULL THEN
      EXECUTE format('ALTER FUNCTION %s SET search_path = public', v_sig);
    ELSE
      RAISE NOTICE 'search_path: % not found, skipped', v_sig;
    END IF;
  END LOOP;
END
$sp$;

-- ── 8. Duplicate indexes ─────────────────────────────────────────────────────
-- Each pair has the same table, columns, opclasses, expressions and predicate. The first
-- index is dropped only while its twin still exists; unique / constraint indexes are kept.
DO $dup$
DECLARE
  v_pair text[];
  v_pairs text[][] := ARRAY[
    ARRAY['tests_centre_id_idx',         'idx_tests_centre'],
    ARRAY['test_series_centre_id_idx',   'idx_test_series_centre'],
    ARRAY['idx_center_banners_center',   'idx_centre_banners_centre'],
    ARRAY['idx_suppressed_emails_email', 'suppressed_emails_email_key'],
    ARRAY['idx_unsubscribe_tokens_token','email_unsubscribe_tokens_token_key'],
    ARRAY['idx_video_notes_user',        'subtopic_video_notes_user_id_video_id_key']
  ];
BEGIN
  FOREACH v_pair SLICE 1 IN ARRAY v_pairs LOOP
    IF EXISTS (
      SELECT 1
      FROM pg_index a
      JOIN pg_index b ON b.indrelid = a.indrelid
      WHERE a.indexrelid = to_regclass('public.' || v_pair[1])
        AND b.indexrelid = to_regclass('public.' || v_pair[2])
        AND a.indkey::text = b.indkey::text
        AND a.indclass::text = b.indclass::text
        AND COALESCE(pg_get_expr(a.indexprs, a.indrelid), '') = COALESCE(pg_get_expr(b.indexprs, b.indrelid), '')
        AND COALESCE(pg_get_expr(a.indpred, a.indrelid), '') = COALESCE(pg_get_expr(b.indpred, b.indrelid), '')
        AND NOT EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conindid = a.indexrelid)
    ) THEN
      EXECUTE format('DROP INDEX IF EXISTS public.%I', v_pair[1]);
    END IF;
  END LOOP;
END
$dup$;

-- ── 9. Indexes ───────────────────────────────────────────────────────────────
-- Question bank filters (useQuestionBank: stream / class_level / subject equality).
-- centre_id is not the leading column: the app filters it with an OR
-- (centre_id IS NULL OR centre_id = X) or not at all, and question_bank_centre_id_idx
-- already covers it.
CREATE INDEX IF NOT EXISTS question_bank_filter_idx
  ON public.question_bank (stream, class_level, subject);

-- Kiosk login: cbt_verify_password matches upper(roll_number) = upper(_roll); without
-- an expression index that is a sequential scan of profiles per login.
CREATE INDEX IF NOT EXISTS profiles_roll_number_upper_idx
  ON public.profiles (upper(roll_number));
