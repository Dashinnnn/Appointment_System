import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { pool } from '../config/database.js'
import { upsertSeedUser } from '../models/userModel.js'

const seededAccounts = [
  { name: 'CPSPA Superadmin', email: 'superadmin@cpspa.local', password: 'CPSPAAdmin!2026', role: 'superadmin' },
]
try {
  for (const account of seededAccounts) await upsertSeedUser({ ...account, passwordHash: await bcrypt.hash(account.password, 12) })
  console.log('Seeded local accounts:')
  for (const { role, email, password } of seededAccounts) console.log(`${role}: ${email} / ${password}`)
} finally { await pool.end() }
