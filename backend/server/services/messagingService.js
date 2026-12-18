import { pool } from '../config/database.js'
const fail = (status, message) => Object.assign(new Error(message), { status })

export async function listConversations(user) {
  const col = user.role === 'student' ? 'faculty_id' : user.role === 'superadmin' ? 'faculty_id' : 'student_id'
  const result = await pool.query(`SELECT c.id, c.student_id, c.faculty_id, p.id participant_id, p.name participant_name, p.email participant_email, p.role participant_role, m.body last_message, m.created_at last_message_at, (SELECT COUNT(*) FROM messages unread WHERE unread.conversation_id=c.id AND unread.sender_id<>$1 AND unread.read_at IS NULL) unread_count FROM conversations c JOIN users p ON p.id=c.${col} LEFT JOIN LATERAL (SELECT body,created_at FROM messages WHERE conversation_id=c.id ORDER BY id DESC LIMIT 1) m ON TRUE WHERE c.student_id=$1 OR c.faculty_id=$1 ORDER BY COALESCE(m.created_at,c.created_at) DESC`, [user.id])
  return result.rows
}

export async function startConversation(user, facultyId) {
  if (!['student', 'superadmin'].includes(user.role)) throw fail(403, 'Only students and superadmins can start faculty conversations.')
  const faculty = await pool.query("SELECT id FROM users WHERE id=$1 AND role='faculty' AND suspended_at IS NULL", [facultyId])
  if (!faculty.rowCount) throw fail(404, 'Faculty account was not found.')
  const result = await pool.query('INSERT INTO conversations (student_id,faculty_id) VALUES ($1,$2) ON CONFLICT (student_id,faculty_id) DO UPDATE SET student_id=EXCLUDED.student_id RETURNING id', [user.id, facultyId])
  return { id: String(result.rows[0].id) }
}

async function authorizedConversation(user, id) {
  const result = await pool.query('SELECT * FROM conversations WHERE id=$1 AND (student_id=$2 OR faculty_id=$2)', [id, user.id])
  if (!result.rowCount) throw fail(404, 'Conversation was not found.')
  return result.rows[0]
}

export async function listMessages(user, id) {
  await authorizedConversation(user, id)
  const result = await pool.query('UPDATE messages SET read_at=NOW() WHERE conversation_id=$1 AND sender_id<>$2 AND read_at IS NULL', [id, user.id])
  const messages = await pool.query('SELECT m.id,m.sender_id,m.body,m.created_at,m.read_at,u.name sender_name FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.conversation_id=$1 ORDER BY m.id', [id])
  return messages.rows.map((message) => ({ ...message, id: String(message.id), senderId: String(message.sender_id), sentAt: message.created_at, readAt: message.read_at, mine: Number(message.sender_id) === Number(user.id) }))
}

export async function sendMessage(user, id, body) {
  await authorizedConversation(user, id)
  if (typeof body !== 'string' || !body.trim() || body.trim().length > 4000) throw fail(400, 'Write a message of 1 to 4,000 characters.')
  const result = await pool.query('INSERT INTO messages (conversation_id,sender_id,body) VALUES ($1,$2,$3) RETURNING id,sender_id,body,created_at', [id, user.id, body.trim()])
  const message = result.rows[0]
  return { ...message, id: String(message.id), senderId: String(message.sender_id), sentAt: message.created_at, mine: true }
}

export async function listFacultyDirectory() {
  const result = await pool.query("SELECT id,name,email FROM users WHERE role='faculty' AND suspended_at IS NULL ORDER BY name")
  return result.rows.map((row) => ({ id: String(row.id), name: row.name, email: row.email }))
}
