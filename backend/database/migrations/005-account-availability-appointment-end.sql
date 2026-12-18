ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS ends_at TIMESTAMPTZ;
UPDATE appointments SET ends_at = starts_at + INTERVAL '1 hour' WHERE ends_at IS NULL;
ALTER TABLE appointments ALTER COLUMN ends_at SET NOT NULL;
CREATE TABLE IF NOT EXISTS faculty_availability (
  faculty_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 6),
  starts_at TIME NOT NULL,
  ends_at TIME NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (faculty_id, weekday),
  CHECK (ends_at > starts_at)
);
INSERT INTO faculty_availability (faculty_id,weekday,starts_at,ends_at)
SELECT users.id, weekdays.weekday, '07:00', '17:00' FROM users CROSS JOIN generate_series(1,6) AS weekdays(weekday)
WHERE role IN ('faculty','superadmin') ON CONFLICT DO NOTHING;
