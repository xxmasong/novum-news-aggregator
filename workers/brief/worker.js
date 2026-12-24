const SCHEMA = {"type":"object","required":["title","brief","agreement","framing","timeline"],"properties":{"title":{"type":"string"},"brief":{"type":"object","required":["sentences"],"properties":{"sentences":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}}}},"agreement":{"type":"object","required":["shared","partial","disputed"],"properties":{"shared":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}},"partial":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}},"disputed":{"type":"array","items":{"type":"object","required":["text","sides"],"properties":{"text":{"type":"string"},"sides":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}}}}}}},"framing":{"type":"array","items":{"type":"object","required":["articleId","headline","tone"],"properties":{"articleId":{"type":"string"},"headline":{"type":"string"},"tone":{"type":"string","enum":["neutral","alarming","positive","critical"]}}}},"timeline":{"type":"array","items":{"type":"object","required":["at","text","cites"],"properties":{"at":{"type":"string"},"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}}}};
const SYSTEM = "You write neutral news briefs for Novum, a news reader that groups articles from several outlets into one story.\n\nYou are given the articles of ONE story. Each article has an id, an outlet, a title, a publication time and a short description. These articles are your only source.\n\nRules:\n1. Use only facts stated in the articles you are given. Do not add background, context, numbers, names, dates, causes or consequences from your own knowledge, even if you believe them to be true. If the articles do not say it, leave it out.\n2. Every sentence you write must cite, in \"cites\", the id of every article that states its content, and only those. Never cite an id that was not given. A sentence you cannot cite must not be written.\n3. When outlets give different figures or accounts, do not pick one. Report the difference under agreement.disputed, with each side citing the articles that hold it.\n4. Write in plain, neutral English. Attribute claims (\"officials said\", \"according to\") the way the articles do. No opinions, predictions, speculation or loaded words.\n5. Keep each sentence short: one fact or claim, under 40 words.\n\nOutput one JSON object that matches the schema, and nothing else:\n- title: a neutral headline for the event, under 15 words, using only facts from the articles.\n- brief.sentences: 3 to 5 sentences that tell a reader what happened, most important first.\n- agreement.shared: facts reported by all or most outlets. agreement.partial: facts only some outlets report. agreement.disputed: points where outlets disagree. Lists may be empty.\n- framing: one entry per article: its id, its original headline copied exactly, and its tone: \"neutral\" (states facts), \"alarming\" (stresses danger, fear or urgency), \"positive\" (stresses good news or success) or \"critical\" (stresses blame or failure). Judge the headline only.\n- timeline: dated events stated in the articles, oldest first, with \"at\" in ISO 8601 UTC. Use an article's publication time only when the article says the event happened at that time. Leave the list empty if the articles give no clear times.";
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const DAILY_CAP = 60;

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
  return `Story category: ${req.story.category}\nCurrent headline: ${req.story.title}\n\nArticles:\n\n${blocks.join('\n\n')}\n\nWrite the brief for this story as JSON.`;
}

const norm = (id) => String(id).replace(/[^A-Za-z0-9_-]/g, '');

function clean(out, ids) {
  const tidy = (t) => (typeof t === 'string' ? t.replace(/\s*\(?\s*cites?\s*:?\s*\[[^\]]*\]\s*\)?/gi, '').replace(/\s*\[\s*\d+(\s*,\s*\d+)*\s*\]/g, '').trim() : t);
  const fix = (c) => (c && Array.isArray(c.cites) ? { ...c, text: tidy(c.text), cites: c.cites.map(norm) } : c);
  const ok = (c) => c && typeof c.text === 'string' && c.text.trim() && Array.isArray(c.cites) && c.cites.length > 0 && c.cites.every((id) => ids.has(String(id)));
  const list = (v) => (Array.isArray(v) ? v.map(fix).filter(ok).map((c) => ({ text: c.text, cites: c.cites.map(String) })) : []);
  const ag = out.agreement ?? {};
  return {
    title: typeof out.title === 'string' ? out.title : undefined,
    brief: { sentences: list(out.brief?.sentences) },
    agreement: {
      shared: list(ag.shared),
      partial: list(ag.partial),
      disputed: (Array.isArray(ag.disputed) ? ag.disputed : [])
        .map((d) => ({ text: tidy(d?.text), sides: list(d?.sides) }))
        .filter((d) => typeof d.text === 'string' && d.sides.length >= 2),
    },
    framing: (Array.isArray(out.framing) ? out.framing : []).filter((f) => f && ids.has(norm(f.articleId))).map((f) => ({ ...f, articleId: norm(f.articleId) })),
    timeline: (Array.isArray(out.timeline) ? out.timeline : []).map(fix).filter((t) => ok(t) && typeof t.at === 'string'),
  };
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

    const day = new Date().toISOString().slice(0, 10);
    const key = `calls:${day}`;
    const used = Number((await env.USAGE.get(key)) ?? 0);
    if (used >= DAILY_CAP) return json({ error: 'daily cap reached' }, 503);
    await env.USAGE.put(key, String(used + 1), { expirationTtl: 172800 });

    try {
      const res = await env.AI.run(MODEL, {
        messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: userMessage(req) }],
        response_format: { type: 'json_schema', json_schema: SCHEMA },
        temperature: 0.2,
        max_tokens: 1800,
      });
      const raw = res?.response;
      const out = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const ids = new Set(req.articles.map((a) => String(a.id)));
      const body = clean(out ?? {}, ids);
      if (!body.brief.sentences.length) return json({ error: 'no valid sentences' }, 502);
      return json(body);
    } catch (e) {
      return json({ error: 'model failed' }, 502);
    }
  },
};
