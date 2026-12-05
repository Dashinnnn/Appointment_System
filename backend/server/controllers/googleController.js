import { getGoogleAuthorizationUrl, saveGoogleAuthorization } from '../services/googleCalendarService.js'
export async function authorize(req, res, next) { try { res.json({ url: getGoogleAuthorizationUrl(req.user.id) }) } catch (error) { next(error) } }
export async function callback(req, res) {
  try { await saveGoogleAuthorization(req.query.code, req.query.state); res.redirect(`${process.env.APP_URL ?? 'http://localhost:5173'}/?google=connected`) }
  catch { res.redirect(`${process.env.APP_URL ?? 'http://localhost:5173'}/?google=error`) }
}
