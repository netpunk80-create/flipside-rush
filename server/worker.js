// Flipside Rush daily leaderboard: a Cloudflare Worker backed by a D1 database.
//
//   GET  /daily/:day?device=ID   today's top 50, the total, and this device's rank
//   POST /daily/:day             { device, name, score, progress, stage, duration, upright? }
//
// Scores are checked for plausibility (basic anti-cheat); each device keeps its best
// score per day. Replay verification is planned before a public launch (see README).

const DAILY_EPOCH = Date.UTC(2026, 10, 29);          // Daily #1, same as the game
const ALLOWED_ORIGINS = ['https://netpunk80-create.github.io'];
const TOP_N = 50;
const MAX_SUBMITS_PER_DAY = 40;                       // per device
const MAX_PROGRESS_PER_SECOND = 5;                    // obstacles + orbs; the game tops out near 4
// Nickname filter: matched after lower-casing, undoing common letter swaps, and removing non-letters.
const BLOCKED = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'bitch', 'whore', 'slut', 'rape', 'nazi', 'hitler',
  'dick', 'cock', 'pussy', 'penis', 'porn', 'twat', 'wank', 'retard', 'kike', 'spic', 'chink', 'tranny'];

const utcDay = () => Math.floor((Date.now() - DAILY_EPOCH) / 86400000) + 1;

function corsHeaders(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
  return ok ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } : { vary: 'origin' };
}
const reply = (data, status, origin) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...corsHeaders(origin) } });

function cleanName(raw) {
  const name = String(raw ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!/^[\p{L}\p{N} _.\-]{2,16}$/u.test(name)) return null;
  const flat = name.toLowerCase().replace(/[0]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[4@]/g, 'a')
    .replace(/[5$]/g, 's').replace(/7/g, 't').normalize('NFD').replace(/[^a-z]/g, '');
  return BLOCKED.some(w => flat.includes(w)) ? null : name;
}
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

async function standing(db, day, device) {
  const top = (await db.prepare('SELECT name, score, stage, upright, device FROM scores WHERE day = ? ORDER BY score DESC, updated ASC LIMIT ?')
    .bind(day, TOP_N).all()).results;
  const total = (await db.prepare('SELECT COUNT(*) AS n FROM scores WHERE day = ?').bind(day).first()).n;
  let me = null;
  if (device) {
    const row = await db.prepare('SELECT score, stage, upright, updated, name FROM scores WHERE day = ? AND device = ?').bind(day, device).first();
    if (row) {
      const ahead = (await db.prepare('SELECT COUNT(*) AS n FROM scores WHERE day = ? AND (score > ? OR (score = ? AND updated < ?))')
        .bind(day, row.score, row.score, row.updated).first()).n;
      me = { rank: ahead + 1, score: row.score, stage: row.stage, upright: !!row.upright, name: row.name };
    }
  }
  // Devices are never sent back; each row only says whether it is the asking device.
  return { day, total, top: top.map((r, i) => ({ rank: i + 1, name: r.name, score: r.score, stage: r.stage, upright: !!r.upright, me: !!device && r.device === device })), me };
}

async function submit(request, env, day, origin) {
  const text = await request.text();
  if (text.length > 1000) return reply({ error: 'too large' }, 413, origin);
  let b; try { b = JSON.parse(text); } catch { return reply({ error: 'bad json' }, 400, origin); }
  const name = cleanName(b.name);
  if (!name) return reply({ error: 'name', message: 'Use 2-16 letters, numbers, spaces, . _ or -, and keep it friendly.' }, 400, origin);
  const { device, score, progress, stage, duration } = b;
  // Played upright (portrait) the whole run: harder, shown with a badge. Optional for older clients.
  if (b.upright !== undefined && typeof b.upright !== 'boolean') return reply({ error: 'fields' }, 400, origin);
  const upright = b.upright === true ? 1 : 0;
  if (typeof device !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(device)) return reply({ error: 'device' }, 400, origin);
  if (!isInt(score, 1, 100000) || !isInt(progress, 1, 20000) || !isInt(stage, 1, 500) || typeof duration !== 'number' || !(duration >= 3 && duration <= 14400))
    return reply({ error: 'fields' }, 400, origin);
  // Plausibility: near misses pay at most 3 per obstacle, progress is limited by time, and the stage must match progress.
  const expected = Math.floor(progress / 40) + 1;
  if (score < progress || score > 3 * progress || progress > MAX_PROGRESS_PER_SECOND * duration + 10 || stage < expected - 1 || stage > expected)
    return reply({ error: 'implausible' }, 422, origin);
  const prev = await env.DB.prepare('SELECT submits FROM scores WHERE day = ? AND device = ?').bind(day, device).first();
  if (prev && prev.submits >= MAX_SUBMITS_PER_DAY) return reply({ error: 'limit', message: 'Daily submission limit reached.' }, 429, origin);
  await env.DB.prepare(`INSERT INTO scores (day, device, name, score, stage, progress, upright, submits, updated) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT(day, device) DO UPDATE SET name = excluded.name, submits = submits + 1,
      score    = CASE WHEN excluded.score > score THEN excluded.score    ELSE score    END,
      stage    = CASE WHEN excluded.score > score THEN excluded.stage    ELSE stage    END,
      progress = CASE WHEN excluded.score > score THEN excluded.progress ELSE progress END,
      upright  = CASE WHEN excluded.score > score THEN excluded.upright  ELSE upright  END,
      updated  = CASE WHEN excluded.score > score THEN excluded.updated  ELSE updated  END`)
    .bind(day, device, name, score, stage, progress, upright, Date.now()).run();
  return reply(await standing(env.DB, day, device), 200, origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
    const url = new URL(request.url), m = url.pathname.match(/^\/daily\/(\d{1,6})$/);
    if (!m) return reply({ ok: true, service: 'Flipside Rush leaderboard' }, url.pathname === '/' ? 200 : 404, origin);
    const day = +m[1], today = utcDay();
    if (day < today - 1 || day > today + 1) return reply({ error: 'day', message: 'That daily challenge is not open.' }, 400, origin);
    try {
      if (request.method === 'GET') {
        const device = url.searchParams.get('device');
        return reply(await standing(env.DB, day, device && /^[A-Za-z0-9_-]{16,64}$/.test(device) ? device : null), 200, origin);
      }
      if (request.method === 'POST') return await submit(request, env, day, origin);
      return reply({ error: 'method' }, 405, origin);
    } catch (e) {
      return reply({ error: 'server' }, 500, origin);
    }
  },
};
