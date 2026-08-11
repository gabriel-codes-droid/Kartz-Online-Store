// services/mailer.js
// Dev: ethereal.email auto-creates a fake SMTP server, captures every "sent"
// email and gives us a preview URL we log to the console. Production: swap
// the SMTP_HOST/PORT/USER/PASS env vars for a real provider (Mailgun,
// SendGrid, Resend, AWS SES, etc.) — no code changes needed.

const nodemailer = require('nodemailer');

let cachedTransport = null;

async function getTransport() {
  if (cachedTransport) return cachedTransport;

  // Resend path: API key present → use Resend REST API
  if (process.env.RESEND_API_KEY) {
    return { sendMail: sendViaResend };
  }

  // Production path: real SMTP creds in env
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    cachedTransport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    return cachedTransport;
  }

  // Dev path: ethereal.email (no signup, ephemeral inbox)
  const account = await nodemailer.createTestAccount();
  cachedTransport = nodemailer.createTransport({
    host: account.smtp.host,
    port: account.smtp.port,
    secure: account.smtp.secure,
    auth: { user: account.user, pass: account.pass },
  });
  console.log('[mailer] using ethereal.email dev SMTP:', {
    user: account.user,
    pass: account.pass,
    web: 'https://ethereal.email/login',
  });
  return cachedTransport;
}

async function sendViaResend({ to, subject, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || 'onboarding@resend.dev',
      to: [to],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Resend error ${res.status}`);
  }

  const data = await res.json();
  return { messageId: data.id, previewUrl: null };
}

async function sendMail({ to, subject, html }) {
  const transport = await getTransport();
  const info = await transport.sendMail({
    from: process.env.MAIL_FROM || '"kartz" <hello@kartz.local>',
    to,
    subject,
    html,
  });

  // For ethereal, log the preview URL so devs can click it
  if (typeof nodemailer.getTestMessageUrl === 'function') {
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) console.log('[mailer] preview URL:', previewUrl);
  }

  return { messageId: info.messageId, previewUrl: null };
}

module.exports = { sendMail };
