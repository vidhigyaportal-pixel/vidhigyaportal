-- Vidhigya exam taxonomy (runs after 20261222100000_rebrand_vidhigya.sql).
--
-- The portal was forked from a JEE/NEET coaching portal. This migration replaces the
-- JEE/NEET defaults in the database with Vidhigya's law & management exams. The app-side
-- source of truth is src/lib/examPattern.ts (EXAM_PATTERNS) and src/lib/constants.ts
-- (STREAMS, STREAM_BATCH_PREFIX, STREAM_CLASSES); keep the rows below in step with it.
--
-- Idempotent: safe to run more than once. Deletes nothing.
--
-- Not done here, on purpose:
--   * PAN-India batch rows (course_batches with centre_id IS NULL, coded e.g. CLAT-XII,
--     CLATPG-PG, IPM-XI, CUET-XIII, JUD-PG) are NOT created: they belong to a course and no
--     Vidhigya courses exist yet. Admins create them under Batches & CBT Setup once courses
--     exist; bulk-import resolves them by code. create_standard_batches() has been a no-op
--     since 20260813060000, so no DB function hard-codes JEE/NEET batch codes any more.
--   * Existing tests/questions keep their stored exam_pattern / subject (legacy slugs such as
--     'jee-main' display as stored).
--   * nta_rank()/nta_subject_order() keep their JEE/NEET tie-break subject order for legacy
--     slugs; for every Vidhigya exam the order is empty, so ties fall through to the generic
--     accuracy and submission-time rules (no published Vidhigya subject tie-break order).

-- ── 1. exams: stream column ────────────────────────────────────────────────
-- Lets the exam list be grouped/filtered by Vidhigya stream ("Law UG", "Law PG",
-- "Management", "CUET", "Judiciary" — STREAMS in src/lib/constants.ts). Nullable: legacy
-- rows and admin-added exams may have none. Existing RLS (read active rows: everyone;
-- write: admin/super_admin) and table grants cover the new column.
ALTER TABLE public.exams ADD COLUMN IF NOT EXISTS stream text;
COMMENT ON COLUMN public.exams.stream IS
  'Vidhigya stream (STREAMS in src/lib/constants.ts). NULL for legacy or uncategorised exams.';

-- ── 2. exams: retire the JEE/NEET-era rows (kept, not deleted — tests may reference codes) ──
-- 'boost' is left untouched pending the owner's decision on BOOST.
UPDATE public.exams
SET is_active = false
WHERE code IN ('jee-main', 'jee-advanced', 'neet', 'boards', 'foundation', 'bftp')
  AND is_active;

-- ── 3. exams: one active row per EXAM_PATTERNS code ─────────────────────────
-- Descriptions restate the brochure pattern from src/lib/examPattern.ts; values the
-- brochures don't give are left to be set per test.
DROP TABLE IF EXISTS pg_temp._vidhigya_exams;
CREATE TEMP TABLE _vidhigya_exams (code text, name text, stream text, sort_order int, description text);
INSERT INTO _vidhigya_exams (code, name, stream, sort_order, description) VALUES
  ('clat',         'CLAT',                    'Law UG',     1,  'Common Law Admission Test (Law UG). Brochure pattern: 120 questions, 120 min, +1 / -0.25.'),
  ('ailet',        'AILET',                   'Law UG',     2,  'Law UG. Brochure pattern: 150 questions, 120 min, +1 / -0.25.'),
  ('slat',         'SLAT',                    'Law UG',     3,  'Law UG. Brochure pattern: 60 questions, 60 min, +1, no negative marking.'),
  ('mhcet-law',    'MHCET Law',               'Law UG',     4,  'Law UG. Brochure pattern: 120 questions, 120 min, +1, no negative marking.'),
  ('clat-pg',      'CLAT PG',                 'Law PG',     5,  'Law PG (LL.M.). Brochure pattern: 120 questions, 120 min, +1 / -0.25.'),
  ('ailet-pg',     'AILET PG',                'Law PG',     6,  'Law PG (LL.M.). Brochure pattern: 120 min, -0.25 negative marking; question count set per test.'),
  ('cuet-pg',      'CUET PG (LL.M.)',         'Law PG',     7,  'Law PG (LL.M.). Brochure pattern: 105 min, -1 negative marking; question count set per test.'),
  ('ipmat-indore', 'IPMAT Indore',            'Management', 8,  'Management (UG). Brochure pattern: 90 questions, 120 min, +4 / -1.'),
  ('ipmat-rohtak', 'IPMAT Rohtak',            'Management', 9,  'Management (UG). Brochure pattern: 120 questions, 120 min, +4 / -1.'),
  ('jipmat',       'JIPMAT',                  'Management', 10, 'Management (UG). Brochure pattern: 100 questions, 150 min, +4 / -1.'),
  ('npat',         'NPAT (NMIMS)',            'Management', 11, 'Management (UG). Brochure pattern: 120 questions, 100 min, +1, no negative marking.'),
  ('set',          'SET (Symbiosis)',         'Management', 12, 'Management (UG). Brochure pattern: 60 questions, 60 min, +1, no negative marking.'),
  ('cuet-ug',      'CUET (UG)',               'CUET',       13, 'CUET (UG). Brochure pattern: +5 / -1; question count and timing set per test.'),
  ('judiciary',    'Judiciary (Civil Judge)', 'Judiciary',  14, 'Judiciary (civil judge) exams. No brochure pattern; set per test.');

