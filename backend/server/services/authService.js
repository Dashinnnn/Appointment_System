import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { createHash, randomBytes } from 'node:crypto'
import * as users from '../models/userModel.js'
import { sendVerificationEmail, sendFacultyCredentials, sendPasswordResetEmail } from './emailService.js'
const secret = () => process.env.JWT_SECRET ?? 'cpspa-local-development-secret-change-before-deployment'
const fail = (status, message) => Object.assign(new Error(message), { status })
export const toPublicUser = (row) => ({ id: Number(row.id), name: row.name, email: row.email, role: row.role, studentId: row.student_id, program: row.program, section: row.section, yearLevel: row.year_level, employeeId: row.employee_id, phone: row.phone, emailVerified: row.email_verified, mustChangePassword: row.must_change_password, suspended: Boolean(row.suspended_at) })
const session = (user) => ({ user, token: jwt.sign({ sub: String(user.id), role: user.role }, secret(), { expiresIn: '12h' }) })
const hashToken = (token) => createHash('sha256').update(token).digest('hex')
const mapDbError = (error) => error.code === '23505' ? fail(409, error.constraint?.includes('student_id') ? 'That student number is already registered.' : error.constraint?.includes('employee_id') ? 'That employee ID is already in use.' : 'An account with that email already exists.') : error
export async function registerStudent({ email, password, firstName, lastName, studentId, yearLevel, section }) {
  if (![email, password, firstName, lastName, studentId, yearLevel, section].every((value) => typeof value === 'string' && value.trim())) throw fail(400, 'Complete all required student registration fields.')
  if (!/^\d{4}-\d{5}-MN-\d$/.test(studentId.trim())) throw fail(400, 'Enter your student ID in the format ####-#####-MN-# (for example, 2025-12345-MN-1).')
  password = password.trim()
  if (!/^\S+@\S+\.\S+$/.test(email.trim()) || password.length < 8) throw fail(400, 'Enter a valid email and a password of at least 8 characters.')
  try {
    const rawToken = randomBytes(32).toString('hex')
    const id = studentId.trim()
    const name = `${firstName.trim()} ${lastName.trim()}`
    const row = await users.createStudent({ name, email: email.trim(), passwordHash: await bcrypt.hash(password, 12), studentId: id, yearLevel: yearLevel.trim(), section: section.trim(), verificationTokenHash: hashToken(rawToken), verificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) })
    try { await sendVerificationEmail(row.email, row.name, `${process.env.APP_URL ?? 'http://localhost:5173'}/?verify=${rawToken}`) }
    catch (error) { await users.deleteUser(row.id); throw error }
    return { message: 'Account created. Check your email for a verification link before signing in.' }
  } catch (error) { throw mapDbError(error) }
}
export async function verifyStudentEmail(token) {
  if (typeof token !== 'string' || token.length < 32) throw fail(400, 'This verification link is invalid or expired.')
  if (!(await users.verifyEmail(hashToken(token)))) throw fail(400, 'This verification link is invalid or expired.')
  return { message: 'Email verified. You can now sign in.' }
}
export async function requestPasswordReset(email) {
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim())) throw fail(400, 'Enter a valid email address.')
  const row = await users.findByEmail(email.trim())
  if (!row) return { message: 'If an account exists for that email, a reset link has been sent.' }
  const rawToken = randomBytes(32).toString('hex')
  await users.savePasswordResetToken(row.email, hashToken(rawToken), new Date(Date.now() + 30 * 60 * 1000))
  try { await sendPasswordResetEmail(row.email, row.name, `${process.env.APP_URL ?? 'http://localhost:5173'}/?reset=${rawToken}`) }
  catch (error) { await users.savePasswordResetToken(row.email, null, null); throw error }
  return { message: 'If an account exists for that email, a reset link has been sent.' }
}
export async function completePasswordReset(token, newPassword) {
  if (typeof token !== 'string' || token.length < 32) throw fail(400, 'This reset link is invalid or expired. Request another one.')
  if (typeof newPassword !== 'string' || newPassword.trim().length < 10) throw fail(400, 'Choose a password with at least 10 characters.')
  const row = await users.resetPassword(hashToken(token), await bcrypt.hash(newPassword.trim(), 12))
  if (!row) throw fail(400, 'This reset link is invalid or expired. Request another one.')
  return { message: 'Your password has been reset. You can now sign in.' }
}
export async function login({ email, password, role }) {
  if (typeof email !== 'string' || typeof password !== 'string' || !['student', 'faculty'].includes(role)) throw fail(400, 'Enter your email and password, then choose your account type.')
  const row = await users.findByEmail(email.trim())
  const matches = row && (row.role === role || (role === 'faculty' && row.role === 'superadmin'))
  if (!matches || !(await bcrypt.compare(password.trim(), row.password_hash))) throw fail(401, 'Email, password, or account type is incorrect.')
  if (row.suspended_at) throw fail(403, 'This account has been suspended. Contact CPSPA administration.')
  if (row.role === 'student' && !row.email_verified) throw fail(403, 'Verify your email address before signing in.')
  return session(toPublicUser(row))
}
export async function changePassword(id, currentPassword, newPassword) {
  if (typeof newPassword !== 'string' || newPassword.trim().length < 10) throw fail(400, 'Choose a password with at least 10 characters.')
  const row = await users.findById(id)
  if (!row || (!row.must_change_password && !currentPassword) || (currentPassword && !(await bcrypt.compare(currentPassword, row.password_hash)))) throw fail(400, 'Current password is incorrect.')
  return { user: toPublicUser(await users.updatePassword(id, await bcrypt.hash(newPassword.trim(), 12))) }
}
export async function currentUser(id) {
  const row = await users.findPublicById(id)
  if (!row) throw fail(401, 'Account not found.')
  if (row.suspended_at) throw fail(401, 'This account has been suspended.')
  return toPublicUser(row)
}
export async function createFaculty({ email, firstName, lastName }) {
  if (![firstName, lastName].every((value) => typeof value === 'string' && value.trim())) throw fail(400, 'Enter the professor’s first and last name.')
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim())) throw fail(400, 'Enter a valid professor email address.')
  const temporaryPassword = randomBytes(12).toString('base64url')
  try {
    const cleanEmail = email.trim().toLowerCase()
    const name = `${firstName.trim()} ${lastName.trim()}`
    const row = await users.createFaculty({ name, email: cleanEmail, passwordHash: await bcrypt.hash(temporaryPassword, 12) })
    try { await sendFacultyCredentials(cleanEmail, name, temporaryPassword) } catch (error) { await users.deleteUser(row.id); throw error }
    return toPublicUser(row)
  } catch (error) { throw mapDbError(error) }
}
export const allFaculty = async () => (await users.listFaculty()).map(toPublicUser)
export const managedAccounts = async () => (await users.listManagedAccounts()).map((row) => ({ ...toPublicUser(row), suspended: Boolean(row.suspended_at) }))
export async function manageAccount(id, action) {
  if (!['suspend','restore','delete'].includes(action)) throw fail(400, 'Choose suspend, restore, or delete.')
  if (action === 'delete') { const result = await users.deleteManagedUser(id); if (!result.rowCount) throw fail(404, 'Account not found.'); return { deleted: true } }
  const result = await users.setSuspended(id, action === 'suspend')
  if (!result.rowCount) throw fail(404, 'Account not found.')
  return { suspended: action === 'suspend' }
}
export function verifyToken(token) { return jwt.verify(token, secret()) }
