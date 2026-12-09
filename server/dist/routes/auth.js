import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { JWT_SECRET, authenticate } from '../middleware/auth.js';
const router = Router();
const prisma = new PrismaClient();
export const CONFIGURED_ACCOUNTS = [
    {
        id: 'Hacker@#qwert77889',
        password: 'ASDFGBNM@%5566',
        name: 'Hacker@#qwert77889',
        bio: 'Official Auralis Account ✨ • Curating high energy, drill & romance soundtracks',
        avatarUrl: '/minecraft-avatar.jpg',
        favoriteMood: '🔥 High Energy & Romance',
    },
    {
        id: 'Keyur13',
        password: 'keyur@#2013',
        name: 'Keyur13',
        bio: 'Keyur\'s Soundscapes & Devotional Vibes 🎧',
        avatarUrl: '/minecraft-avatar.jpg',
        favoriteMood: '🌙 Chill & Devotional',
    },
    {
        id: 'Aarav@123',
        password: 'Aarav@#bca',
        name: 'Aarav@123',
        bio: 'Aarav\'s Personal Music Space & Curated Vibes 🎧',
        avatarUrl: '/minecraft-avatar.jpg',
        favoriteMood: '⚡ Fresh & Curated',
    },
];
export const MASTER_ID = CONFIGURED_ACCOUNTS[0].id;
export const MASTER_PASSWORD = CONFIGURED_ACCOUNTS[0].password;
// Constant-time string comparison to prevent timing attacks
function secureCompare(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string')
        return false;
    const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
    const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
    return crypto.timingSafeEqual(hashA, hashB);
}
const loginAttempts = new Map();
const MAX_FAILURES = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes lockout
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes window
function getClientKey(req, id) {
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
        req.socket.remoteAddress ||
        'unknown-ip';
    return `${ip}::${id.toLowerCase().trim()}`;
}
function checkRateLimit(key) {
    const now = Date.now();
    const record = loginAttempts.get(key);
    if (!record)
        return { isLocked: false };
    // If locked, check if lockout has expired
    if (record.lockedUntil) {
        if (now < record.lockedUntil) {
            const remainingMinutes = Math.ceil((record.lockedUntil - now) / 60000);
            return { isLocked: true, remainingMinutes };
        }
        // Lockout expired, reset
        loginAttempts.delete(key);
        return { isLocked: false };
    }
    // If window expired, reset failures
    if (now - record.firstAttemptAt > ATTEMPT_WINDOW_MS) {
        loginAttempts.delete(key);
        return { isLocked: false };
    }
    return { isLocked: false };
}
function recordFailedAttempt(key) {
    const now = Date.now();
    const record = loginAttempts.get(key) || { failures: 0, firstAttemptAt: now };
    if (now - record.firstAttemptAt > ATTEMPT_WINDOW_MS) {
        record.failures = 1;
        record.firstAttemptAt = now;
        delete record.lockedUntil;
    }
    else {
        record.failures += 1;
    }
    if (record.failures >= MAX_FAILURES) {
        record.lockedUntil = now + LOCKOUT_DURATION_MS;
        loginAttempts.set(key, record);
        return {
            locked: true,
            remainingAttempts: 0,
            remainingMinutes: Math.ceil(LOCKOUT_DURATION_MS / 60000),
        };
    }
    loginAttempts.set(key, record);
    return {
        locked: false,
        remainingAttempts: Math.max(0, MAX_FAILURES - record.failures),
    };
}
function recordSuccess(key) {
    loginAttempts.delete(key);
}
// Cleanup stale login attempt records periodically (every 10 minutes)
setInterval(() => {
    const now = Date.now();
    for (const [key, record] of loginAttempts.entries()) {
        if (record.lockedUntil && now > record.lockedUntil) {
            loginAttempts.delete(key);
        }
        else if (!record.lockedUntil && now - record.firstAttemptAt > ATTEMPT_WINDOW_MS) {
            loginAttempts.delete(key);
        }
    }
}, 10 * 60 * 1000).unref();
// POST /api/auth/register (Permanently disabled for single-user system)
router.post('/register', async (_req, res) => {
    return res.status(403).json({
        message: 'Registration is permanently disabled. Private single-operator system.',
    });
});
// POST /api/auth/login - Strictly validates against single master ID and Password
router.post('/login', async (req, res) => {
    try {
        const rawId = req.body.id || req.body.email || '';
        const rawPassword = req.body.password || '';
        // Input bounds validation
        if (typeof rawId !== 'string' || typeof rawPassword !== 'string') {
            return res.status(400).json({ message: 'Invalid request payload format' });
        }
        const id = rawId.trim();
        const password = rawPassword;
        if (!id || !password) {
            return res.status(400).json({ message: 'Both ID and password are required' });
        }
        if (id.length > 100 || password.length > 128) {
            return res.status(400).json({ message: 'Input exceeds maximum allowed length' });
        }
        // Rate Limiting & Brute-Force Check
        const rateLimitKey = getClientKey(req, id);
        const rateCheck = checkRateLimit(rateLimitKey);
        if (rateCheck.isLocked) {
            return res.status(429).json({
                message: `Security lockout: Too many failed login attempts. Please wait ${rateCheck.remainingMinutes} minute(s) before trying again.`,
            });
        }
        // Check against configured accounts (constant-time verification)
        const matchingConfig = CONFIGURED_ACCOUNTS.find((acc) => acc.id.toLowerCase() === id.toLowerCase() &&
            secureCompare(password, acc.password));
        let user = null;
        if (matchingConfig) {
            // Find or sync the user in database
            user = await prisma.user.findFirst({
                where: {
                    OR: [
                        { email: matchingConfig.id },
                        { name: matchingConfig.id },
                    ],
                },
            });
            const hashedPassword = await bcrypt.hash(matchingConfig.password, 12);
            if (!user) {
                user = await prisma.user.create({
                    data: {
                        name: matchingConfig.name,
                        email: matchingConfig.id,
                        password: hashedPassword,
                        avatarUrl: matchingConfig.avatarUrl,
                        bio: matchingConfig.bio,
                        favoriteMood: matchingConfig.favoriteMood,
                    },
                });
                console.log(`✅ Created user record for ${matchingConfig.id}`);
            }
            else {
                // Keep credentials and avatar synced
                const updates = {};
                if (user.email !== matchingConfig.id)
                    updates.email = matchingConfig.id;
                if (!user.avatarUrl || user.avatarUrl.includes('1534528741775')) {
                    updates.avatarUrl = matchingConfig.avatarUrl;
                }
                if (Object.keys(updates).length > 0) {
                    user = await prisma.user.update({
                        where: { id: user.id },
                        data: updates,
                    });
                }
            }
        }
        else {
            // Fallback check against existing DB users with hashed passwords
            const existingUser = await prisma.user.findFirst({
                where: {
                    OR: [
                        { email: id },
                        { name: id },
                    ],
                },
            });
            if (existingUser && (await bcrypt.compare(password, existingUser.password))) {
                user = existingUser;
            }
        }
        if (!user) {
            const failInfo = recordFailedAttempt(rateLimitKey);
            if (failInfo.locked) {
                return res.status(429).json({
                    message: `Account locked: Too many failed attempts. Access blocked for ${failInfo.remainingMinutes} minutes.`,
                });
            }
            return res.status(401).json({
                message: `Invalid ID or Password. ${failInfo.remainingAttempts} attempt(s) remaining before temporary lockout.`,
            });
        }
        // Reset failed attempts upon successful login
        recordSuccess(rateLimitKey);
        const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '365d', algorithm: 'HS256' });
        return res.json({
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                avatarUrl: user.avatarUrl || '/minecraft-avatar.jpg',
                bio: user.bio,
                favoriteMood: user.favoriteMood,
                isMaster: user.email === MASTER_ID || user.name === MASTER_ID,
            },
        });
    }
    catch (err) {
        console.error('Login error:', err);
        return res.status(500).json({ message: 'Internal authentication error' });
    }
});
// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
    try {
        if (!req.user) {
            return res.status(401).json({ message: 'Not logged in' });
        }
        const user = await prisma.user.findUnique({ where: { id: req.user.id } });
        if (!user)
            return res.status(404).json({ message: 'User not found' });
        return res.json({
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                avatarUrl: !user.avatarUrl || user.avatarUrl.includes('1534528741775')
                    ? '/minecraft-avatar.jpg'
                    : user.avatarUrl,
                bio: user.bio,
                favoriteMood: user.favoriteMood,
                isMaster: user.email === MASTER_ID || user.name === MASTER_ID,
            },
        });
    }
    catch (err) {
        return res.status(500).json({ message: 'Internal server error' });
    }
});
export default router;
