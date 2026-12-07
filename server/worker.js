// Flipside Rush daily leaderboard: a Cloudflare Worker backed by a D1 database.
//
//   GET  /daily/:day?device=ID   today's top 50, the total, and this device's rank
//   POST /daily/:day             { device, name, score, progress, stage, duration, upright? }
//   POST /feedback               { device, name?, rating?, text?, context } from the in-game form
//   GET  /feedback               private viewer page; GET /feedback/list needs the FEEDBACK_KEY secret
//   POST /feedback/manage        { id, action: archive | restore | delete }, also needs the FEEDBACK_KEY secret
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

// ----- Player feedback -----
const MAX_FEEDBACK_PER_DAY = 20;                      // per device, rolling 24 hours
async function sendFeedback(request, env, origin) {
  const text = await request.text();
  if (text.length > 6000) return reply({ error: 'too large', message: 'That note is too long.' }, 413, origin);
  let b; try { b = JSON.parse(text); } catch { return reply({ error: 'bad json' }, 400, origin); }
  const { device, rating } = b;
  if (typeof device !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(device)) return reply({ error: 'device' }, 400, origin);
  if (rating !== null && rating !== undefined && !isInt(rating, 1, 5)) return reply({ error: 'fields' }, 400, origin);
  const note = typeof b.text === 'string' ? b.text.normalize('NFC').trim().slice(0, 1000) : '';
  if (!note && !rating) return reply({ error: 'empty', message: 'Pick a face or write a few words first.' }, 400, origin);
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 16) : '';
  const context = JSON.stringify(b.context && typeof b.context === 'object' ? b.context : {}).slice(0, 2000);
  const recent = (await env.DB.prepare('SELECT COUNT(*) AS n FROM feedback WHERE device = ? AND created > ?').bind(device, Date.now() - 86400000).first()).n;
  if (recent >= MAX_FEEDBACK_PER_DAY) return reply({ error: 'limit', message: 'Thanks for all the feedback! You can send more tomorrow.' }, 429, origin);
  await env.DB.prepare('INSERT INTO feedback (created, device, name, rating, text, context) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(Date.now(), device, name, rating || null, note, context).run();
  return reply({ ok: true }, 200, origin);
}
// Constant-time comparison so the key can't be guessed from response times.
function sameKey(given, key) {
  if (!key || typeof given !== 'string' || given.length !== key.length) return false;
  let d = 0; for (let i = 0; i < key.length; i++) d |= given.charCodeAt(i) ^ key.charCodeAt(i);
  return d === 0;
}
const ownerHeaders = { 'content-type': 'application/json', 'cache-control': 'no-store' };
const ownerReply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: ownerHeaders });
// Returns an error response unless the request carries the FEEDBACK_KEY secret.
function checkOwner(request, env) {
  if (!env.FEEDBACK_KEY) return ownerReply({ error: 'The FEEDBACK_KEY secret is not set.' }, 503);
  const given = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  return sameKey(given, env.FEEDBACK_KEY) ? null : ownerReply({ error: 'Wrong key.' }, 401);
}
async function listFeedback(request, env) {
  const denied = checkOwner(request, env); if (denied) return denied;
  const rows = (await env.DB.prepare('SELECT id, created, name, rating, text, context, archived FROM feedback ORDER BY id DESC LIMIT 500').all()).results;
  return ownerReply({ rows });
}
// Archive hides a note from the inbox, restore brings it back, delete removes it for good.
async function manageFeedback(request, env) {
  const denied = checkOwner(request, env); if (denied) return denied;
  let b; try { b = JSON.parse(await request.text()); } catch { return ownerReply({ error: 'bad json' }, 400); }
  if (!Number.isInteger(b.id) || b.id < 1) return ownerReply({ error: 'id' }, 400);
  const sql = { archive: 'UPDATE feedback SET archived = 1 WHERE id = ?', restore: 'UPDATE feedback SET archived = 0 WHERE id = ?',
    delete: 'DELETE FROM feedback WHERE id = ?' }[b.action];
  if (!sql) return ownerReply({ error: 'action' }, 400);
  const res = await env.DB.prepare(sql).bind(b.id).run();
  return ownerReply({ ok: true, changed: res.meta?.changes ?? 0 });
}
const VIEWER = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Flipside Rush feedback</title><style>
[hidden]{display:none!important}body{margin:0;background:#0a1020;color:#e6f3fa;font:15px/1.45 system-ui,sans-serif}main{max-width:820px;margin:0 auto;padding:22px 16px 60px}
h1{font-size:22px;margin:0 0 4px}#sum{color:#9fb6c8;margin:0 0 16px}form{display:flex;gap:8px;margin:14px 0}
input,select,button{font:inherit;padding:9px 12px;border-radius:9px;border:1px solid #5fe3ff55;background:#111a2e;color:inherit}button{background:#5fe3ff;color:#06121e;font-weight:700;cursor:pointer}
input{flex:1}.bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 14px}.bar label{color:#9fb6c8;font-size:13px}
article{background:#111a2e;border:1px solid #ffffff14;border-radius:12px;padding:12px 14px;margin:0 0 10px}
.top{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.face{font-size:22px}.when{color:#9fb6c8;font-size:13px}.who{font-weight:700}
.text{white-space:pre-wrap;margin:6px 0;overflow-wrap:anywhere}.text:empty{display:none}.ctx{color:#8fa8be;font-size:12.5px}
details{margin-top:4px}summary{cursor:pointer;color:#8fa8be;font-size:12px}pre{white-space:pre-wrap;font-size:12px;color:#b9cbda;overflow-wrap:anywhere}
#err{color:#ff9aa5}.acts{display:flex;gap:8px;justify-content:flex-end;margin-top:8px}.acts button{padding:6px 11px;font-size:13px;background:#1b2740;color:#cfe9f5;border-color:#ffffff25}
.acts button.danger{background:#3a1620;color:#ffb3bd;border-color:#ff7b8a66}.acts button:disabled{opacity:.5;cursor:default}
.tabs{display:flex;gap:6px}.tabs button{background:#1b2740;color:#cfe9f5;border-color:#ffffff25}.tabs button[aria-pressed="true"]{background:#5fe3ff;color:#06121e}</style></head><body><main>
<h1>Flipside Rush feedback</h1><p id="sum">Enter your feedback key to read what players sent.</p>
<form id="f"><input id="k" type="password" autocomplete="current-password" placeholder="Feedback key" aria-label="Feedback key"><button>Show</button></form>
<p id="err" role="alert"></p>
<div class="bar" hidden id="bar"><div class="tabs"><button type="button" id="tab-inbox" aria-pressed="true">Inbox</button><button type="button" id="tab-arch" aria-pressed="false">Archived</button></div><label>Show <select id="filt"><option value="">all</option><option value="text">with a comment</option><option value="low">low ratings (1-2)</option><option value="high">high ratings (4-5)</option></select></label><button type="button" id="out" style="background:#1b2740;color:#cfe9f5;border-color:#ffffff25;margin-left:auto">Forget key</button></div>
<div id="list"></div>
<script>
const $=id=>document.getElementById(id),FACES=['','\\u{1F623}','\\u{1F641}','\\u{1F610}','\\u{1F642}','\\u{1F604}'];let rows=[],view='inbox';
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function describe(c){const r=c.run,bits=[];if(r)bits.push('Stage '+r.stage+' ('+r.world+')','score '+r.score,r.end==='crushed'?'crushed':'hit '+(r.hit||'something'),r.daily?'Daily #'+r.daily:r.practice?'practice':'',r.upright?'played upright':'');
 bits.push(c.device==='touch'?'phone/tablet held '+(c.upright?'upright':'sideways'):c.device?'computer':'',c.from?'sent from the '+c.from:'');return bits.filter(Boolean).join(' \\u00b7 ');}
function render(){const f=$('filt').value,list=$('list');list.replaceChildren();
 const inView=rows.filter(r=>!!r.archived===(view==='arch')),arch=rows.length-rows.filter(r=>!r.archived).length;
 const shown=inView.filter(r=>!f||(f==='text'?r.text:f==='low'?r.rating&&r.rating<=2:r.rating>=4));
 const rated=inView.filter(r=>r.rating),avg=rated.length?(rated.reduce((a,r)=>a+r.rating,0)/rated.length).toFixed(1):'-';
 $('tab-inbox').textContent='Inbox ('+(rows.length-arch)+')';$('tab-arch').textContent='Archived ('+arch+')';
 $('tab-inbox').setAttribute('aria-pressed',String(view==='inbox'));$('tab-arch').setAttribute('aria-pressed',String(view==='arch'));
 $('sum').textContent=inView.length+(inView.length===1?' note':' notes')+' \\u00b7 average rating '+avg+(rated.length?' from '+rated.length:'')+(shown.length!==inView.length?' \\u00b7 showing '+shown.length:'');
 if(!shown.length)list.append(el('p','ctx',view==='arch'?'Nothing archived.':'Inbox is empty.'));
 for(const r of shown){let c={};try{c=JSON.parse(r.context)}catch(e){}const a=el('article'),top=el('div','top');
  top.append(el('span','face',FACES[r.rating]||'\\u{1F4AC}'),el('span','who',r.name||'Anonymous'),el('span','when',new Date(r.created).toLocaleString()));
  const d=el('details');d.append(el('summary',null,'all details'),el('pre',null,JSON.stringify(c,null,2)));
  const acts=el('div','acts'),btn=(label,action,cls)=>{const b=el('button',cls,label);b.type='button';b.onclick=()=>act(r,action,b);acts.append(b);};
  if(view==='inbox')btn('Archive','archive');else{btn('Restore','restore');btn('Delete forever','delete','danger');}
  a.append(top,el('div','text',r.text),el('div','ctx',describe(c)),d,acts);list.append(a);}}
async function act(r,action,b){
 if(action==='delete'&&!confirm('Delete this note forever? This cannot be undone.'))return;
 b.disabled=true;$('err').textContent='';
 const res=await fetch('/feedback/manage',{method:'POST',headers:{authorization:'Bearer '+$('k').value.trim(),'content-type':'application/json'},body:JSON.stringify({id:r.id,action})}).catch(()=>null);
 if(!res||!res.ok){const data=res?await res.json().catch(()=>({})):{};$('err').textContent=data.error||'Could not reach the server.';b.disabled=false;return;}
 if(action==='delete')rows=rows.filter(x=>x.id!==r.id);else r.archived=action==='archive'?1:0;render();}
$('tab-inbox').onclick=()=>{view='inbox';render();};$('tab-arch').onclick=()=>{view='arch';render();};
async function load(){const key=$('k').value.trim();if(!key)return;$('err').textContent='';
 const res=await fetch('/feedback/list',{headers:{authorization:'Bearer '+key}}).catch(()=>null);
 const data=res?await res.json().catch(()=>({})):{error:'Could not reach the server.'};
 if(!res||!res.ok){$('err').textContent=data.error||'Something went wrong.';return;}
 localStorage.setItem('fr_feedback_key',key);rows=data.rows;$('f').hidden=true;$('bar').hidden=false;render();}
$('f').onsubmit=e=>{e.preventDefault();load();};$('filt').onchange=render;
$('out').onclick=()=>{localStorage.removeItem('fr_feedback_key');location.reload();};
const saved=localStorage.getItem('fr_feedback_key');if(saved){$('k').value=saved;load();}
</script></main></body></html>`;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
    const url = new URL(request.url);
    try {
      if (url.pathname === '/feedback' && request.method === 'POST') return await sendFeedback(request, env, origin);
      if (url.pathname === '/feedback' && request.method === 'GET') return new Response(VIEWER, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
        'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'", 'referrer-policy': 'no-referrer' } });
      if (url.pathname === '/feedback/list' && request.method === 'GET') return await listFeedback(request, env);
      if (url.pathname === '/feedback/manage' && request.method === 'POST') return await manageFeedback(request, env);
    } catch (e) {
      return reply({ error: 'server' }, 500, origin);
    }
    const m = url.pathname.match(/^\/daily\/(\d{1,6})$/);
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
