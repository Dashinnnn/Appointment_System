import nodemailer from 'nodemailer'

function transporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD } = process.env
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) {
    throw Object.assign(new Error('Email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASSWORD.'), { status: 503 })
  }
  return nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT ?? 587), secure: Number(SMTP_PORT ?? 587) === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD } })
}

export async function sendVerificationEmail(to, name, verificationUrl) {
  await transporter().sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'Verify your CPSPA Connect email',
    text: `Hello ${name},\n\nVerify your CPSPA Connect account using this link (valid for 24 hours):\n${verificationUrl}\n\nIf you did not create this account, ignore this email.`,
    html: `<p>Hello ${escapeHtml(name)},</p><p>Verify your CPSPA Connect account. This link expires in 24 hours.</p><p><a href="${verificationUrl}">Verify email address</a></p>`
  })
}

export async function sendPasswordResetEmail(to, name, resetUrl) {
  await transporter().sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'Reset your CPSPA Connect password',
    text: `Hello ${name},\n\nWe received a request to reset your CPSPA Connect password. Use this one-time link within 30 minutes:\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
    html: `<p>Hello ${escapeHtml(name)},</p><p>We received a request to reset your CPSPA Connect password. This one-time link expires in 30 minutes.</p><p><a href="${escapeHtml(resetUrl)}">Reset password</a></p><p>If you did not request this, ignore this email.</p>`
  })
}

export async function sendFacultyCredentials(to, name, password) {
  await transporter().sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'Your CPSPA Connect faculty account',
    text: `Hello ${name},\n\nYour faculty username is ${to}. Your temporary password is: ${password}\n\nSign in at ${process.env.APP_URL ?? 'http://localhost:5173'} and change this password immediately.`,
    html: `<p>Hello ${escapeHtml(name)},</p><p>Your faculty username is <strong>${escapeHtml(to)}</strong>.</p><p>Temporary password: <code>${escapeHtml(password)}</code></p><p>Sign in at <a href="${escapeHtml(process.env.APP_URL ?? 'http://localhost:5173')}">CPSPA Connect</a> and change this password immediately.</p>`
  })
}

export async function sendAppointmentUpdate(to, name, title, details) {
  await transporter().sendMail({ from: process.env.EMAIL_FROM || process.env.SMTP_USER, to, subject: title, text: `${name},\n\n${details}` })
}

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]) }
