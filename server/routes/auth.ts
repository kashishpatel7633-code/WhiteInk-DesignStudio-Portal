import { Router, Response } from 'express';
import crypto from 'crypto';
import { db, Role } from '../db.ts';
import { hashPassword, comparePassword, generateToken, sanitizeUser, requireAuth, AuthenticatedRequest } from '../auth.ts';
import { sendPasswordResetOtpEmail } from '../email.ts';

export const authRouter = Router();

interface PasswordResetRecord {
  userId: string;
  email: string;
  otpHash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

const RESET_OTP_TTL_MS = 15 * 60 * 1000;
const RESET_OTP_COOLDOWN_MS = 60 * 1000;
const RESET_OTP_MAX_ATTEMPTS = 5;
const passwordResetStore = new Map<string, PasswordResetRecord>();

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

function verifyOtpHash(otp: string, expectedHash: string): boolean {
  const actualBuf = Buffer.from(hashOtp(otp), 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

// POST /api/auth/register - Public registration is disabled
authRouter.post('/register', (_req, res) => {
  return res.status(403).json({
    message: 'Public registration is disabled. Please contact an administrator.',
  });
});

// POST /api/auth/login
authRouter.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    let user = db.getUserByEmail(cleanEmail);
    if (!user) {
      // Check if user was issued credentials under this email
      const cred = db.getIssuedCredentials().find(
        (c) => c.email.trim().toLowerCase() === cleanEmail
      );
      if (cred) {
        user = db.getUserById(cred.userId);
      }
    }

    if (!user) {
      // Sync fresh data from PostgreSQL in case user was added by another process/portal
      await db.refreshFromPrisma().catch(() => {});
      user = (await db.getUserByEmailAsync(cleanEmail)) || db.getUserByEmail(cleanEmail);
      if (!user) {
        const cred = db.getIssuedCredentials().find(
          (c) => c.email.trim().toLowerCase() === cleanEmail
        );
        if (cred) {
          user = db.getUserById(cred.userId);
        }
      }
    }

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    let isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
      // Re-check PostgreSQL directly in case password was updated in DB
      const freshUser = await db.getUserByEmailAsync(user.email);
      if (freshUser) {
        user = freshUser;
        isMatch = await comparePassword(password, user.passwordHash);
      }
    }

    // Vault fallback & self-healing: if password matches vault plaintext, accept and heal passwordHash
    if (!isMatch) {
      const cred = db.getIssuedCredentialByUserId(user.id);
      if (cred && cred.plaintextPassword === password) {
        isMatch = true;
        const newHash = await hashPassword(password);
        db.updateUser(user.id, { passwordHash: newHash });
      }
    }

    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = generateToken(user);
    const safeUser = sanitizeUser(user);
    const mustChangePassword = user.mustChangePassword ?? false;

    return res.json({
      token,
      user: {
        ...safeUser,
        mustChangePassword,
      },
      mustChangePassword,
      message: 'Login successful.',
    });
  } catch (error: any) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Internal server error during login.' });
  }
});

// GET /api/auth/me
authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  const safeUser = sanitizeUser(req.user);
  return res.json({
    user: {
      ...safeUser,
      mustChangePassword: req.user.mustChangePassword ?? false,
    },
  });
});

// POST /api/auth/change-password
authRouter.post('/change-password', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const currentUser = req.user!;

    if (currentUser.role === 'CLIENT' || currentUser.role === 'CLIENT_ADMIN') {
      return res.status(403).json({
        message: 'Clients cannot change their own password. Please contact your account administrator.',
      });
    }

    const { currentPassword, newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json({ message: 'New password is required.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long.' });
    }

    // If forced first login, skip current password check (or verify if supplied)
    if (!currentUser.mustChangePassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required.' });
      }
      const isMatch = await comparePassword(currentPassword, currentUser.passwordHash);
      if (!isMatch) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }
    } else if (currentPassword) {
      const isMatch = await comparePassword(currentPassword, currentUser.passwordHash);
      if (!isMatch) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }
    }

    const newPasswordHash = await hashPassword(newPassword);
    const updated = db.updateUser(currentUser.id, {
      passwordHash: newPasswordHash,
      mustChangePassword: false,
    });
    if (!updated) {
      return res.status(500).json({ message: 'Failed to update password.' });
    }

    db.upsertIssuedCredential({
      userId: currentUser.id,
      email: currentUser.email,
      plaintextPassword: newPassword,
      createdById: currentUser.id,
    });

    return res.json({
      message: 'Password updated successfully.',
      user: sanitizeUser(updated),
    });
  } catch (error: any) {
    console.error('Change password error:', error);
    return res.status(500).json({ message: 'Internal server error during password change.' });
  }
});

