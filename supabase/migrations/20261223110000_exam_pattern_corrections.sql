-- Exam pattern corrections confirmed by Vidhigya on 2026-12-23 (brochure conflicts #8, #11, #12).
-- Mirrors src/lib/examPattern.ts. Idempotent.
--   * CUET PG (LL.M.): CBT, 75 questions, 300 marks, 90 min, +4 / -1.
--   * IPMAT Indore: 90 questions, 120 min (QA short answer 15 + QA MCQ 30 + VA 45, 40 min each).
--   * ILI LL.M. (new): 140 objective + 4 subjective questions, 180 marks + 20 viva, 2.5 h, 53 seats.

UPDATE public.exams
SET description = 'Law PG (LL.M.). Computer-based test: 75 questions, 300 marks, 90 min, +4 / -1.'
WHERE code = 'cuet-pg';

UPDATE public.exams
SET description = 'Management (UG). 90 questions, 120 min, +4 / -1: QA short answer 15, QA MCQ 30, Verbal Ability 45 (40 min each).'
WHERE code = 'ipmat-indore';

-- Make room for ILI after CUET PG (sort_order 8); shift the later exams down by one, once.
UPDATE public.exams
SET sort_order = sort_order + 1
WHERE stream IS NOT NULL
  AND sort_order >= 8
  AND code <> 'ili'
  AND NOT EXISTS (SELECT 1 FROM public.exams WHERE code = 'ili');

-- An admin may already have added ILI by name: adopt that row instead of failing on exams_name_key.
UPDATE public.exams
SET code = 'ili'
WHERE name = 'ILI LL.M.'
  AND code IS DISTINCT FROM 'ili'
  AND NOT EXISTS (SELECT 1 FROM public.exams WHERE code = 'ili');

INSERT INTO public.exams (code, name, stream, sort_order, description, is_active)
VALUES ('ili', 'ILI LL.M.', 'Law PG', 8,
        'Law PG (LL.M.), Indian Law Institute. 140 objective + 4 subjective legal-writing questions; 180 marks before viva, 200 including viva; 2.5 hours; 53 seats.',
        true)
ON CONFLICT (code) DO UPDATE
SET name        = EXCLUDED.name,
    stream      = EXCLUDED.stream,
    sort_order  = EXCLUDED.sort_order,
    description = EXCLUDED.description,
    is_active   = true;
