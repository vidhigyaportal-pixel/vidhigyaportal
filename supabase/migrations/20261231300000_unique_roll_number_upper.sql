-- Roll numbers that differ only by letter case are the same roll: the CBT kiosk login
-- matches upper(roll_number), but the only unique index was case-sensitive, so two
-- students could hold "KOTA0001" and "kota0001".
--
-- The index is built only when the data already satisfies it, so applying this can
-- never fail or change a row. If it is skipped, fix the listed rolls and run it again.
DO $$
DECLARE
  _clashes text;
BEGIN
  SELECT string_agg(roll, ', ')
    INTO _clashes
    FROM (
      SELECT upper(roll_number) AS roll
        FROM public.profiles
       WHERE roll_number IS NOT NULL
       GROUP BY upper(roll_number)
      HAVING count(*) > 1
    ) d;

  IF _clashes IS NULL THEN
    CREATE UNIQUE INDEX IF NOT EXISTS profiles_roll_number_upper_uniq
      ON public.profiles (upper(roll_number))
      WHERE roll_number IS NOT NULL;
  ELSE
    RAISE WARNING 'profiles_roll_number_upper_uniq NOT created; duplicate roll numbers: %', _clashes;
  END IF;
END $$;