// POST /api/auth/forgot-password
authRouter.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ message: 'Email address is required.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    let user = db.getUserByEmail(cleanEmail);
    if (!user) {
      user = (await db.getUserByEmailAsync(cleanEmail)) || undefined;
    }

    if (!user) {
      return res.status(404).json({
        message: 'This email is not registered. Please enter a valid account email.',
      });
    }

    if (user.role === 'CLIENT' || user.role === 'CLIENT_ADMIN') {
      return res.status(403).json({
        message: 'Clients cannot reset their own password. Please contact your account administrator.',
      });
    }

    const now = Date.now();
    const existing = passwordResetStore.get(cleanEmail);
    if (existing && now - existing.lastSentAt < RESET_OTP_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((RESET_OTP_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      return res.status(429).json({
        message: `Please wait ${waitSeconds}s before requesting another reset code.`,
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    passwordResetStore.set(cleanEmail, {
      userId: user.id,
      email: cleanEmail,
      otpHash: hashOtp(otp),
      expiresAt: now + RESET_OTP_TTL_MS,
      lastSentAt: now,
      attempts: 0,
    });

    await sendPasswordResetOtpEmail({
      toEmail: user.email,
      userName: user.name,
      otp,
      expiresInMinutes: 15,
    });

    return res.json({
      email: cleanEmail,
      message: `A 6-digit PIN code has been sent to ${cleanEmail}. Enter that PIN below to reset your password.`,
    });
  } catch (error: any) {
    console.error('Forgot password error:', error);
    return res.status(500).json({ message: 'Internal server error while processing reset request.' });
  }
});

// POST /api/auth/reset-password
authRouter.post('/reset-password', async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ message: 'Email, reset code, and new password are required.' });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanOtp = String(otp).trim();
    const record = passwordResetStore.get(cleanEmail);

    if (!record) {
      return res.status(400).json({ message: 'Invalid or expired reset code.' });
    }

    if (Date.now() > record.expiresAt) {
      passwordResetStore.delete(cleanEmail);
      return res.status(400).json({ message: 'Reset code has expired. Please request a new one.' });
    }

    if (record.attempts >= RESET_OTP_MAX_ATTEMPTS) {
      passwordResetStore.delete(cleanEmail);
      return res.status(400).json({ message: 'Too many invalid attempts. Please request a new reset code.' });
    }

    if (!verifyOtpHash(cleanOtp, record.otpHash)) {
      record.attempts += 1;
      return res.status(400).json({ message: 'Invalid reset code. Please check and try again.' });
    }

    const newPasswordHash = await hashPassword(newPassword);
    const updated = db.updateUser(record.userId, {
      passwordHash: newPasswordHash,
      mustChangePassword: false,
    });

    if (!updated) {
      return res.status(500).json({ message: 'Failed to update password.' });
    }

    db.upsertIssuedCredential({
      userId: updated.id,
      email: updated.email,
      plaintextPassword: newPassword,
      createdById: updated.id,
    });

    passwordResetStore.delete(cleanEmail);

    return res.json({
      message: 'Password reset successful. You can now sign in with your new password.',
    });
  } catch (error: any) {
    console.error('Reset password error:', error);
    return res.status(500).json({ message: 'Internal server error during password reset.' });
  }
});
