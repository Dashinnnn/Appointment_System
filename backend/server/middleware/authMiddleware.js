import { currentUser, verifyToken } from '../services/authService.js'
export async function requireAuth(req, res, next) {
  try { const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : ''; req.user = await currentUser(verifyToken(token).sub); if (req.user.mustChangePassword && !['/password', '/me'].includes(req.path)) return res.status(403).json({ error: 'Change your temporary password before continuing.', code: 'PASSWORD_CHANGE_REQUIRED' }); next() }
  catch { res.status(401).json({ error: 'Please sign in to continue.' }) }
}
export function requireSuperadmin(req, res, next) {
  if (req.user?.role !== 'superadmin') return res.status(403).json({ error: 'Only a superadmin can manage faculty accounts.' })
  next()
}
