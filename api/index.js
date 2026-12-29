import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import {GoogleGenAI} from '@google/genai';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const WASTE_CATEGORIES = [
  'Plastic',
  'Paper',
  'Metal',
  'Glass',
  'Organic waste',
  'Electronic waste',
  'Mixed waste',
];

const WASTE_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    isWasteClear: {
      type: 'boolean',
      description:
        'True if the image clearly depicts waste, recyclables, or discarded items suitable for classification. False if the photo is blurry, too dark, obstructed, contains no identifiable waste/materials, or is unrelated.',
    },
    unclearReason: {
      type: 'string',
      description:
        'If isWasteClear is false, explain specifically why the image could not be reliably classified and how the user can retake it. Empty string if clear.',
    },
    category: {
      type: 'string',
      enum: [...WASTE_CATEGORIES],
      description: 'Primary detected waste category.',
    },
    secondaryCategories: {
      type: 'array',
      items: {type: 'string'},
      description: 'Any additional material categories visibly present in the image.',
    },
    title: {
      type: 'string',
      description: 'Concise 3 to 7 word summary of the detected waste items.',
    },
    description: {
      type: 'string',
      description: 'Factual 2 to 3 sentence description of the visible waste or material.',
    },
    observations: {
      type: 'array',
      items: {type: 'string'},
      description:
        '3 to 5 concise visual observations (material condition, contamination, packaging, caps/labels, moisture, etc.).',
    },
    recyclability: {
      type: 'string',
      enum: ['High', 'Moderate', 'Low', 'Requires Special Handling', 'Not Recyclable'],
      description: 'Practical recyclability assessment based on visible condition.',
    },
    recyclabilityNotes: {
      type: 'string',
      description: 'Explanation of recyclability and preparation required before collection.',
    },
    disposalRecommendations: {
      type: 'array',
      items: {type: 'string'},
      description: '3 to 5 actionable disposal or sorting steps.',
    },
    reuseIdeas: {
      type: 'array',
      items: {type: 'string'},
      description: '2 to 3 realistic reuse or repurposing suggestions.',
    },
    drainageRiskNote: {
      type: 'string',
      description:
        'Factual observation about whether these materials appear near drainage infrastructure or could obstruct drains if left loose outdoors. Do not claim flood prediction.',
    },
    confidence: {
      type: 'string',
      enum: ['High', 'Moderate', 'Low'],
      description: 'Qualitative confidence level for the classification.',
    },
    confidenceRationale: {
      type: 'string',
      description: 'Short explanation of what supports or limits classification confidence.',
    },
  },
  required: [
    'isWasteClear',
    'unclearReason',
    'category',
    'secondaryCategories',
    'title',
    'description',
    'observations',
    'recyclability',
    'recyclabilityNotes',
    'disposalRecommendations',
    'reuseIdeas',
    'drainageRiskNote',
    'confidence',
    'confidenceRationale',
  ],
};

// Use writable /tmp on Vercel serverless runtime; keep .data for local Node execution
const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'ecoshield-data')
  : path.resolve(process.cwd(), '.data');
const AUTH_STORE_PATH = path.join(DATA_DIR, 'auth-store.json');

const TOKEN_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const citizenUsers = new Map();
let claimedAdminCredential = null;
const revokedTokenIds = new Set();

