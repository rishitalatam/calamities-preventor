import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {Express, NextFunction, Request, Response} from 'express';

export type AuthRole = 'citizen' | 'admin';

export interface SessionUser {
  id: string;
  role: AuthRole;
  name: string;
  email: string;
}

interface StoredCredential {
  salt: string;
  hash: string;
}

interface StoredCitizenUser {
  id: string;
  name: string;
  email: string;
  credential: StoredCredential;
  createdAt: string;
}

interface PersistedAuthState {
  admin: {name: string; email: string; credential: StoredCredential} | null;
  citizens: StoredCitizenUser[];
}

const TOKEN_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_STORE_PATH = path.join(DATA_DIR, 'auth-store.json');

// Stores only salted scrypt hashes (never plaintext passwords)
const citizenUsers = new Map<string, StoredCitizenUser>();
let claimedAdminCredential: {name: string; email: string; credential: StoredCredential} | null = null;
const revokedTokenIds = new Set<string>();

function loadPersistedAuth(): void {
  try {
    if (!fs.existsSync(AUTH_STORE_PATH)) return;
    const raw = fs.readFileSync(AUTH_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAuthState>;
    if (parsed.admin?.email && parsed.admin?.credential?.salt && parsed.admin?.credential?.hash) {
      claimedAdminCredential = {
        name: parsed.admin.name || 'Administrator',
        email: parsed.admin.email,
        credential: parsed.admin.credential,
      };
    }
    if (Array.isArray(parsed.citizens)) {
      parsed.citizens.forEach((user) => {
        if (user?.email && user?.credential?.salt && user?.credential?.hash) {
          citizenUsers.set(user.email, user);
        }
      });
    }
  } catch {
    // Ignore corrupted or unavailable auth cache file
  }
}

function savePersistedAuth(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    const payload: PersistedAuthState = {
      admin: claimedAdminCredential,
      citizens: Array.from(citizenUsers.values()),
    };
    fs.writeFileSync(AUTH_STORE_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch {
    // Non-fatal if filesystem is read-only
  }
}

loadPersistedAuth();

function getEnvAdminPasscode(): string | null {
  const raw = process.env.ECOSHIELD_ADMIN_PASSCODE;
  if (!raw) return null;
  const unquoted = raw.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  if (!unquoted) return null;
  return unquoted;
}

function hashPassword(password: string): StoredCredential {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return {salt, hash};
}

function verifyPassword(password: string, stored: StoredCredential): boolean {
  const candidate = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function verifyEnvPasscode(password: string, envPasscode: string): boolean {
  const a = Buffer.from(password, 'utf8');
  const b = Buffer.from(envPasscode, 'utf8');
  const maxLen = Math.max(a.length, b.length);
  const padA = Buffer.alloc(maxLen);
  const padB = Buffer.alloc(maxLen);
  a.copy(padA);
  b.copy(padB);
  return a.length === b.length && crypto.timingSafeEqual(padA, padB);
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signToken(user: SessionUser): string {
  const payload = {
    jti: crypto.randomBytes(12).toString('hex'),
    sub: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): (SessionUser & {jti: string}) | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(encoded)) as {
      jti?: string;
      sub?: string;
      role?: AuthRole;
      name?: string;
      email?: string;
      exp?: number;
    };
    if (
      !payload.jti ||
      !payload.sub ||
      (payload.role !== 'citizen' && payload.role !== 'admin') ||
      !payload.name ||
      !payload.email ||
      !payload.exp ||
      payload.exp < Date.now()
    ) {
      return null;
    }
    if (revokedTokenIds.has(payload.jti)) return null;
    return {
      jti: payload.jti,
      id: payload.sub,
      role: payload.role,
      name: payload.name,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({error: 'Please sign in to continue.', code: 'UNAUTHORIZED'});
    return;
  }
  const session = verifyToken(token);
  if (!session) {
    res.status(401).json({error: 'Your session expired. Please sign in again.', code: 'INVALID_TOKEN'});
    return;
  }
  (req as Request & {authUser?: SessionUser}).authUser = {
    id: session.id,
    role: session.role,
    name: session.name,
    email: session.email,
  };
  next();
}

export function registerAuthRoutes(app: Express) {
  app.get('/api/auth/status', (_req, res) => {
    const envPasscode = getEnvAdminPasscode();
    res.json({
      adminUsesEnvPasscode: Boolean(envPasscode),
      adminSetupNeeded: !envPasscode && !claimedAdminCredential,
      citizenAccountCount: citizenUsers.size,
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({error: 'Not signed in.'});
      return;
    }
    const session = verifyToken(token);
    if (!session) {
      res.status(401).json({error: 'Session expired.'});
      return;
    }
    res.json({
      user: {
        id: session.id,
        role: session.role,
        name: session.name,
        email: session.email,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const session = verifyToken(token);
      if (session) {
        revokedTokenIds.add(session.jti);
      }
    }
    res.json({ok: true});
  });

  // One-time first-run admin credential claim when ADMIN_PASSCODE is unset
  app.post('/api/auth/admin/setup', (req, res) => {
    if (getEnvAdminPasscode()) {
      res.status(409).json({
        error:
          'An administrator passcode is already configured in server secrets. Use Admin Sign In with that passcode.',
      });
      return;
    }
    if (claimedAdminCredential) {
      res.status(409).json({
        error: 'Admin credentials are already set up. Please use Admin Sign In.',
      });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const name =
      typeof req.body?.name === 'string' && req.body.name.trim().length > 0
        ? req.body.name.trim().slice(0, 80)
        : 'EcoShield Admin';

    if (!isValidEmail(email)) {
      res.status(400).json({error: 'Enter a valid administrator email address.'});
      return;
    }
    if (password.length < 6) {
      res.status(400).json({error: 'Choose an administrator password of at least 6 characters.'});
      return;
    }

    claimedAdminCredential = {
      name,
      email,
      credential: hashPassword(password),
    };
    savePersistedAuth();

    const user: SessionUser = {
      id: 'admin-primary',
      role: 'admin',
      name,
      email,
    };
    const token = signToken(user);
    res.status(201).json({user, token});
  });

  // Dedicated Admin Login
  app.post('/api/auth/admin/login', (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPasscode = getEnvAdminPasscode();

    if (!isValidEmail(email)) {
      res.status(400).json({error: 'Enter a valid administrator email address.'});
      return;
    }
    if (!password) {
      res.status(400).json({error: 'Enter the administrator password or passcode.'});
      return;
    }

    if (envPasscode) {
      if (!verifyEnvPasscode(password.trim(), envPasscode)) {
        res.status(401).json({
          error:
            'Incorrect administrator passcode. Check ECOSHIELD_ADMIN_PASSCODE in AI Studio Settings > Secrets.',
        });
        return;
      }
      const user: SessionUser = {
        id: 'admin-primary',
        role: 'admin',
        name: 'Administrator',
        email,
      };
      res.json({user, token: signToken(user)});
      return;
    }

    if (!claimedAdminCredential) {
      res.status(409).json({
        error: 'No administrator password has been created yet. Set up your admin password now.',
        code: 'SETUP_NEEDED',
      });
      return;
    }

    if (
      claimedAdminCredential.email !== email ||
      !verifyPassword(password, claimedAdminCredential.credential)
    ) {
      res.status(401).json({error: 'Invalid administrator email or password.'});
      return;
    }

    const user: SessionUser = {
      id: 'admin-primary',
      role: 'admin',
      name: claimedAdminCredential.name || 'Administrator',
      email,
    };
    res.json({user, token: signToken(user)});
  });

  // Citizen / General User Registration
  app.post('/api/auth/user/register', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2) {
      res.status(400).json({error: 'Enter your full name (at least 2 characters).'});
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({error: 'Enter a valid email address.'});
      return;
    }
    if (password.length < 6) {
      res.status(400).json({error: 'Password must be at least 6 characters long.'});
      return;
    }
    if (citizenUsers.has(email)) {
      res.status(409).json({error: 'An account with this email already exists. Please sign in.'});
      return;
    }

    const record: StoredCitizenUser = {
      id: `usr-${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      credential: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    citizenUsers.set(email, record);
    savePersistedAuth();

    const user: SessionUser = {
      id: record.id,
      role: 'citizen',
      name: record.name,
      email: record.email,
    };
    res.status(201).json({user, token: signToken(user)});
  });

  // Citizen / General User Login
  app.post('/api/auth/user/login', (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email)) {
      res.status(400).json({error: 'Enter a valid email address.'});
      return;
    }
    if (!password) {
      res.status(400).json({error: 'Enter your password.'});
      return;
    }

    const record = citizenUsers.get(email);
    if (!record || !verifyPassword(password, record.credential)) {
      res.status(401).json({error: 'No matching account found or incorrect password.'});
      return;
    }

    const user: SessionUser = {
      id: record.id,
      role: 'citizen',
      name: record.name,
      email: record.email,
    };
    res.json({user, token: signToken(user)});
  });
}
