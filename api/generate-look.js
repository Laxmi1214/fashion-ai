const structuredOutputModels = new Set([
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-safeguard-20b',
  'moonshotai/kimi-k2-instruct-0905',
  'meta-llama/llama-4-scout-17b-16e-instruct',
]);

const recommendationSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    summary: { type: 'string' },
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

  const missing = ['gender', 'occasion', 'vibe', 'season', 'budget'].filter((key) => !fields[key]);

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
  ].join('\n');
}

async function getRecommendations(fields) {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
  const supportsJsonSchema = structuredOutputModels.has(model);

  if (!apiKey) {
    const error = new Error('Missing GROQ_API_KEY. Add it in your Vercel project environment variables.');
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
            'You are a professional fashion stylist for an AI outfit recommendation product. Return only valid JSON that matches the provided schema.',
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
  const data = rawText ? JSON.parse(rawText) : null;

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

  return JSON.parse(normalizedContent);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const validation = validatePayload(req.body || {});

  if (!validation.ok) {
    return res.status(400).json({ error: validation.message });
  }

  try {
    const recommendations = await getRecommendations(validation.fields);
    return res.status(200).json({
      ...recommendations,
      upload: {
        imageUrl: '',
        imageName: '',
      },
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      error: error.message || 'Unable to generate outfit recommendations right now.',
    });
  }
}
