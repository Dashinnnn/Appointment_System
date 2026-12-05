CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'superadmin')),
  student_id TEXT UNIQUE,
  program TEXT,
  section TEXT,
  year_level TEXT,
  employee_id TEXT UNIQUE,
  phone TEXT,
  email_verified BOOLEAN NOT NULL DEFAULT TRUE,
  verification_token_hash TEXT,
  verification_expires_at TIMESTAMPTZ,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((role = 'student' AND student_id IS NOT NULL AND employee_id IS NULL)
      OR (role = 'faculty' AND student_id IS NULL)
      OR (role = 'superadmin' AND student_id IS NULL AND employee_id IS NULL))
);
