ALTER TABLE users ADD COLUMN IF NOT EXISTS year_level TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_token_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_expires_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_refresh_token TEXT;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_identity_check;
ALTER TABLE users ADD CONSTRAINT users_identity_check CHECK (
  (role = 'student' AND student_id IS NOT NULL AND employee_id IS NULL)
  OR (role = 'faculty' AND student_id IS NULL)
  OR (role = 'superadmin' AND student_id IS NULL AND employee_id IS NULL)
);

CREATE TABLE IF NOT EXISTS appointments (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  faculty_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('Consultation','Document submission','Grade inquiry','Academic Advising','Enrollment Assistance','Request for documents','Clearance processing','Thesis / Research Consultation','Others')),
  other_category TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes = 60),
  mode TEXT NOT NULL CHECK (mode IN ('face_to_face','video_call')),
  student_note TEXT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','rejected','reschedule_proposed','awaiting_arrival','in_progress','documents_pending','ready_for_pickup','completed','cancelled')),
  faculty_note TEXT,
  location TEXT,
  meeting_url TEXT,
  meeting_event_id TEXT,
  return_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (category <> 'Others' OR NULLIF(BTRIM(other_category), '') IS NOT NULL)
);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS meeting_event_id TEXT;
CREATE INDEX IF NOT EXISTS appointments_student_time_idx ON appointments(student_id, starts_at);
CREATE INDEX IF NOT EXISTS appointments_faculty_time_idx ON appointments(faculty_id, starts_at);

CREATE TABLE IF NOT EXISTS conversations (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  faculty_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, faculty_id),
  CHECK(student_id <> faculty_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(BTRIM(body)) BETWEEN 1 AND 4000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS messages_conversation_idx ON messages(conversation_id, id);
