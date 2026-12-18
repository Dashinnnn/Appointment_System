DO $$
DECLARE constraint_name TEXT;
BEGIN
  FOR constraint_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'faculty_availability'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%ends_at > starts_at%'
  LOOP
    EXECUTE format('ALTER TABLE faculty_availability DROP CONSTRAINT %I', constraint_name);
  END LOOP;
END $$;

ALTER TABLE faculty_availability
  ADD CONSTRAINT faculty_availability_distinct_times CHECK (ends_at <> starts_at);
