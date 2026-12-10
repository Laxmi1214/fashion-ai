import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { fileURLToPath } from 'node:url';

const app = express();
const PORT = Number(process.env.PORT) || 8787;
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8001';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const uploadsDir = path.join(projectRoot, 'uploads');
const generatedDir = path.join(projectRoot, 'generated');
const garmentsDir = path.join(projectRoot, 'garments');
const structuredOutputModels = new Set([
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-safeguard-20b',
  'moonshotai/kimi-k2-instruct-0905',
  'meta-llama/llama-4-scout-17b-16e-instruct',
]);

for (const directory of [uploadsDir, generatedDir, garmentsDir]) {
  fs.mkdirSync(directory, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeBaseName = path
      .basename(file.originalname || 'upload', extension)
      .replace(/[^a-z0-9-_]+/gi, '-')
      .slice(0, 60) || 'upload';

    cb(null, `${Date.now()}-${safeBaseName}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 8 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Only image uploads are supported for the fashion visualization flow.'));
      return;
    }

    cb(null, true);
  },
});

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadsDir));
app.use('/generated', express.static(generatedDir));
app.use('/garments', express.static(garmentsDir));

const recommendationSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    summary: {
      type: 'string',
      description: 'A short overview of the styling direction.',
    },
    recommendations: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: { type: 'string' },
          occasion: { type: 'string' },
          vibe: { type: 'string' },
          palette: {
            type: 'array',
            items: { type: 'string' },
          },
          pieces: {
            type: 'object',
            additionalProperties: false,
            properties: {
              top: { type: 'string' },
              bottom: { type: 'string' },
              footwear: { type: 'string' },
              outerwear: { type: 'string' },
              accessories: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['top', 'bottom', 'footwear', 'outerwear', 'accessories'],
          },
          stylingTip: { type: 'string' },
          confidenceNote: { type: 'string' },
        },
        required: [
          'title',
          'occasion',
          'vibe',
          'palette',
          'pieces',
          'stylingTip',
          'confidenceNote',
        ],
      },
    },
  },
  required: ['summary', 'recommendations'],
};

function sanitizeInput(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 160);
}

function validatePayload(payload) {
  const fields = {
    gender: sanitizeInput(payload.gender),
    occasion: sanitizeInput(payload.occasion),
    vibe: sanitizeInput(payload.vibe),
    season: sanitizeInput(payload.season),
    budget: sanitizeInput(payload.budget),
    colorPalette: sanitizeInput(payload.colorPalette),
    bodyType: sanitizeInput(payload.bodyType),
    notes: sanitizeInput(payload.notes).slice(0, 300),
  };

  const required = ['gender', 'occasion', 'vibe', 'season', 'budget'];
  const missing = required.filter((key) => !fields[key]);

  if (missing.length) {
    return {
      ok: false,
      message: `Missing required fields: ${missing.join(', ')}`,
    };
  }

  return { ok: true, fields };
}

function buildPrompt(fields) {
  return [
    'Create 3 outfit recommendations for a fashion recommendation app called DressCrush.',
    'Keep the advice practical, flattering, wearable, and modern.',
    'Use the user profile below and return only valid JSON.',
    'Return an object with exactly these top-level keys: summary, recommendations.',
    'recommendations must be an array of exactly 3 objects.',
    'Each recommendation object must contain: title, occasion, vibe, palette, pieces, stylingTip, confidenceNote.',
    'pieces must contain: top, bottom, footwear, outerwear, accessories.',
    'palette must be an array of plain color names such as Ivory, Black, Navy, Beige, Olive, Burgundy, or Mustard.',
    'Never return hex codes, rgb values, CSS color codes, or values that begin with #.',
    'accessories must be an array of strings.',
    'Do not include markdown fences, explanations, or extra text outside JSON.',
    '',
    `Gender focus: ${fields.gender}`,
    `Occasion: ${fields.occasion}`,
    `Style vibe: ${fields.vibe}`,
    `Season: ${fields.season}`,
    `Budget level: ${fields.budget}`,
    `Preferred colors: ${fields.colorPalette || 'No specific preference provided'}`,
    `Body type notes: ${fields.bodyType || 'No specific body type guidance provided'}`,
    `Extra notes: ${fields.notes || 'No extra notes provided'}`,
    '',
    'Requirements:',
    '- Recommendations should be distinct from each other.',
    '- Mention specific clothing pieces.',
    '- Use realistic palettes and accessories.',
    '- Use easy-to-understand human color names only.',
    '- Outerwear can be "None needed" if not required.',
    '- confidenceNote should explain why the outfit works for this user.',
  ].join('\n');
}

async function getRecommendations(fields) {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
  const supportsJsonSchema = structuredOutputModels.has(model);

  if (!apiKey) {
    const error = new Error('Missing GROQ_API_KEY. Add it to your backend .env file before requesting recommendations.');
    error.status = 500;
    throw error;
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content:
            'You are a professional fashion stylist for an AI outfit recommendation and fashion visualization product. Respond with polished, practical styling recommendations. Return only valid JSON that matches the provided schema.',
        },
        {
          role: 'user',
          content: buildPrompt(fields),
        },
      ],
      response_format: supportsJsonSchema
        ? {
            type: 'json_schema',
            json_schema: {
              name: 'dresscrush_recommendations',
              schema: recommendationSchema,
              strict: false,
            },
          }
        : {
            type: 'json_object',
          },
    }),
  });

  const rawText = await response.text();
  let data = null;

  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      const error = new Error(`Groq returned a non-JSON response: ${rawText.slice(0, 200)}`);
      error.status = 502;
      throw error;
    }
  }

  if (!response.ok) {
    const message =
      data?.error?.message ||
      data?.message ||
      'Groq request failed while generating outfit recommendations.';
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  const content = data?.choices?.[0]?.message?.content;

  const normalizedContent = Array.isArray(content)
    ? content
        .filter((item) => item?.type === 'text' && item?.text)
        .map((item) => item.text)
        .join('')
    : content;

  if (!normalizedContent) {
    const error = new Error('Groq returned an empty response.');
    error.status = 502;
    throw error;
  }

  try {
    return JSON.parse(normalizedContent);
  } catch {
    const error = new Error(`Groq returned invalid JSON content: ${String(normalizedContent).slice(0, 200)}`);
    error.status = 502;
    throw error;
  }
}

function getUploadedImageUrl(fileName) {
  return `/uploads/${encodeURIComponent(fileName)}`;
}

function getGarmentImageUrl(fileName) {
  return `/garments/${encodeURIComponent(fileName)}`;
}

function resolveUploadFile(files, fieldName) {
  const fieldFiles = files?.[fieldName];
  return Array.isArray(fieldFiles) ? fieldFiles[0] : null;
}

function listWardrobeImages() {
  return fs
    .readdirSync(garmentsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((fileName) => /\.(png|jpe?g|webp)$/i.test(fileName));
}

function tokenize(value) {
  return String(value || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter(Boolean);
}

function includesAnyToken(fileName, rawValue) {
  const lowerFileName = fileName.toLowerCase();
  return tokenize(rawValue).some((token) => lowerFileName.includes(token));
}

function matchesAllTags(fileName, tags) {
  const lowerFileName = fileName.toLowerCase();
  return tags.every((tag) => lowerFileName.includes(tag));
}

function normalizePreferenceTags(fields) {
  const genderTokens = fields.gender?.toLowerCase() === 'unisex' ? [] : tokenize(fields.gender);
  const colorTokens = tokenize(fields.colorPalette);
  const vibeTokens = tokenize(fields.vibe);
  const occasionTokens = tokenize(fields.occasion);

  return {
    genderTokens,
    colorTokens,
    styleTokens: [...vibeTokens, ...occasionTokens],
  };
}

function filterWardrobeByPreferenceTiers(wardrobe, fields) {
  const { genderTokens, colorTokens, styleTokens } = normalizePreferenceTags(fields);
  const tiers = [
    [...genderTokens, ...colorTokens, ...styleTokens],
    [...genderTokens, ...styleTokens],
    [...genderTokens, ...colorTokens],
    [...genderTokens],
    [...colorTokens, ...styleTokens],
    [...styleTokens],
    [...colorTokens],
  ]
    .map((tags) => [...new Set(tags)])
    .filter((tags) => tags.length);

  for (const tags of tiers) {
    const matched = wardrobe.filter((fileName) => matchesAllTags(fileName, tags));
    if (matched.length) {
      return matched;
    }
  }

  return wardrobe;
}

function scoreGarment(fileName, fields) {
  const lowerFileName = fileName.toLowerCase();
  let score = 0;

  const weightedKeywords = [
    { value: fields.gender, weight: 3 },
    { value: fields.occasion, weight: 5 },
    { value: fields.vibe, weight: 4 },
    { value: fields.season, weight: 2 },
    { value: fields.budget, weight: 1 },
    { value: fields.colorPalette, weight: 8 },
  ];

  for (const entry of weightedKeywords) {
    const tokens = tokenize(entry.value);

    for (const token of tokens) {
      if (lowerFileName.includes(token)) {
        score += entry.weight;
      }
    }
  }

  return score;
}

function pickGarmentForUser(fields) {
  const wardrobe = filterWardrobeByPreferenceTiers(listWardrobeImages(), fields);

  if (!wardrobe.length) {
    const error = new Error(
      'No garment images were found in the garments folder. Add a few wardrobe images there so the AI can choose one automatically.'
    );
    error.status = 500;
    throw error;
  }

  const ranked = wardrobe
    .map((fileName) => ({ fileName, score: scoreGarment(fileName, fields) }))
    .sort((left, right) => right.score - left.score || left.fileName.localeCompare(right.fileName));

  return ranked[0].fileName;
}

function formatGarmentLabel(fileName) {
  return path
    .basename(fileName, path.extname(fileName))
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function buildGarmentOptions(fields, limit = 6) {
  return filterWardrobeByPreferenceTiers(listWardrobeImages(), fields)
    .map((fileName) => ({
      fileName,
      score: scoreGarment(fileName, fields),
    }))
    .sort((left, right) => right.score - left.score || left.fileName.localeCompare(right.fileName))
    .slice(0, limit)
    .map(({ fileName }) => ({
      fileName,
      imageUrl: getGarmentImageUrl(fileName),
      label: formatGarmentLabel(fileName),
      matchLabel: `${fields.occasion} | ${fields.vibe}`,
    }));
}

function buildTryOnPrompt(fields) {
  return [
    'You are preparing styling guidance for an AI fashion visualization pipeline.',
    'Create a short creative direction that helps an image model generate a fashion concept inspired by the uploaded photo.',
    'Keep it concise, visual, and wearable.',
    `Target user: ${fields.gender}`,
    `Occasion: ${fields.occasion}`,
    `Style vibe: ${fields.vibe}`,
    `Season: ${fields.season}`,
    `Budget level: ${fields.budget}`,
    `Preferred colors: ${fields.colorPalette || 'No specific preference provided'}`,
    `Body type notes: ${fields.bodyType || 'No specific body type guidance provided'}`,
    `Extra notes: ${fields.notes || 'No extra notes provided'}`,
  ].join('\n');
}

async function buildTryOnResponse(fields, imageFileName, garmentFileName, garmentSource = 'garments') {
  const recommendations = await getRecommendations(fields);
  const stylePrompt = buildTryOnPrompt(fields);
  const uploadedImagePath = path.join(uploadsDir, imageFileName);
  const garmentImagePath = path.join(garmentSource === 'uploads' ? uploadsDir : garmentsDir, garmentFileName);
  const garmentImageUrl = garmentSource === 'uploads' ? getUploadedImageUrl(garmentFileName) : getGarmentImageUrl(garmentFileName);
  let virtualTryOn = {
    status: 'queued-for-model-integration',
    prompt: stylePrompt,
    nextStep: 'Start the local ML service to generate the fashion visualization preview.',
    provider: 'not-connected',
    generatedImageUrl: '',
    generatedImageName: '',
    garmentImageUrl,
    garmentImageName: garmentFileName,
  };

  try {
    const mlResponse = await fetch(`${ML_SERVICE_URL}/virtual-tryon`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image_path: uploadedImagePath,
        image_name: imageFileName,
        garment_path: garmentImagePath,
        garment_name: garmentFileName,
        garment_source: garmentSource,
        style_prompt: stylePrompt,
        preferences: fields,
      }),
    });

    if (mlResponse.ok) {
      const mlData = await mlResponse.json();
      virtualTryOn = {
        status: mlData.status || 'preview-ready',
        prompt: mlData.prompt || stylePrompt,
        nextStep: 'Fashion visualization preview generated by the local ML service.',
        provider: mlData.provider || 'local-ml-service',
        generatedImageUrl: mlData.generated_image_url || '',
        generatedImageName: mlData.generated_image_name || '',
        garmentImageUrl: mlData.garment_image_url || garmentImageUrl,
        garmentImageName: mlData.garment_image_name || garmentFileName,
      };
    }
  } catch {
    // Leave the fallback status in place so the UI stays product-friendly
    // when the Python service has not been started yet.
  }

  return {
    ...recommendations,
    upload: {
      imageUrl: getUploadedImageUrl(imageFileName),
      imageName: imageFileName,
    },
    garment: {
      imageUrl: garmentImageUrl,
      imageName: garmentFileName,
    },
    virtualTryOn,
  };
}

async function buildSuggestionResponse(fields) {
  const recommendations = await getRecommendations(fields);

  return {
    ...recommendations,
    garmentOptions: buildGarmentOptions(fields),
  };
}

async function buildGenerateLookResponse(fields, imageFileName = '') {
  const recommendations = await getRecommendations(fields);

  return {
    ...recommendations,
    upload: {
      imageUrl: imageFileName ? getUploadedImageUrl(imageFileName) : '',
      imageName: imageFileName,
    },
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'dresscrush-server' });
});

app.post('/api/recommend', async (req, res) => {
  const validation = validatePayload(req.body);

  if (!validation.ok) {
    return res.status(400).json({ error: validation.message });
  }

  try {
    const result = await getRecommendations(validation.fields);
    return res.json(result);
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({
      error: error.message || 'Unable to generate outfit recommendations right now.',
    });
  }
});

app.post('/api/garment-suggestions', async (req, res) => {
  const validation = validatePayload(req.body);

  if (!validation.ok) {
    return res.status(400).json({ error: validation.message });
  }

  try {
    const result = await buildSuggestionResponse(validation.fields);
    return res.json(result);
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({
      error: error.message || 'Unable to suggest garments right now.',
    });
  }
});

app.post('/api/generate-look', async (req, res) => {
  const validation = validatePayload(req.body);

  if (!validation.ok) {
    return res.status(400).json({ error: validation.message });
  }

  try {
    const result = await buildGenerateLookResponse(validation.fields);
    return res.json(result);
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({
      error: error.message || 'Unable to generate the AI look right now.',
    });
  }
});

app.post(
  '/api/virtual-tryon',
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'garmentUpload', maxCount: 1 },
  ]),
  async (req, res) => {
  const personFile = resolveUploadFile(req.files, 'image');
  const ownGarmentFile = resolveUploadFile(req.files, 'garmentUpload');

  if (!personFile) {
    return res.status(400).json({ error: 'Please upload an image before continuing.' });
  }

  const validation = validatePayload(req.body);

  if (!validation.ok) {
    return res.status(400).json({ error: validation.message });
  }

  try {
    let garmentFileName = '';
    let garmentSource = 'garments';

    if (ownGarmentFile) {
      garmentFileName = ownGarmentFile.filename;
      garmentSource = 'uploads';
    } else if (req.body.selectedGarment) {
      const candidate = path.basename(String(req.body.selectedGarment));
      if (!listWardrobeImages().includes(candidate)) {
        return res.status(400).json({ error: 'The selected garment is not available in the wardrobe library.' });
      }
      garmentFileName = candidate;
    } else {
      const garmentOptions = buildGarmentOptions(validation.fields, 1);
      garmentFileName = garmentOptions[0]?.fileName || '';
    }

    if (!garmentFileName) {
      return res.status(400).json({ error: 'Choose a suggested garment or upload your own dress before starting the visualization.' });
    }

    const result = await buildTryOnResponse(validation.fields, personFile.filename, garmentFileName, garmentSource);
    return res.json(result);
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({
      error: error.message || 'Unable to prepare the fashion visualization request right now.',
    });
  }
});

app.listen(PORT, () => {
  console.log(`DressCrush server listening on http://localhost:${PORT}`);
});