function loadPersistedAuth() {
  try {
    if (!fs.existsSync(AUTH_STORE_PATH)) return;
    const raw = fs.readFileSync(AUTH_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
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
    // Ignore unavailable or corrupted cache file
  }
}

function savePersistedAuth() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    const payload = {
      admin: claimedAdminCredential,
      citizens: Array.from(citizenUsers.values()),
    };
    fs.writeFileSync(AUTH_STORE_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch {
    // Non-fatal if filesystem is read-only
  }
}

loadPersistedAuth();

function getEnvAdminPasscode() {
  const raw = process.env.ECOSHIELD_ADMIN_PASSCODE;
  if (!raw) return null;
  const unquoted = raw.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  return unquoted || null;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return {salt, hash};
}

function verifyPassword(password, stored) {
  const candidate = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function verifyEnvPasscode(password, envPasscode) {
  const a = Buffer.from(password, 'utf8');
  const b = Buffer.from(envPasscode, 'utf8');
  const maxLen = Math.max(a.length, b.length);
  const padA = Buffer.alloc(maxLen);
  const padB = Buffer.alloc(maxLen);
  a.copy(padA);
  b.copy(padB);
  return a.length === b.length && crypto.timingSafeEqual(padA, padB);
}

function base64UrlEncode(input) {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signToken(user) {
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

function verifyToken(token) {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(encoded));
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

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function normalizeEmail(raw) {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function requireAuth(req, res, next) {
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
  req.authUser = {
    id: session.id,
    role: session.role,
    name: session.name,
    email: session.email,
  };
  next();
}

async function callWithRetry(fn, maxRetries = 2) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const status = error?.status ?? error?.code;
      const retryable = status === 429 || status === 503 || status === 500;
      if (!retryable || attempt === maxRetries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function normalizeMimeType(mime) {
  const lower = mime.toLowerCase().trim();
  if (lower === 'image/jpg') return 'image/jpeg';
  return lower;
}

function createAiClient() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {headers: {'User-Agent': 'ecoshield-web'}},
  });
}

const app = express();
app.use(express.json({limit: '12mb'}));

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

app.post('/api/auth/admin/setup', (req, res) => {
  if (getEnvAdminPasscode()) {
    res.status(409).json({
      error:
        'An administrator passcode is already configured in environment variables. Use Admin Sign In with that passcode.',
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

  const user = {
    id: 'admin-primary',
    role: 'admin',
    name,
    email,
  };
  res.status(201).json({user, token: signToken(user)});
});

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
          'Incorrect administrator passcode. Check ECOSHIELD_ADMIN_PASSCODE in your Vercel Environment Variables.',
      });
      return;
    }
    const user = {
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

  const user = {
    id: 'admin-primary',
    role: 'admin',
    name: claimedAdminCredential.name || 'Administrator',
    email,
  };
  res.json({user, token: signToken(user)});
});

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

  const record = {
    id: `usr-${crypto.randomBytes(6).toString('hex')}`,
    name,
    email,
    credential: hashPassword(password),
    createdAt: new Date().toISOString(),
  };
  citizenUsers.set(email, record);
  savePersistedAuth();

  const user = {
    id: record.id,
    role: 'citizen',
    name: record.name,
    email: record.email,
  };
  res.status(201).json({user, token: signToken(user)});
});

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

  const user = {
    id: record.id,
    role: 'citizen',
    name: record.name,
    email: record.email,
  };
  res.json({user, token: signToken(user)});
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.post('/api/waste/analyze', requireAuth, async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error:
          'The AI scanner service is unavailable because GEMINI_API_KEY is not configured in Vercel Environment Variables.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const {imageBase64, mimeType, notes} = req.body ?? {};
    if (typeof imageBase64 !== 'string' || imageBase64.trim().length < 50) {
      res.status(400).json({
        error: 'Please upload a valid waste photograph before running analysis.',
        code: 'INVALID_IMAGE',
      });
      return;
    }

    if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase().trim())) {
      res.status(400).json({
        error: 'Unsupported image format. Upload a JPEG, PNG, WebP, or GIF image.',
        code: 'UNSUPPORTED_MIME',
      });
      return;
    }

    const cleanBase64 = imageBase64.includes(',')
      ? imageBase64.split(',')[1].trim()
      : imageBase64.trim();

    if (cleanBase64.length > 10_000_000) {
      res.status(413).json({
        error: 'Image file is too large. Please upload an image smaller than 7 MB.',
        code: 'IMAGE_TOO_LARGE',
      });
      return;
    }

    const safeNotes =
      typeof notes === 'string' && notes.trim().length > 0
        ? `\nAdditional context from reporter: ${notes.trim().slice(0, 400)}`
        : '';

    const ai = createAiClient();
    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a careful municipal waste classification specialist for EcoShield, a waste management and drainage risk reduction platform. Examine the uploaded photograph strictly using visible evidence. Never invent items you cannot see. Do not claim guaranteed flood predictions; only note visible drainage proximity or lightweight litter blockage tendencies. Classify the primary material into exactly one of: Plastic, Paper, Metal, Glass, Organic waste, Electronic waste, Mixed waste. If the image is unclear, blurry, dark, or does not show waste/materials, set isWasteClear to false, set confidence to Low, explain clearly in unclearReason, and still provide a conservative fallback category (such as Mixed waste). Output strictly valid JSON matching the requested schema.',
        input: [
          {
            type: 'image',
            mime_type: normalizeMimeType(mimeType),
            data: cleanBase64,
          },
          {
            type: 'text',
            text: `Analyze this photograph for EcoShield waste sorting and reporting. Identify the material category, visible condition, recyclability, disposal guidance, reuse ideas, drainage-risk observations, and qualitative confidence level.${safeNotes}`,
          },
        ],
        generation_config: {thinking_level: 'low'},
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: WASTE_ANALYSIS_SCHEMA,
        },
      }),
    );

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({
        error: 'The AI model returned an empty response. Please try again with a clearer image.',
        code: 'EMPTY_RESPONSE',
      });
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        res.status(502).json({
          error: 'Could not parse the AI classification result. Please retry the scan.',
          code: 'INVALID_JSON',
        });
        return;
      }
      parsed = JSON.parse(jsonMatch[0]);
    }

    res.json({
      analysis: parsed,
      analyzedAt: new Date().toISOString(),
      model: 'Gemini Vision Analysis',
    });
  } catch (error) {
    const status = typeof error?.status === 'number' ? error.status : 500;
    const message = error?.message || 'Unexpected server error while analyzing the image.';

    if (
      status === 403 ||
      message.includes('PERMISSION_DENIED') ||
      message.includes('API_KEY_INVALID')
    ) {
      res.status(403).json({
        error:
          'The server API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Vercel Environment Variables.',
        code: 'API_KEY_INVALID',
      });
      return;
    }

    if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error:
          'Rate limit reached for AI waste scanning. Wait a few moments and try again, or review your API quota.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    if (status === 400) {
      res.status(400).json({
        error: 'The image could not be processed. Try uploading a standard JPEG or PNG photo.',
        code: 'BAD_REQUEST',
      });
      return;
    }

    console.error('[EcoShield API] Waste analysis failed:', message);
    res.status(500).json({
      error: 'Unable to complete waste classification right now. Please try again.',
      code: 'ANALYSIS_FAILED',
    });
  }
});

app.all('/api/*', (_req, res) => {
  res.status(404).json({error: 'API route not found.'});
});

export default app;
