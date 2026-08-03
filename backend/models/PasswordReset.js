// models/PasswordReset.js
// One-time token used to reset a user's password. Tokens expire after 1 hour
// and are marked `used` once consumed (so they can't be replayed).
const mongoose = require('mongoose');

const passwordResetSchema = new mongoose.Schema(
  {
    // Crypto-random opaque token. We store the SHA-256 hash of the token
    // in the DB so a leaked DB doesn't hand out working reset links.
    tokenHash: { type: String, required: true, unique: true, index: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    expiresAt: { type: Date, required: true },
    used: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Auto-delete expired docs (Mongo TTL — runs every 60s)
passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('PasswordReset', passwordResetSchema);
