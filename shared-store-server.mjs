import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataFile = join(__dirname, 'data', 'shared-store.json');
const host = '127.0.0.1';
const port = 8787;

const emptyState = {
  accounts: [],
  trips: [],
  rideOffers: [],
  notifications: [],
};

const ensureStoreFile = async () => {
  await mkdir(dirname(dataFile), { recursive: true });

  try {
    await readFile(dataFile, 'utf8');
  } catch {
    await writeFile(dataFile, JSON.stringify(emptyState, null, 2), 'utf8');
  }
};

const readState = async () => {
  await ensureStoreFile();

  try {
    const raw = await readFile(dataFile, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...emptyState,
      ...parsed,
    };
  } catch {
    return { ...emptyState };
  }
};

const writeState = async (state) => {
  await ensureStoreFile();
  await writeFile(dataFile, JSON.stringify(state, null, 2), 'utf8');
};

const readBody = (request) =>
  new Promise((resolve, reject) => {
    let body = '';

    request.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error('Request body too large'));
      }
    });

    request.on('end', () => resolve(body));
    request.on('error', reject);
  });

const sendJson = (response, statusCode, payload) => {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(payload));
};

const server = createServer(async (request, response) => {
  const { method = 'GET', url = '/' } = request;

  if (method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
    });
    response.end();
    return;
  }

  if (method === 'GET' && url === '/health') {
    sendJson(response, 200, { ok: true });
    return;
  }

  const match = url.match(/^\/api\/(accounts|trips|rideOffers|notifications)$/);
  if (!match) {
    sendJson(response, 404, { error: 'Not found' });
    return;
  }

  const collection = match[1];

  if (method === 'GET') {
    const state = await readState();
    sendJson(response, 200, { items: Array.isArray(state[collection]) ? state[collection] : [] });
    return;
  }

  if (method === 'PUT') {
    try {
      const rawBody = await readBody(request);
      const parsed = rawBody ? JSON.parse(rawBody) : {};
      const items = Array.isArray(parsed.items) ? parsed.items : [];
      const state = await readState();
      state[collection] = items;
      await writeState(state);
      sendJson(response, 200, { ok: true, items });
    } catch (error) {
      sendJson(response, 400, { error: error instanceof Error ? error.message : 'Invalid request' });
    }
    return;
  }

  sendJson(response, 405, { error: 'Method not allowed' });
});

server.listen(port, host, () => {
  console.log(`Ladakh shared store running on http://${host}:${port}`);
});
