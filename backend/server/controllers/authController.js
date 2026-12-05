import * as auth from '../services/authService.js'
export async function register(req, res, next) {
  if (req.body?.role === 'faculty') return res.status(403).json({ error: 'Faculty accounts must be created by a superadmin.' })
  try { res.status(201).json(await auth.registerStudent(req.body ?? {})) } catch (error) { next(error) }
}
export async function login(req, res, next) { try { res.json(await auth.login(req.body ?? {})) } catch (error) { next(error) } }
export async function verifyEmail(req, res, next) { try { res.json(await auth.verifyStudentEmail(req.body?.token)) } catch (error) { next(error) } }
export async function requestPasswordReset(req, res, next) { try { res.json(await auth.requestPasswordReset(req.body?.email)) } catch (error) { next(error) } }
export async function completePasswordReset(req, res, next) { try { res.json(await auth.completePasswordReset(req.body?.token, req.body?.newPassword)) } catch (error) { next(error) } }
export async function changePassword(req, res, next) { try { res.json(await auth.changePassword(req.user.id, req.body?.currentPassword, req.body?.newPassword)) } catch (error) { next(error) } }
export async function me(req, res, next) {
  try { const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : ''; res.json({ user: await auth.currentUser(auth.verifyToken(token).sub) }) }
  catch (error) { next(Object.assign(error, { status: 401, message: 'Session expired. Please sign in again.' })) }
}
