import pg from 'pg'

const { Pool } = pg
const databaseUrl = process.env.DATABASE_URL
const execute = process.argv.includes('--execute')
const expectHostArg = process.argv.find((arg) => arg.startsWith('--expect-host='))
const expectedHost = expectHostArg?.slice('--expect-host='.length)

if (!databaseUrl) {
  console.error('Set DATABASE_URL to the live Neon connection string for this command. The script does not load .env.')
  process.exit(1)
}

let target
try {
  target = new URL(databaseUrl)
} catch {
  console.error('DATABASE_URL is not a valid database URL.')
  process.exit(1)
}

if (!target.hostname || ['localhost', '127.0.0.1', '::1'].includes(target.hostname)) {
  console.error('Refusing to run against a local database. Use the intended live database connection.')
  process.exit(1)
}

if (execute && process.env.PURGE_LIVE_ACCOUNTS !== 'YES') {
  console.error('Execution requires PURGE_LIVE_ACCOUNTS=YES in addition to --execute.')
  process.exit(1)
}

if (execute && (!expectedHost || expectedHost !== target.hostname)) {
  console.error('Execution requires --expect-host=<exact-hostname> matching DATABASE_URL.')
  process.exit(1)
}

const pool = new Pool({ connectionString: databaseUrl })
try {
  const counts = await pool.query(`
    SELECT role, COUNT(*)::int AS count
    FROM users
    GROUP BY role
    ORDER BY role
  `)
  const byRole = Object.fromEntries(counts.rows.map(({ role, count }) => [role, count]))
  const preserveCount = byRole.superadmin ?? 0
  const purgeCount = counts.rows.reduce((sum, row) => row.role === 'superadmin' ? sum : sum + row.count, 0)

  console.log(`Database host: ${target.hostname}`)
  console.log(`Database name: ${decodeURIComponent(target.pathname.slice(1))}`)
  console.log(`Accounts to delete (student and faculty): ${purgeCount}`)
  console.log(`Superadmin accounts to preserve: ${preserveCount}`)

  if (!execute) {
    console.log('Dry run only. No data was changed. Review the target, then follow PURGE_LIVE_ACCOUNTS.md to execute.')
    process.exitCode = 0
  } else {
    await pool.query('BEGIN')
    try {
      await pool.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE')
      const result = await pool.query("DELETE FROM users WHERE role <> 'superadmin'")
      await pool.query('COMMIT')
      console.log(`Deleted ${result.rowCount} student/faculty accounts. Superadmin accounts were preserved.`)
    } catch (error) {
      await pool.query('ROLLBACK')
      throw error
    }
  }
} catch (error) {
  console.error(`Account purge ${execute ? 'failed' : 'dry run failed'}: ${error.message}`)
  process.exitCode = 1
} finally {
  await pool.end()
}
