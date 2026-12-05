import { pool } from '../config/database.js'
import { sendAppointmentUpdate } from './emailService.js'
import { createMeetEvent, deleteCalendarEvent, shortenCalendarEvent } from './googleCalendarService.js'

const categories = ['Consultation', 'Document submission', 'Grade inquiry', 'Academic Advising', 'Enrollment Assistance', 'Request for documents', 'Clearance processing', 'Thesis / Research Consultation', 'Others']
const fail = (status, message) => Object.assign(new Error(message), { status })
const publicAppointment = (row) => ({ id: String(row.id), studentId: String(row.student_id), facultyId: String(row.faculty_id), student: { id: String(row.student_id), name: row.student_name, email: row.student_email, studentId: row.student_number, yearLevel: row.year_level, section: row.section }, faculty: { id: String(row.faculty_id), name: row.faculty_name, email: row.faculty_email }, category: row.category, otherCategory: row.other_category, startsAt: row.starts_at, durationMinutes: row.duration_minutes, mode: row.mode, studentNote: row.student_note, status: row.status, facultyNote: row.faculty_note, location: row.location, meetingUrl: row.meeting_url, returnAt: row.return_at })
const selection = `SELECT a.*, s.name student_name, s.email student_email, s.student_id student_number, s.year_level, s.section, f.name faculty_name, f.email faculty_email FROM appointments a JOIN users s ON s.id=a.student_id JOIN users f ON f.id=a.faculty_id`

export async function listAppointments(user) {
  const where = user.role === 'student' ? 'a.student_id=$1' : 'a.faculty_id=$1'
  const result = await pool.query(`${selection} WHERE ${where} ORDER BY a.starts_at`, [user.id])
  return result.rows.map(publicAppointment)
}

