import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  bio: string;
  role: string;
  status: string;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUser;
}

const DEFAULT_ADMIN_EMAIL = 'seldogbey234@gmail.com';

export function isConfiguredAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const envEmail = (process.env['ADMIN_EMAIL'] || '').trim().toLowerCase();
  if (envEmail && normalized === envEmail) return true;
  return normalized === DEFAULT_ADMIN_EMAIL;
}

export async function syncUserFromToken(decoded: DecodedIdToken): Promise<DbUser> {
  const uid = decoded.uid;
  const email = (decoded.email ?? '').trim().toLowerCase();
  const displayName = typeof decoded.name === 'string' ? decoded.name.trim() : '';
  const photoUrl = typeof decoded.picture === 'string' ? decoded.picture.trim() : '';
  const shouldBeAdmin = decoded.email_verified !== false && isConfiguredAdminEmail(email);

  const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (existing.length > 0) {
    const current = existing[0];
    const nextRole = shouldBeAdmin ? 'admin' : current.role;
    const [updated] = await db
      .update(users)
      .set({
        email: email || current.email,
        fullName: current.fullName || displayName,
        avatarUrl: current.avatarUrl || photoUrl,
        role: nextRole,
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(users)
    .values({
      uid,
      email,
      fullName: displayName,
      avatarUrl: photoUrl,
      role: shouldBeAdmin ? 'admin' : 'student',
      status: 'active',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        lastLoginAt: new Date(),
      },
    })
    .returning();

  return created;
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.dbUser = await syncUserFromToken(decoded);
  } catch {
    // Treat invalid optional tokens as anonymous
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const dbUser = await syncUserFromToken(decoded);
    if (dbUser.status === 'suspended' && dbUser.role !== 'admin') {
      res.status(403).json({ error: 'Your account has been suspended. Please contact support.' });
      return;
    }
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.dbUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.dbUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
};
