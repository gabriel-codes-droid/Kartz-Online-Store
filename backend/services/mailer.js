// services/mailer.js
// Dev: ethereal.email auto-creates a fake SMTP server, captures every "sent"
// email and gives us a preview URL we log to the console. Production: swap
// the SMTP_HOST/PORT/USER/PASS env vars for a real provider (Mailgun,
// SendGrid, Resend, AWS SES, etc.) — no code changes needed.

const nodemailer = require('nodemailer');

let cachedTransport = null;

async function getTransport() {
  if (cachedTransport) return cachedTransport;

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
  // Surface creds so devs can poke the inbox directly
  console.log('[mailer] using ethereal.email dev SMTP:', {
    user: account.user,
    pass: account.pass,
    web: 'https://ethereal.email/login',
  });
  return cachedTransport;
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
  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) console.log('[mailer] preview URL:', previewUrl);
  return { messageId: info.messageId, previewUrl };
}

module.exports = { sendMail };
