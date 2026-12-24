const SCHEMA = {"type":"object","required":["title","brief","agreement","framing","timeline"],"properties":{"title":{"type":"string"},"brief":{"type":"object","required":["sentences"],"properties":{"sentences":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}}}},"agreement":{"type":"object","required":["shared","partial","disputed"],"properties":{"shared":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}},"partial":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}},"disputed":{"type":"array","items":{"type":"object","required":["text","sides"],"properties":{"text":{"type":"string"},"sides":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}}}}}}},"framing":{"type":"array","items":{"type":"object","required":["articleId","headline","tone"],"properties":{"articleId":{"type":"string"},"headline":{"type":"string"},"tone":{"type":"string","enum":["neutral","alarming","positive","critical"]}}}},"timeline":{"type":"array","items":{"type":"object","required":["at","text","cites"],"properties":{"at":{"type":"string"},"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}}}};
const SYSTEM = "You write neutral news briefs for Novum, a news reader that groups articles from several outlets into one story.\n\nYou are given the articles of ONE story. Each article has an id, an outlet, a title, a publication time and a short description. These articles are your only source.\n\nRules:\n1. Use only facts stated in the articles you are given. Do not add background, context, numbers, names, dates, causes or consequences from your own knowledge, even if you believe them to be true. If the articles do not say it, leave it out.\n2. Every sentence you write must cite, in \"cites\", the id of every article that states its content, and only those. Never cite an id that was not given. A sentence you cannot cite must not be written.\n3. When outlets give different figures or accounts, do not pick one. Report the difference under agreement.disputed, with each side citing the articles that hold it.\n4. Write in plain, neutral English. Attribute claims (\"officials said\", \"according to\") the way the articles do. No opinions, predictions, speculation or loaded words.\n5. Keep each sentence short: one fact or claim, under 40 words.\n\nOutput one JSON object that matches the schema, and nothing else:\n- title: a neutral headline for the event, under 15 words, using only facts from the articles.\n- brief.sentences: 3 to 5 sentences that tell a reader what happened, most important first.\n- agreement.shared: facts reported by all or most outlets. agreement.partial: facts only some outlets report. agreement.disputed: points where outlets disagree. Lists may be empty.\n- framing: one entry per article: its id, its original headline copied exactly, and its tone: \"neutral\" (states facts), \"alarming\" (stresses danger, fear or urgency), \"positive\" (stresses good news or success) or \"critical\" (stresses blame or failure). Judge the headline only.\n- timeline: dated events stated in the articles, oldest first, with \"at\" in ISO 8601 UTC. Use an article's publication time only when the article says the event happened at that time. Leave the list empty if the articles give no clear times.";
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const FALLBACK = '@cf/meta/llama-3.1-8b-instruct-fast';
const DAILY_CAP = 60;
const BUDGET_MS = 40000; // the server waits 45 s

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([a, b].map((v) => crypto.subtle.digest('SHA-256', enc.encode(v))));
  return crypto.subtle.timingSafeEqual(x, y);
}

function userMessage(req) {
  const blocks = req.articles.map((a) =>
    `[id: ${a.id}]\nOutlet: ${a.outlet}\nPublished: ${a.publishedAt}\nTitle: ${a.title}\nDescription: ${a.description ?? '(none)'}`,
  );
  const list = req.articles.map((a) => `"${a.id}"`).join(', ');
  return `Story category: ${req.story.category}\nCurrent headline: ${req.story.title}\n\nArticles:\n\n${blocks.join('\n\n')}\n\nValid article ids: ${list}. Put ids only in "cites" arrays, as plain strings such as "${req.articles[0].id}", never inside "text".\n\nWrite the brief for this story as JSON.`;
}

// Close a JSON text cut off mid-way: keep everything up to the last complete value, then close what is open.
function salvage(text) {
  const start = text.indexOf('{');
  if (start < 0) return null;
  const s = text.slice(start);
  const stack = [];
  let inStr = false, esc = false, cut = -1, cutStack = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') stack.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') {
      stack.pop();
      if (!stack.length) return JSON.parse(s.slice(0, i + 1));
      cut = i + 1; cutStack = stack.slice();
    }
  }
  if (cut < 0) return null;
  return JSON.parse(s.slice(0, cut) + cutStack.reverse().join(''));
}

function parse(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string') return null;
  const t = raw.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(t); } catch { return salvage(t); }
}

const CITE_IN_TEXT = /\s*\(?\s*\bcit(?:es?|ations?)\b\s*:?\s*\[([^\]]*)\]\s*\)?/gi;

