import express from 'express'
import authRoutes from './routes/authRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import { pool } from './config/database.js'
import { requireAuth } from './middleware/authMiddleware.js'
import appointmentRoutes from './routes/appointmentRoutes.js'
import messageRoutes from './routes/messageRoutes.js'
import googleRoutes from './routes/googleRoutes.js'
const app = express()
const allowedOrigins = (process.env.CORS_ORIGINS ?? process.env.APP_URL ?? 'http://localhost:5173').split(',').map((origin) => origin.trim()).filter(Boolean)
app.use((req, res, next) => {
  const origin = req.headers.origin
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  }
  if (req.method === 'OPTIONS') return res.sendStatus(origin && !allowedOrigins.includes(origin) ? 403 : 204)
  next()
})
app.use(express.json({ limit: '20kb' }))
app.get('/api/health', async (_req, res, next) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }) } catch (error) { next(error) }
})
app.use('/api/auth', authRoutes)
app.use('/api/admin', requireAuth)
app.use('/api/appointments', requireAuth)
app.use('/api/availability', requireAuth)
app.use('/api/conversations', requireAuth)
app.use('/api/faculty', requireAuth)
app.use('/api/google/authorize', requireAuth)
app.use('/api/admin', adminRoutes)
app.use('/api', appointmentRoutes)
app.use('/api', messageRoutes)
app.use('/api', googleRoutes)
app.use((error, _req, res, _next) => { console.error(error); res.status(error.status ?? 500).json({ error: error.message ?? 'Unexpected server error.' }) })
export default app
