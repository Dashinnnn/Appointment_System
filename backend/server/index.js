import 'dotenv/config'
import app from './app.js'
import { expireAppointments } from './services/appointmentService.js'
const port = Number(process.env.API_PORT ?? 4000)
app.listen(port, '0.0.0.0', () => console.log(`CPSPA API listening on port ${port}`))
setInterval(() => expireAppointments().catch((error) => console.error('Appointment expiry check failed:', error.message)), 30_000).unref()