-- An admin may already have added one of these exams by name with another/no code:
-- adopt that row (give it the code) instead of failing on exams_name_key.
UPDATE public.exams e
SET code = v.code
FROM _vidhigya_exams v
WHERE e.name = v.name
  AND e.code IS DISTINCT FROM v.code
  AND NOT EXISTS (SELECT 1 FROM public.exams x WHERE x.code = v.code);

INSERT INTO public.exams (code, name, stream, sort_order, description, is_active)
SELECT code, name, stream, sort_order, description, true
FROM _vidhigya_exams
ON CONFLICT (code) DO UPDATE
SET name        = EXCLUDED.name,
    stream      = EXCLUDED.stream,
    sort_order  = EXCLUDED.sort_order,
    description = EXCLUDED.description,
    is_active   = true;

DROP TABLE _vidhigya_exams;

-- ── 4. Column defaults: JEE → CLAT (DEFAULT_EXAM_PATTERN = 'clat') ──────────
-- Only affects rows inserted without these values; existing rows are unchanged.
-- CLAT brochure pattern: 120 min, +1 per correct, -0.25 per wrong.
ALTER TABLE public.tests
  ALTER COLUMN exam_pattern     SET DEFAULT 'clat',
  ALTER COLUMN duration_minutes SET DEFAULT 120,
  ALTER COLUMN correct_marks    SET DEFAULT 1,
  ALTER COLUMN wrong_marks      SET DEFAULT -0.25;
COMMENT ON COLUMN public.tests.exam_pattern IS
  'Exam code from src/lib/examPattern.ts EXAM_PATTERNS (e.g. clat, ailet, ipmat-indore). Legacy slugs are kept as stored.';

ALTER TABLE public.test_questions
  ALTER COLUMN marks_correct SET DEFAULT 1,
  ALTER COLUMN marks_wrong   SET DEFAULT -0.25;

ALTER TABLE public.question_bank
  ALTER COLUMN marks_correct SET DEFAULT 1,
  ALTER COLUMN marks_wrong   SET DEFAULT -0.25;

-- subtopic_quiz_questions.negative_marks was numeric(3,1): a CLAT -0.25 would be stored
-- as 0.3. Widen to two decimals (no data loss; column grants are kept by ALTER TYPE).
ALTER TABLE public.subtopic_quiz_questions
  ALTER COLUMN negative_marks TYPE numeric(5,2),
  ALTER COLUMN negative_marks SET DEFAULT 0.25,
  ALTER COLUMN marks          SET DEFAULT 1;

-- ── 5. Document the taxonomy on the batch columns ──────────────────────────
COMMENT ON COLUMN public.course_batches.stream IS
  'Vidhigya stream (STREAMS in src/lib/constants.ts: Law UG, Law PG, Management, CUET, Judiciary).';
COMMENT ON COLUMN public.course_batches.code IS
  'Batch code. PAN-India batches (centre_id IS NULL) use <STREAM_BATCH_PREFIX>-<class>, e.g. CLAT-XII, CLATPG-PG, IPM-XIII, CUET-XII, JUD-PG.';