export async function createAppointment(user, data) {
  if (user.role !== 'student') throw fail(403, 'Only students can request appointments.')
  const { facultyId, category, otherCategory, startsAt, mode, studentNote } = data
  if (!facultyId || !categories.includes(category) || !['face_to_face', 'video_call'].includes(mode) || !startsAt) throw fail(400, 'Complete the appointment details.')
  if (category === 'Others' && !String(otherCategory ?? '').trim()) throw fail(400, 'Describe the appointment category.')
  const date = new Date(startsAt)
  if (!Number.isFinite(date.getTime()) || date.getTime() < Date.now()) throw fail(400, 'Choose a future date and time.')
  const faculty = await pool.query("SELECT id,name,email FROM users WHERE id=$1 AND role IN ('faculty','superadmin')", [facultyId])
  if (!faculty.rowCount) throw fail(404, 'Faculty account was not found.')
  const created = await pool.query(`INSERT INTO appointments (student_id,faculty_id,category,other_category,starts_at,mode,student_note) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [user.id, facultyId, category, category === 'Others' ? String(otherCategory).trim() : null, date.toISOString(), mode, String(studentNote ?? '').trim() || null])
  await sendAppointmentUpdate(faculty.rows[0].email, faculty.rows[0].name, 'New appointment request · CPSPA Connect', `${user.name} requested ${category === 'Others' ? otherCategory : category} for ${date.toLocaleString()} (${mode.replace('_', ' ')}). Please review the request in CPSPA Connect.`).catch((error) => console.error('Appointment notification could not be sent:', error.message))
  return (await getAppointment(created.rows[0].id)).appointment
}

export async function getAppointment(id) {
  const result = await pool.query(`${selection} WHERE a.id=$1`, [id])
  if (!result.rowCount) throw fail(404, 'Appointment was not found.')
  return { row: result.rows[0], appointment: publicAppointment(result.rows[0]) }
}

export async function updateAppointment(user, id, data) {
  const { row } = await getAppointment(id)
  if (!['faculty', 'superadmin'].includes(user.role) || Number(row.faculty_id) !== Number(user.id)) throw fail(403, 'Only the assigned professor can update this appointment.')
  const { action, startsAt, location, facultyNote, returnAt } = data
  const allowed = ['confirm', 'reject', 'reschedule', 'arrived', 'start', 'documents_pending', 'ready_for_pickup', 'complete']
  if (!allowed.includes(action)) throw fail(400, 'Choose a valid appointment action.')
  let status; let nextTime = row.starts_at; let meetingUrl = row.meeting_url; let meetingEventId = row.meeting_event_id
  if (action === 'confirm') {
    if (!['requested', 'reschedule_proposed'].includes(row.status)) throw fail(409, 'This request is no longer awaiting a decision.')
    status = 'awaiting_arrival'
    if (row.mode === 'video_call') { const meeting = await createMeetEvent({ title: `${row.category} · ${row.student_name}`, description: facultyNote ?? '', startsAt: row.starts_at, attendee: row.student_email, facultyId: row.faculty_id }); meetingUrl = meeting.url; meetingEventId = meeting.eventId }
  }
  if (action === 'reject') { if (!['requested', 'reschedule_proposed'].includes(row.status)) throw fail(409, 'Only a pending request can be declined.'); status = 'rejected' }
  if (action === 'reschedule') { if (!['requested', 'awaiting_arrival'].includes(row.status)) throw fail(409, 'Only an upcoming appointment can be rescheduled.'); nextTime = new Date(startsAt); if (!Number.isFinite(nextTime.getTime()) || nextTime <= new Date()) throw fail(400, 'Choose a future time.'); status = 'awaiting_arrival'; if (row.mode === 'video_call') { const meeting = await createMeetEvent({ title: `${row.category} · ${row.student_name}`, description: facultyNote ?? '', startsAt: nextTime, attendee: row.student_email, facultyId: row.faculty_id }); meetingUrl = meeting.url; meetingEventId = meeting.eventId } }
  if (action === 'arrived' || action === 'start') { if (!['awaiting_arrival', 'confirmed'].includes(row.status)) throw fail(409, 'The student can only arrive for a confirmed appointment.'); if (new Date(row.starts_at) > new Date()) throw fail(409, 'This appointment has not reached its scheduled start time yet.'); status = 'in_progress' }
  if (action === 'documents_pending') { if (row.category !== 'Document submission' || row.status !== 'in_progress') throw fail(409, 'Document handoff can only be updated during a document submission appointment.'); status = 'documents_pending' }
  if (action === 'ready_for_pickup') { if (row.category !== 'Document submission' || !['in_progress', 'documents_pending'].includes(row.status)) throw fail(409, 'Pickup can only be scheduled during a document submission appointment.'); status = 'ready_for_pickup'; if (!returnAt || !Number.isFinite(new Date(returnAt).getTime()) || new Date(returnAt) <= new Date()) throw fail(400, 'Set a future return time for the student.'); }
  if (action === 'complete') { if (!['in_progress', 'documents_pending', 'ready_for_pickup'].includes(row.status)) throw fail(409, 'This appointment cannot be completed yet.'); status = 'completed' }
  const nextLocation = action === 'confirm' && row.mode === 'face_to_face' ? String(location ?? '').trim() : row.location
  if (action === 'confirm' && row.mode === 'face_to_face' && !nextLocation) throw fail(400, 'Add a location so the student knows where to meet you.')
  if (['confirm', 'reschedule'].includes(action)) {
    const conflicts = await pool.query("SELECT 1 FROM appointments WHERE faculty_id=$1 AND id<>$2 AND status IN ('confirmed','awaiting_arrival','in_progress','documents_pending','ready_for_pickup') AND starts_at < $3::timestamptz + INTERVAL '1 hour' AND starts_at + INTERVAL '1 hour' > $3::timestamptz LIMIT 1", [user.id, id, nextTime.toISOString()])
    if (conflicts.rowCount) throw fail(409, 'This time overlaps another appointment on your calendar. Choose a different time.')
  }
  const result = await pool.query(`UPDATE appointments SET starts_at=$2,status=$3,faculty_note=$4,location=$5,meeting_url=$6,meeting_event_id=$7,return_at=$8,updated_at=NOW() WHERE id=$1 RETURNING id`, [id, nextTime.toISOString(), status, String(facultyNote ?? '').trim() || null, nextLocation, meetingUrl, meetingEventId, action === 'ready_for_pickup' ? new Date(returnAt).toISOString() : row.return_at])
  if (action === 'reschedule' && row.meeting_event_id && row.meeting_event_id !== meetingEventId) await deleteCalendarEvent({ facultyId: row.faculty_id, eventId: row.meeting_event_id }).catch((error) => console.error('Old Meet event could not be removed:', error.message))
  if (['complete', 'documents_pending', 'ready_for_pickup'].includes(action) && row.mode === 'video_call' && row.meeting_event_id && Date.now() >= new Date(row.starts_at).getTime() && Date.now() < new Date(row.starts_at).getTime() + 60 * 60 * 1000) await shortenCalendarEvent({ facultyId: row.faculty_id, eventId: row.meeting_event_id, endsAt: new Date() }).catch((error) => console.error('Calendar event could not be shortened after the appointment ended:', error.message))
  const updated = await getAppointment(result.rows[0].id)
  const message = status === 'awaiting_arrival' ? `Your ${row.category} appointment is confirmed for ${new Date(nextTime).toLocaleString()}.${meetingUrl ? ` Google Meet: ${meetingUrl}` : ` Location: ${nextLocation}`}` : status === 'rejected' ? 'Your appointment request was declined.' : status === 'reschedule_proposed' ? `A new time was proposed: ${new Date(nextTime).toLocaleString()}.` : status === 'ready_for_pickup' ? `Your document is ready. Please return at ${new Date(returnAt).toLocaleString()}.` : `Your appointment status is now ${status.replaceAll('_', ' ')}.`
  await sendAppointmentUpdate(row.student_email, row.student_name, `Appointment update · CPSPA Connect`, message).catch((error) => console.error('Appointment email could not be sent:', error.message))
  return updated.appointment
}
