import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { pool } from '../config/database.js'

const accounts = [
  { name: 'Alicia Santos', email: 'alicia.santos@cpspa.local', password: 'Faculty!2026A' },
  { name: 'Benjamin Reyes', email: 'benjamin.reyes@cpspa.local', password: 'Faculty!2026B' },
  { name: 'Camille Mendoza', email: 'camille.mendoza@cpspa.local', password: 'Faculty!2026C' },
]

try {
  for (const account of accounts) {
    const passwordHash = await bcrypt.hash(account.password, 12)
    const result = await pool.query(`INSERT INTO users (name,email,password_hash,role,email_verified,must_change_password)
      VALUES ($1,$2,$3,'faculty',TRUE,FALSE)
      ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name,password_hash=EXCLUDED.password_hash,role='faculty',email_verified=TRUE,must_change_password=FALSE,suspended_at=NULL
      RETURNING id`, [account.name, account.email, passwordHash])
    await pool.query("INSERT INTO faculty_availability(faculty_id,weekday,starts_at,ends_at,enabled) SELECT $1,weekdays.weekday,'07:00','17:00',TRUE FROM generate_series(1,6) AS weekdays(weekday) ON CONFLICT(faculty_id,weekday) DO NOTHING", [result.rows[0].id])
  }
  console.log('Seeded faculty accounts:')
  for (const { name, email, password } of accounts) console.log(`${name}: ${email} / ${password}`)
} finally { await pool.end() }
