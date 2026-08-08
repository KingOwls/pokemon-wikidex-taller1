import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';

import { config } from './src/config.js';
import { supabase, TABLE_NAME } from './src/supabase.js';
import { validateItemsPayload } from './src/validation.js';

const app = express();

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(express.json({ limit: '1mb' }));

app.use(cors({
  origin(origin, callback) {
    // Permite herramientas sin Origin, por ejemplo curl, Python y archivos locales.
    if (!origin || config.frontendOrigins.length === 0 || config.frontendOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error('Origen no permitido por CORS.'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'x-api-key'],
}));

app.use(rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
}));

function hasValidIngestKey(req) {
  const provided = req.get('x-api-key') || '';
  const expected = config.ingestApiKey;
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);

  return providedBuffer.length === expectedBuffer.length
    && crypto.timingSafeEqual(providedBuffer, expectedBuffer);
}

function parseOptionalInteger(value, name, min, max) {
  if (value === undefined) return null;
  const raw = String(value);
  const parsed = /^\d+$/.test(raw) ? Number.parseInt(raw, 10) : Number.NaN;
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    const error = new Error(`${name} debe estar entre ${min} y ${max}.`);
    error.status = 400;
    throw error;
  }
  return parsed;
}

function buildItemsQuery({ generation, type, search, from, to }) {
  let query = supabase
    .from(TABLE_NAME)
    .select('*')
    .order('created_at', { ascending: false })
    .order('pokedex_number', { ascending: true })
    .range(from, to);

  if (generation) query = query.eq('generation', generation);
  if (type) query = query.contains('types', [type]);
  if (search) query = query.ilike('name', `%${search}%`);
  return query;
}

app.get('/api/health', async (_req, res, next) => {
  try {
    const { error } = await supabase.from(TABLE_NAME).select('id').limit(1);
    if (error) throw error;
    res.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  } catch (error) {
    next(error);
  }
});

app.get('/api/items', async (req, res, next) => {
  try {
    const generation = parseOptionalInteger(req.query.generation, 'generation', 1, 20);
    const requestedLimit = parseOptionalInteger(req.query.limit, 'limit', 1, 5000);
    const type = typeof req.query.type === 'string' ? req.query.type.trim().slice(0, 30) : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 80) : '';

    const pageSize = 1000;
    const items = [];
    let from = 0;

    while (true) {
      const remaining = requestedLimit ? requestedLimit - items.length : pageSize;
      if (requestedLimit && remaining <= 0) break;

      const batchSize = Math.min(pageSize, remaining);
      const { data, error } = await buildItemsQuery({
        generation,
        type,
        search,
        from,
        to: from + batchSize - 1,
      });

      if (error) throw error;
      items.push(...(data || []));

      if (!data || data.length < batchSize) break;
      from += batchSize;
    }

    res.json({ count: items.length, items });
  } catch (error) {
    next(error);
  }
});

app.post('/api/items', rateLimit({ windowMs: 60_000, limit: 20 }), async (req, res, next) => {
  try {
    if (!hasValidIngestKey(req)) {
      return res.status(401).json({ error: 'Clave de ingestión inválida.' });
    }

    const items = validateItemsPayload(req.body);
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .upsert(items, { onConflict: 'source_url', ignoreDuplicates: false })
      .select('id, pokedex_number, name, created_at, updated_at');

    if (error) throw error;

    return res.status(201).json({
      message: 'Datos almacenados correctamente.',
      received: items.length,
      stored: data?.length ?? 0,
      items: data ?? [],
    });
  } catch (error) {
    if (error.message?.startsWith('El cuerpo')
      || error.message?.startsWith('La petición')
      || error.message?.startsWith('Solo se permiten')
      || error.message?.startsWith('Elemento')) {
      return res.status(400).json({ error: error.message });
    }
    return next(error);
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada.' });
});

app.use((error, _req, res, _next) => {
  const status = error.status || (error.message === 'Origen no permitido por CORS.' ? 403 : 500);
  console.error('[API]', error);
  res.status(status).json({
    error: status === 500 ? 'Error interno del servidor.' : error.message,
    ...(config.nodeEnv !== 'production' && status === 500 ? { detail: error.message } : {}),
  });
});

app.listen(config.port, () => {
  console.log(`API Pokémon disponible en http://localhost:${config.port}`);
});
