# Purge live student and faculty accounts

The purge command deletes every `student` and `faculty` row from `users`. PostgreSQL cascades this deletion to appointments, conversations, messages, and faculty availability linked to those accounts. All `superadmin` accounts and their own availability are preserved.

The command defaults to a dry run. It does not load `.env`, and it refuses local database URLs. Use the Neon pooled connection string only in a local PowerShell session; never commit it or paste it into chat.

## Review the target and counts

```powershell
$env:DATABASE_URL = 'paste-the-live-Neon-pooled-connection-string-here'
npm run db:purge:accounts
```

Check the printed database host, database name, student/faculty count, and superadmin count. The dry run changes no data.

## Execute the purge

Only after reviewing the dry-run output, replace `your-live-hostname` below with the exact printed hostname (without angle brackets) and run:

```powershell
$env:PURGE_LIVE_ACCOUNTS = 'YES'
npm run db:purge:accounts -- --execute --expect-host=your-live-hostname
```

The command again prints the database and account counts, then deletes student and faculty accounts in one transaction. If an error occurs, it rolls back. The superadmin rows are excluded from the delete query.

Clear the connection string and confirmation from the current PowerShell session afterward:

```powershell
$env:DATABASE_URL = $null
$env:PURGE_LIVE_ACCOUNTS = $null
```
