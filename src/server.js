import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { openDb } from './db.js';
import { seedCoa } from './coa.js';
import { postEntry, reverseEntry, getEntry, listEntries, trialBalance, profitAndLoss, addAccount } from './ledger.js';
import { addBranch, addWarehouse, listBranches, listWarehouses, stockValuation } from './org.js';
import { syncAll, httpSource } from './sync.js';

const PAGE = () => readFileSync(fileURLToPath(new URL('../public/index.html', import.meta.url)));
const sameKey = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && timingSafeEqual(x, y); };

export function createApp(db, { apiKey, tillpointUrl, tillpointKey, source } = {}) {
  const src = source || (tillpointUrl ? httpSource(tillpointUrl, tillpointKey) : null);
  const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  const readBody = (req) => new Promise((ok, no) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch { no(new Error('invalid JSON')); } }); });
  const num = (v) => (v ? +v : null);

  return http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    try {
      const q = u.searchParams, m = req.method, p = u.pathname;
      if (m === 'GET' && (p === '/' || p === '/index.html')) { const page = PAGE(); res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(page); }
      if (p === '/health') return send(res, 200, { ok: true });
      if (apiKey && !sameKey(req.headers['x-api-key'], apiKey)) return send(res, 401, { error: 'bad api key' });
      if (m === 'GET' && p === '/api/accounts') return send(res, 200, await db.all('SELECT * FROM accounts ORDER BY code'));
      if (m === 'POST' && p === '/api/accounts') { await addAccount(db, await readBody(req)); return send(res, 201, { ok: true }); }
      if (m === 'GET' && p === '/api/branches') return send(res, 200, await listBranches(db));
      if (m === 'POST' && p === '/api/branches') return send(res, 201, { id: await addBranch(db, await readBody(req)) });
      if (m === 'GET' && p === '/api/warehouses') return send(res, 200, await listWarehouses(db));
      if (m === 'POST' && p === '/api/warehouses') return send(res, 201, { id: await addWarehouse(db, await readBody(req)) });
      if (m === 'GET' && p === '/api/stock-valuation') return send(res, 200, await stockValuation(db));
      if (m === 'GET' && p === '/api/journal') return send(res, 200, await listEntries(db, { limit: +q.get('limit') || 50, before: +q.get('before') || undefined }));
      if (m === 'POST' && p === '/api/journal') return send(res, 201, await postEntry(db, await readBody(req)));
      const je = p.match(/^\/api\/journal\/(\d+)(\/reverse)?$/);
      if (je && m === 'GET') { const e = await getEntry(db, +je[1]); return e ? send(res, 200, e) : send(res, 404, { error: 'not found' }); }
      if (je && je[2] && m === 'POST') { const b = await readBody(req); return send(res, 201, await reverseEntry(db, +je[1], b.date, b.memo)); }
      if (m === 'GET' && p === '/api/reports/trial-balance') return send(res, 200, await trialBalance(db, { to: q.get('to'), branchId: num(q.get('branch')) }));
      if (m === 'GET' && p === '/api/reports/pnl') return send(res, 200, await profitAndLoss(db, { from: q.get('from'), to: q.get('to'), branchId: num(q.get('branch')) }));
      if (m === 'GET' && p === '/api/sync/state') return send(res, 200, { configured: !!src, state: await db.all('SELECT * FROM sync_state'), customers: (await db.get('SELECT COUNT(*) n FROM customers')).n });
      if (m === 'POST' && p === '/api/sync/tillpoint') {
        if (!src) return send(res, 400, { error: 'Tillpoint source not configured (TILLPOINT_URL, TILLPOINT_API_KEY)' });
        return send(res, 200, await syncAll(db, src));
      }
      send(res, 404, { error: 'not found' });
    } catch (e) { send(res, 400, { error: e.message }); }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const db = await openDb(process.env.DATABASE_URL || 'file:ledgerline.db', process.env.DATABASE_AUTH_TOKEN);
  await seedCoa(db);
  if (!process.env.API_KEY) console.warn('API_KEY is not set: the API is open. Set it before exposing this service.');
  const app = createApp(db, { apiKey: process.env.API_KEY, tillpointUrl: process.env.TILLPOINT_URL, tillpointKey: process.env.TILLPOINT_API_KEY });
  app.listen(process.env.PORT || 3100, () => console.log('ledgerline listening on', process.env.PORT || 3100));
}
