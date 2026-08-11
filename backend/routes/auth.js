// routes/auth.js
// Endpoints:
//   POST /api/auth/signup              - create a regular user
//   POST /api/auth/login               - email/username + password
//   GET  /api/auth/me                  - current user (auth required)
//   POST /api/auth/upgrade-artist      - upgrade user to artist + create subaccount
//   GET  /api/auth/check-email         - live email availability
//   GET  /api/auth/check-username      - live username availability
//   POST /api/auth/forgot-password     - request a password-reset email
//   GET  /api/auth/reset-password/:t   - verify a reset token is still valid
//   POST /api/auth/reset-password      - consume token, set new password, return JWT

const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

const User = require('../models/User');
const PasswordReset = require('../models/PasswordReset');
const { sendMail } = require('../services/mailer');
const { authRequired } = require('../middleware/auth');

// Use mock payment service if FLW_SECRET_KEY is not configured
const useMockPayment = !process.env.FLW_SECRET_KEY || process.env.FLW_SECRET_KEY.includes('replace_me');
const flw = useMockPayment ? require('../services/mockPayment') : require('../services/flutterwave');

const router = express.Router();

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '30d' }
  );
}

function publicUser(user) {
  return user.toSafeJSON();
}

// --- signup ---
router.post('/signup', async (req, res, next) => {
  try {
    const { username, email, password } = req.body || {};
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'username, email and password are required' });
    }
    if (!USERNAME_RE.test(username)) {
      return res.status(400).json({ error: 'username must be 3-30 chars (letters, numbers, _ . -)' });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'email looks invalid' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'password must be at least 6 characters' });
    }

    const lowerEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({
      $or: [{ email: lowerEmail }, { username }],
    });
    if (existing) {
      const field = existing.email === lowerEmail ? 'email' : 'username';
      return res.status(409).json({ error: `an account with that ${field} already exists` });
    }

    const user = await User.create({
      username: String(username).trim(),
      email: lowerEmail,
      password: String(password),
      role: 'user',
    });

    const token = signToken(user);
    return res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ error: 'an account with that email or username already exists' });
    }
    return next(err);
  }
});

