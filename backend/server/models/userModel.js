import { pool } from '../config/database.js'
const publicFields = 'id, name, email, role, student_id, program, section, year_level, employee_id, phone, email_verified, must_change_password, suspended_at'
export const findByEmail = async (email) => (await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()])).rows[0] ?? null
export const findPublicById = async (id) => (await pool.query(`SELECT ${publicFields} FROM users WHERE id = $1`, [id])).rows[0] ?? null
export const createStudent = async ({ name, email, passwordHash, studentId, yearLevel, section, verificationTokenHash, verificationExpiresAt }) => (await pool.query(`INSERT INTO users (name, email, password_hash, role, student_id, year_level, section, email_verified, verification_token_hash, verification_expires_at) VALUES ($1, $2, $3, 'student', $4, $5, $6, FALSE, $7, $8) RETURNING ${publicFields}`, [name, email.toLowerCase(), passwordHash, studentId, yearLevel, section, verificationTokenHash, verificationExpiresAt])).rows[0]
export const createFaculty = async ({ name, email, passwordHash }) => (await pool.query(`INSERT INTO users (name, email, password_hash, role, must_change_password) VALUES ($1, $2, $3, 'faculty', TRUE) RETURNING ${publicFields}`, [name, email.toLowerCase(), passwordHash])).rows[0]
export const verifyEmail = async (tokenHash) => (await pool.query(`UPDATE users SET email_verified = TRUE, verification_token_hash = NULL, verification_expires_at = NULL WHERE verification_token_hash = $1 AND verification_expires_at > NOW() RETURNING ${publicFields}`, [tokenHash])).rows[0] ?? null
export const savePasswordResetToken = async (email, tokenHash, expiresAt) => (await pool.query('UPDATE users SET password_reset_token_hash=$2,password_reset_expires_at=$3 WHERE email=$1 RETURNING id,name,email', [email.toLowerCase(), tokenHash, expiresAt])).rows[0] ?? null
export const resetPassword = async (tokenHash, passwordHash) => (await pool.query(`UPDATE users SET password_hash=$2,email_verified=TRUE,must_change_password=FALSE,password_reset_token_hash=NULL,password_reset_expires_at=NULL WHERE password_reset_token_hash=$1 AND password_reset_expires_at>NOW() RETURNING ${publicFields}`, [tokenHash, passwordHash])).rows[0] ?? null
export const updatePassword = async (id, passwordHash) => (await pool.query(`UPDATE users SET password_hash = $2, must_change_password = FALSE WHERE id = $1 RETURNING ${publicFields}`, [id, passwordHash])).rows[0]
export const findById = async (id) => (await pool.query('SELECT * FROM users WHERE id = $1', [id])).rows[0] ?? null
export const deleteUser = async (id) => pool.query('DELETE FROM users WHERE id = $1', [id])
export const listFaculty = async () => (await pool.query(`SELECT ${publicFields}, created_at FROM users WHERE role = 'faculty' AND suspended_at IS NULL ORDER BY name`)).rows
export const listManagedAccounts = async () => (await pool.query(`SELECT ${publicFields}, created_at, suspended_at FROM users WHERE role IN ('student','faculty') ORDER BY role,name`)).rows
export const setSuspended = async (id, suspended) => pool.query("UPDATE users SET suspended_at=CASE WHEN $2 THEN COALESCE(suspended_at,NOW()) ELSE NULL END WHERE id=$1 AND role IN ('student','faculty')", [id,suspended])
export const deleteManagedUser = async (id) => pool.query("DELETE FROM users WHERE id=$1 AND role IN ('student','faculty')", [id])
export const upsertSeedUser = async ({ name, email, passwordHash, role, studentId = null, program = null, section = null }) => {
  await pool.query(`INSERT INTO users (name, email, password_hash, role, student_id, program, section) VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role, student_id = EXCLUDED.student_id, program = EXCLUDED.program, section = EXCLUDED.section`,
  [name, email.toLowerCase(), passwordHash, role, studentId, program, section])
}
