import 'dotenv/config';
import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';
import {registerAuthRoutes, requireAuth} from './server/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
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
] as const;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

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
} as const;

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const errObj = error as {status?: number; code?: number; message?: string};
      const status = errObj?.status ?? errObj?.code;
      const retryable = status === 429 || status === 503 || status === 500;
      if (!retryable || attempt === maxRetries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function normalizeMimeType(mime: string): string {
  const lower = mime.toLowerCase().trim();
  if (lower === 'image/jpg') return 'image/jpeg';
  return lower;
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '12mb'}));

  registerAuthRoutes(app);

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
            'The AI scanner service is unavailable because no server API key is configured. Check Settings > Secrets in AI Studio.',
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
            schema: WASTE_ANALYSIS_SCHEMA as unknown as Record<string, unknown>,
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

      let parsed: Record<string, unknown>;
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
    } catch (error: unknown) {
      const errObj = error as {status?: number; code?: string | number; message?: string};
      const status = typeof errObj?.status === 'number' ? errObj.status : 500;
      const message = errObj?.message || 'Unexpected server error while analyzing the image.';

      if (status === 403 || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error:
            'The server API key appears invalid or lacks permission. Please verify it in Settings > Secrets.',
          code: 'API_KEY_INVALID',
        });
        return;
      }

      if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            'Rate limit reached for AI waste scanning. Wait a few moments and try again, or upgrade your API quota in Settings > Secrets.',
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

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoShield server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EcoShield server:', err);
  process.exit(1);
});
