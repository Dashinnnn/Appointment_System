ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('student', 'faculty', 'superadmin'));
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_check;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_identity_check;
ALTER TABLE users ADD CONSTRAINT users_identity_check CHECK (
  (role = 'student' AND student_id IS NOT NULL AND employee_id IS NULL)
  OR (role = 'faculty' AND employee_id IS NOT NULL AND student_id IS NULL)
  OR (role = 'superadmin' AND student_id IS NULL AND employee_id IS NULL)
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT;
