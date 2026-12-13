import jwt from 'jsonwebtoken'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { pool } from '../config/database.js'

const jwtSecret = () => process.env.JWT_SECRET ?? 'cpspa-local-development-secret-change-before-deployment'
function googleTokenKey() {
  if (!process.env.GOOGLE_TOKEN_ENCRYPTION_KEY || process.env.GOOGLE_TOKEN_ENCRYPTION_KEY.length < 32) throw Object.assign(new Error('Set a random GOOGLE_TOKEN_ENCRYPTION_KEY of at least 32 characters before connecting Google Calendar.'), { status: 503 })
  return createHash('sha256').update(process.env.GOOGLE_TOKEN_ENCRYPTION_KEY).digest()
}
function encryptToken(token) {
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', googleTokenKey(), nonce)
  const ciphertext = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
  return `v1.${nonce.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${ciphertext.toString('base64url')}`
}
function decryptToken(value) {
  const [version, nonce, tag, ciphertext] = value.split('.')
  if (version !== 'v1') throw Object.assign(new Error('Stored Google Calendar credentials need to be reconnected.'), { status: 409 })
  const decipher = createDecipheriv('aes-256-gcm', googleTokenKey(), Buffer.from(nonce, 'base64url'))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64url')), decipher.final()]).toString('utf8')
}

export function getGoogleAuthorizationUrl(userId) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) throw Object.assign(new Error('Google Calendar OAuth is not configured.'), { status: 503 })
  const state = jwt.sign({ sub: String(userId), purpose: 'google_calendar_connect' }, jwtSecret(), { expiresIn: '10m' })
  const redirectUri = process.env.GOOGLE_REDIRECT_URI ?? 'http://localhost:4000/api/google/callback'
  const query = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'code', access_type: 'offline', prompt: 'consent', scope: 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.email', state })
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`
}

export async function saveGoogleAuthorization(code, state) {
  let claims
  try { claims = jwt.verify(state, jwtSecret()) } catch { throw Object.assign(new Error('Google authorization state expired. Please try again.'), { status: 400 }) }
  if (claims.purpose !== 'google_calendar_connect') throw Object.assign(new Error('Invalid Google authorization response.'), { status: 400 })
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID ?? '', client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '', redirect_uri: process.env.GOOGLE_REDIRECT_URI ?? 'http://localhost:4000/api/google/callback', grant_type: 'authorization_code' }) })
  const tokens = await response.json()
  if (!response.ok || !tokens.refresh_token) throw Object.assign(new Error('Google did not return a refresh token. Reconnect and approve calendar access.'), { status: 400 })
  const saved = await pool.query("UPDATE users SET google_refresh_token=$2 WHERE id=$1 AND role IN ('faculty','superadmin')", [claims.sub, encryptToken(tokens.refresh_token)])
  if (!saved.rowCount) throw Object.assign(new Error('The signed-in account is no longer available. Sign in again and reconnect Google Calendar.'), { status: 404 })
  return claims.sub
}

export async function createMeetEvent({ title, description, startsAt, endsAt, attendee, facultyId }) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) throw Object.assign(new Error('Google Meet is not configured.'), { status: 503 })
  const account = await pool.query("SELECT google_refresh_token FROM users WHERE id=$1 AND role IN ('faculty','superadmin')", [facultyId])
  const refreshToken = account.rows[0]?.google_refresh_token ? decryptToken(account.rows[0].google_refresh_token) : null
  if (!refreshToken) throw Object.assign(new Error('This professor account has no saved Google Calendar connection. Connect Google Calendar from the professor dashboard, then retry the appointment.'), { status: 409 })
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, refresh_token: refreshToken, grant_type: 'refresh_token' })
  })
  const tokenData = await tokenResponse.json()
  if (!tokenResponse.ok) throw Object.assign(new Error('Google Calendar authorization failed.'), { status: 502 })
  const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID ?? 'primary')
  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?conferenceDataVersion=1&sendUpdates=all`, {
    method: 'POST', headers: { Authorization: `Bearer ${tokenData.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ summary: title, description, start: { dateTime: startsAt }, end: { dateTime: (endsAt ? new Date(endsAt) : new Date(new Date(startsAt).getTime() + 60 * 60 * 1000)).toISOString() }, attendees: [{ email: attendee }], conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: 'hangoutsMeet' } } } })
  })
  const event = await response.json()
  if (!response.ok) {
    const detail = event.error?.message ?? `Google Calendar returned HTTP ${response.status}.`
    console.error('Google Calendar event creation failed:', { status: response.status, error: event.error })
    throw Object.assign(new Error(`Google Calendar could not create the event: ${detail}`), { status: 502 })
  }
  if (event.hangoutLink) return { url: event.hangoutLink, eventId: event.id }
  for (let attempt = 0; attempt < 5; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 1200))
    const poll = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(event.id)}?conferenceDataVersion=1`, { headers: { Authorization: `Bearer ${tokenData.access_token}` } })
    const latest = await poll.json()
    if (latest.hangoutLink) return { url: latest.hangoutLink, eventId: event.id }
    if (latest.conferenceData?.createRequest?.status?.statusCode === 'failure') break
  }
  await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(event.id)}?sendUpdates=all`, { method: 'DELETE', headers: { Authorization: `Bearer ${tokenData.access_token}` } })
  throw Object.assign(new Error('Google did not finish creating a Meet link. Please reconnect Calendar and try again.'), { status: 502 })
}

export async function deleteCalendarEvent({ facultyId, eventId }) {
  if (!eventId) return
  const account = await pool.query("SELECT google_refresh_token FROM users WHERE id=$1 AND role IN ('faculty','superadmin')", [facultyId])
  const refreshToken = account.rows[0]?.google_refresh_token ? decryptToken(account.rows[0].google_refresh_token) : null
  if (!refreshToken) return
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? '', client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '', refresh_token: refreshToken, grant_type: 'refresh_token' }) })
  const token = await tokenResponse.json()
  if (!tokenResponse.ok) throw Object.assign(new Error('Could not access the professor calendar to remove the old meeting.'), { status: 502 })
  const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID ?? 'primary')
  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(eventId)}?sendUpdates=all`, { method: 'DELETE', headers: { Authorization: `Bearer ${token.access_token}` } })
  if (!response.ok && response.status !== 404) throw Object.assign(new Error('Could not remove the old Google Calendar event.'), { status: 502 })
}

export async function shortenCalendarEvent({ facultyId, eventId, endsAt }) {
  if (!eventId) return
  const account = await pool.query("SELECT google_refresh_token FROM users WHERE id=$1 AND role IN ('faculty','superadmin')", [facultyId])
  const refreshToken = account.rows[0]?.google_refresh_token ? decryptToken(account.rows[0].google_refresh_token) : null
  if (!refreshToken) throw Object.assign(new Error('Professor Calendar is not connected.'), { status: 409 })
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? '', client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '', refresh_token: refreshToken, grant_type: 'refresh_token' }) })
  const token = await tokenResponse.json()
  if (!tokenResponse.ok) throw Object.assign(new Error('Could not access the professor calendar to end the event early.'), { status: 502 })
  const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID ?? 'primary')
  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(eventId)}?sendUpdates=all`, { method: 'PATCH', headers: { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ end: { dateTime: new Date(endsAt).toISOString() } }) })
  if (!response.ok) throw Object.assign(new Error('Could not shorten the Calendar event.'), { status: 502 })
}