function clean(out, ids) {
  // "231", 231, ">231", "[231]", "id:231", "231, 240" all become ids from the request; anything else is dropped.
  const idsOf = (v) => {
    const found = [];
    for (const tok of String(v ?? '').split(/[^A-Za-z0-9_-]+/)) {
      const id = ids.has(tok) ? tok : ids.has(tok.replace(/^id[-_]?/i, '')) ? tok.replace(/^id[-_]?/i, '') : null;
      if (id && !found.includes(id)) found.push(id);
    }
    return found;
  };
  const tidy = (t) => (typeof t === 'string'
    ? t.replace(CITE_IN_TEXT, '').replace(/\s*\[\s*\d+(\s*,\s*\d+)*\s*\]/g, '').replace(/\s+\bcites?\s*:?\s*$/i, '').replace(/\s+([.,;:])/g, '$1').trim()
    : '');
  const cited = (c) => {
    if (!c || typeof c !== 'object') return null;
    const text = typeof c.text === 'string' ? c.text : '';
    const cites = [];
    const add = (id) => { if (!cites.includes(id)) cites.push(id); };
    (Array.isArray(c.cites) ? c.cites : [c.cites]).forEach((v) => idsOf(v).forEach(add));
    if (!cites.length) for (const m of text.matchAll(CITE_IN_TEXT)) idsOf(m[1]).forEach(add);
    const clean = tidy(text).slice(0, 600);
    return clean && cites.length ? { text: clean, cites } : null;
  };
  const list = (v, max = 12) => (Array.isArray(v) ? v.map(cited).filter(Boolean).slice(0, max) : []);
  const ag = out.agreement && typeof out.agreement === 'object' ? out.agreement : {};
  const seen = new Set();
  return {
    title: typeof out.title === 'string' && out.title.trim() ? tidy(out.title).slice(0, 200) : undefined,
    brief: { sentences: list(out.brief?.sentences ?? out.sentences, 8) },
    agreement: {
      shared: list(ag.shared),
      partial: list(ag.partial),
      disputed: (Array.isArray(ag.disputed) ? ag.disputed : [])
        .map((d) => ({ text: tidy(d?.text), sides: list(d?.sides) }))
        .filter((d) => d.text && d.sides.length >= 2)
        .slice(0, 12),
    },
    framing: (Array.isArray(out.framing) ? out.framing : [])
      .map((f) => ({ articleId: idsOf(f?.articleId)[0], headline: typeof f?.headline === 'string' ? f.headline.trim() : '', tone: f?.tone }))
      .filter((f) => f.articleId && f.headline && ['neutral', 'alarming', 'positive', 'critical'].includes(f.tone) && !seen.has(f.articleId) && seen.add(f.articleId)),
    timeline: (Array.isArray(out.timeline) ? out.timeline : [])
      .map((t) => (typeof t?.at === 'string' && /^\d{4}-\d{2}-\d{2}/.test(t.at) ? (cited(t) ? { at: t.at, ...cited(t) } : null) : null))
      .filter(Boolean)
      .slice(0, 12),
  };
}

async function attempt(env, model, req, ids, temperature, maxTokens) {
  let res;
  try {
    res = await env.AI.run(model, {
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: userMessage(req) }],
      response_format: { type: 'json_schema', json_schema: SCHEMA },
      temperature,
      max_tokens: maxTokens,
    });
  } catch (e) {
    return { reason: 'ai: ' + String(e?.message ?? e).slice(0, 200) };
  }
  const truncated = (res?.usage?.completion_tokens ?? 0) >= maxTokens;
  let out;
  try { out = parse(res?.response); } catch { out = null; }
  if (!out) return { reason: truncated ? 'truncated' : 'bad json', truncated };
  const body = clean(out, ids);
  if (!body.brief.sentences.length) return { reason: truncated ? 'truncated' : 'no valid sentences', truncated };
  return { body };
}

async function count(env, key) {
  const used = Number((await env.USAGE.get(key)) ?? 0);
  if (used >= DAILY_CAP) return false;
  await env.USAGE.put(key, String(used + 1), { expirationTtl: 172800 });
  return true;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') return json({ ok: true });
    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    const auth = request.headers.get('authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!env.NOVUM_AI_SECRET || !(await sameSecret(token, env.NOVUM_AI_SECRET))) return json({ error: 'unauthorized' }, 401);

    let req;
    try { req = await request.json(); } catch { return json({ error: 'bad json' }, 400); }
    if (!req?.story || !Array.isArray(req.articles) || req.articles.length < 2) return json({ error: 'bad request' }, 400);
    req.articles = req.articles.slice(0, 12);
    const ids = new Set(req.articles.map((a) => String(a.id)));

    // One count per request; the fallback model is a second, separate call and counts once more. Retries of the main model do not.
    const key = `calls:${new Date().toISOString().slice(0, 10)}`;
    if (!(await count(env, key))) return json({ error: 'daily cap reached' }, 503);

    const t0 = Date.now();
    const done = (body, model) => json({ ...body, meta: { model, ms: Date.now() - t0 } });
    let maxTokens = 2400;
    let r = await attempt(env, MODEL, req, ids, 0.2, maxTokens);
    if (r.body) return done(r.body, MODEL);
    const reasons = [r.reason];

    if (Date.now() - t0 < BUDGET_MS / 2) {
      if (r.truncated) maxTokens = 3600;
      r = await attempt(env, MODEL, req, ids, 0, maxTokens);
      if (r.body) return done(r.body, MODEL);
      reasons.push(r.reason);
    }

    if (Date.now() - t0 < BUDGET_MS - 8000 && (await count(env, key))) {
      r = await attempt(env, FALLBACK, req, ids, 0.1, 3000);
      if (r.body) return done(r.body, FALLBACK);
      reasons.push(r.reason);
    }

    console.log(JSON.stringify({ story: req.story.id, failed: reasons }));
    return json({ error: 'model failed' }, 502);
  },
};