// --- login ---
router.post('/login', async (req, res, next) => {
  try {
    const { identifier, email, username, password } = req.body || {};
    const login = (identifier || email || username || '').toString().toLowerCase().trim();
    if (!login || !password) {
      return res.status(400).json({ error: 'email/username and password are required' });
    }
    const user = await User.findOne({
      $or: [{ email: login }, { username: login }],
    });
    if (!user) {
      return res.status(401).json({ error: 'invalid credentials' });
    }
    const ok = await user.comparePassword(password);
    if (!ok) {
      return res.status(401).json({ error: 'invalid credentials' });
    }
    const token = signToken(user);
    return res.json({ token, user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
});

// --- me ---
router.get('/me', authRequired, (req, res) => {
  return res.json({ user: publicUser(req.user) });
});

// --- check-email (live availability for the signup form) ---
router.get('/check-email', async (req, res, next) => {
  try {
    const email = String(req.query.email || '').toLowerCase().trim();
    if (!email) return res.status(400).json({ error: 'email is required' });
    if (!EMAIL_RE.test(email)) return res.json({ exists: false, valid: false });
    const found = await User.findOne({ email }).select('_id').lean();
    return res.json({ exists: !!found, valid: true });
  } catch (err) {
    return next(err);
  }
});

// --- check-username (live availability for the signup form) ---
router.get('/check-username', async (req, res, next) => {
  try {
    const username = String(req.query.username || '').trim();
    if (!username) return res.status(400).json({ error: 'username is required' });
    if (!USERNAME_RE.test(username)) return res.json({ exists: false, valid: false });
    const found = await User.findOne({ username }).select('_id').lean();
    return res.json({ exists: !!found, valid: true });
  } catch (err) {
    return next(err);
  }
});

// --- upgrade to artist ---
// Collects the mobile money details, calls Flutterwave to create a
// subaccount (with 5% split to the platform), and updates the user.
router.post('/upgrade-artist', authRequired, async (req, res, next) => {
  try {
    const { phone, mobileProvider, displayName, bio, avatar } = req.body || {};
    if (!phone || !mobileProvider || !displayName) {
      return res.status(400).json({
        error: 'phone, mobileProvider (MMT or AIR) and displayName are required',
      });
    }
    if (!['MMT', 'AIR'].includes(mobileProvider)) {
      return res.status(400).json({ error: 'mobileProvider must be MMT (MTN) or AIR (Airtel)' });
    }
    const phoneDigits = String(phone).replace(/[^0-9]/g, '');
    if (phoneDigits.length < 9) {
      return res.status(400).json({ error: 'phone number looks too short' });
    }

    const user = req.user;
    if (user.role === 'artist' && user.subaccountId) {
      return res.json({ user: publicUser(user), alreadyArtist: true });
    }

    if (!user.subaccountId) {
      const { subaccountId } = await flw.createSubaccount({
        displayName: String(displayName).trim(),
        email: user.email,
        phone: phoneDigits,
        provider: mobileProvider,
      });
      user.subaccountId = subaccountId;
    }

    user.role = 'artist';
    user.phone = phoneDigits;
    user.mobileProvider = mobileProvider;
    user.displayName = String(displayName).trim();
    if (typeof bio === 'string') user.bio = bio;
    if (typeof avatar === 'string') user.avatar = avatar;
    await user.save();

    // issue a fresh token reflecting the new role
    const token = signToken(user);
    return res.json({ user: publicUser(user), token });
  } catch (err) {
    return next(err);
  }
});

// --- password reset ---

// Public-facing URL the user lands on after clicking the email link.
// Dev default: vite serves the frontend on 5173. Prod: set APP_URL in
// the Render env to the deployed Vercel origin.
const APP_URL = process.env.APP_URL || 'http://localhost:5173';
const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function resetEmailHtml(link) {
  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1a1a1a">
      <h1 style="margin:0 0 12px;font-size:22px">Reset your kartz password</h1>
      <p style="margin:0 0 16px;line-height:1.5;color:#444">
        We received a request to reset the password for your kartz account.
        Click the button below to pick a new one.
      </p>
      <p style="margin:24px 0">
        <a href="${link}" style="display:inline-block;background:#f59e0b;color:#111;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">
          Reset my password
        </a>
      </p>
      <p style="margin:0 0 8px;line-height:1.5;color:#444">
        This link expires in <strong>1 hour</strong> and can only be used once.
      </p>
      <p style="margin:0 0 8px;line-height:1.5;color:#666;font-size:13px">
        If the button doesn't work, paste this URL into your browser:<br>
        <span style="word-break:break-all;color:#888">${link}</span>
      </p>
      <p style="margin:24px 0 0;line-height:1.5;color:#666;font-size:13px">
        Didn't request this? You can safely ignore this email — your password
        will stay the same.
      </p>
    </div>
  `;
}

// POST /api/auth/forgot-password
// Always 200s to avoid leaking which emails are on file. If the email
// matches a real user we mint a token, store its hash, and email the
// raw token in a link. Rate-limiters + bcrypt's constant-time compare
// mean enumeration is impractical.
router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    if (!email) {
      return res.status(400).json({ error: 'email is required' });
    }
    if (!EMAIL_RE.test(email)) {
      // don't reveal format problems either — same response as success
      return res.json({ ok: true });
    }

    const user = await User.findOne({ email });
    if (user) {
      // 32 bytes -> 64 hex chars, 256 bits of entropy
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + RESET_TTL_MS);

      // wipe any previous unused tokens for this user
      await PasswordReset.deleteMany({ userId: user._id, used: false });
      await PasswordReset.create({ tokenHash, userId: user._id, expiresAt });

      const link = `${APP_URL}/reset-password?token=${rawToken}`;
      try {
        const { previewUrl } = await sendMail({
          to: user.email,
          subject: 'Reset your kartz password',
          html: resetEmailHtml(link),
        });
        // dev convenience: log the link too so devs running with `npm start`
        // don't need to dig into the ethereal inbox to test
        if (process.env.NODE_ENV !== 'production') {
          console.log(`[reset] link for ${user.email}: ${link}`);
          if (previewUrl) console.log(`[reset] preview: ${previewUrl}`);
        }
      } catch (mailErr) {
        // don't 500 the user just because SMTP blipped — log + move on
        console.error('[reset] mail send failed:', mailErr.message);
        // In dev, surface the error so the user knows why email isn't sending
        if (process.env.NODE_ENV !== 'production') {
          console.error('[reset] mail error details:', mailErr);
        }
      }
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/reset-password/:token
// Used by the frontend on mount to decide whether to render the form
// or an "expired / used / invalid" branch.
router.get('/reset-password/:token', async (req, res, next) => {
  try {
    const raw = String(req.params.token || '');
    if (!raw) return res.json({ valid: false, reason: 'invalid' });
    const tokenHash = hashToken(raw);
    const record = await PasswordReset.findOne({ tokenHash });
    if (!record) return res.json({ valid: false, reason: 'invalid' });
    if (record.used) return res.json({ valid: false, reason: 'used' });
    if (record.expiresAt.getTime() < Date.now()) {
      return res.json({ valid: false, reason: 'expired' });
    }
    return res.json({ valid: true });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/reset-password
// Body: { token, password }. Consumes the token, updates the user's
// password, invalidates all other pending tokens for that user, and
// hands back a fresh JWT so the user is signed in immediately.
router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    if (!token || !password) {
      return res.status(400).json({ error: 'token and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'password must be at least 6 characters' });
    }

    const tokenHash = hashToken(String(token));
    const record = await PasswordReset.findOne({ tokenHash });
    if (!record) {
      return res.status(400).json({ error: 'invalid or expired reset link' });
    }
    if (record.used) {
      return res.status(400).json({ error: 'this reset link has already been used' });
    }
    if (record.expiresAt.getTime() < Date.now()) {
      return res.status(400).json({ error: 'this reset link has expired' });
    }

    const user = await User.findById(record.userId);
    if (!user) {
      return res.status(400).json({ error: 'invalid or expired reset link' });
    }

    user.password = String(password); // pre-save hook re-hashes
    await user.save();

    // mark this token consumed + wipe any siblings so old links die
    record.used = true;
    await record.save();
    await PasswordReset.deleteMany({
      userId: user._id,
      used: false,
      _id: { $ne: record._id },
    });

    const jwtToken = signToken(user);
    return res.json({ ok: true, token: jwtToken, user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
