const SCHEMA = {"type":"object","required":["title","brief","agreement","framing","timeline"],"properties":{"title":{"type":"string"},"brief":{"type":"object","required":["sentences"],"properties":{"sentences":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}}}},"agreement":{"type":"object","required":["shared","partial","disputed"],"properties":{"shared":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}},"partial":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}},"disputed":{"type":"array","items":{"type":"object","required":["text","sides"],"properties":{"text":{"type":"string"},"sides":{"type":"array","items":{"type":"object","required":["text","cites"],"properties":{"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}}}}}}},"framing":{"type":"array","items":{"type":"object","required":["articleId","headline","tone"],"properties":{"articleId":{"type":"string"},"headline":{"type":"string"},"tone":{"type":"string","enum":["neutral","alarming","positive","critical"]}}}},"timeline":{"type":"array","items":{"type":"object","required":["at","text","cites"],"properties":{"at":{"type":"string"},"text":{"type":"string"},"cites":{"type":"array","items":{"type":"string"}}}}}}};
const FORECAST_SCHEMA = { type: 'object', required: ['forecasts'], properties: { forecasts: { type: 'array', maxItems: 2, items: { type: 'object', required: ['question', 'rule', 'deadline', 'probability', 'area', 'cites'], properties: { question: { type: 'string' }, rule: { type: 'string' }, deadline: { type: 'string' }, probability: { type: 'number' }, area: { type: 'string', enum: ['prices', 'money', 'markets', 'weather', 'jobs', 'events'] }, cites: { type: 'array', items: { type: 'string' } }, range_low: { type: 'number' }, range_high: { type: 'number' }, unit: { type: 'string' }, action: { type: 'string' } } } } } };
const FORECAST_SYSTEM = "You are a careful forecaster for Novum, a news reader. From ONE news story, write 1 or 2 forecasts about what happens next as a result of it.\n\nEach forecast:\n- question: a yes/no question ending in \"?\" about a specific, observable event that later news will report, for example a government decision, an official figure, a price change, a company announcement, a vote or a deal. Name who and what.\n- deadline: an ISO date between 1 and 30 days after today. Pick the date by which the question will clearly be settled.\n- rule: one sentence saying exactly what news counts as YES. Anything else by the deadline is NO.\n- probability: your honest chance of YES between 0.05 and 0.95. Use base rates: things that need new decisions in a short time are usually less likely than people think.\n- area: prices (costs of goods, fuel, food, energy bills), money (inflation, interest rates, currencies, taxes, trade deals and tariffs), markets (named companies, industries, stock indexes), weather (storms, heat, floods, and travel disruption caused by weather), jobs (hiring, layoffs, wages, strikes, unemployment figures), or events (conflicts, ceasefires, diplomacy, sanctions, elections, government decisions, disasters, public safety). Pick the area of the outcome being asked about.\n- cites: the ids of the articles the forecast is based on.\n- action: one short, practical step an ordinary reader or small business could take now, or \"\" if none. Never tell anyone to buy or sell investments and never give price targets.\n\nExample for a story \"Country X raises fuel tax from next month\" (today 2026-03-01):\n{\"forecasts\":[{\"question\":\"Will the national fuel price board announce a pump price increase of at least 1 peso per litre by 2026-03-15?\",\"deadline\":\"2026-03-15\",\"rule\":\"YES if an official announcement of a pump price increase of 1 peso per litre or more is reported by 2026-03-15.\",\"probability\":0.7,\"area\":\"prices\",\"cites\":[\"12\",\"40\"],\"action\":\"Fill up before the change if you drive daily.\"}]}\n\nReturn {\"forecasts\":[]} ONLY for stories with no economic, policy, market, price, weather or job consequence at all, such as celebrity gossip or sports results. Output one JSON object and nothing else.";
const RESOLVE_SYSTEM = "You settle a forecast using ONLY the given articles.\n\nReturn outcome \"yes\" only if an article clearly reports that the rule was met on or before the deadline. Return outcome \"no\" only if an article clearly reports the outcome did not happen by the deadline, or reports a state that rules it out. Otherwise return \"unknown\". Cite the article ids that show the outcome; cites must be non-empty for yes or no. Write note as one plain sentence explaining the outcome, under 200 characters. Output one JSON object and nothing else.";
const RESOLVE_SCHEMA = { type: 'object', required: ['outcome', 'cites', 'note'], properties: { outcome: { type: 'string', enum: ['yes', 'no', 'unknown'] }, cites: { type: 'array', items: { type: 'string' } }, note: { type: 'string' } } };
const AFFECTED_SYSTEM = "Decide how the SUBJECT is affected by the events in the given articles ONLY.\n\nSet level to \"high\" when the effect is direct and material: its prices, supply, sales, operations or rules change; \"moderate\" for a likely indirect effect; \"low\" for a small or distant effect; \"none\" when the articles show no link; or \"unclear\" when the articles mention it but the effect is not stated.\n\nWrite summary as one plain sentence under 160 characters. Write 1 to 4 short cause→effect steps from the event to the subject; every step must cite the article ids that state it. Never add facts that are not in the articles. Write watch as one thing to watch next under 100 characters, or \"\". Never advise buying or selling and never give price targets. Output one JSON object and nothing else.";
const AFFECTED_SCHEMA = { type: 'object', required: ['level', 'summary', 'steps', 'watch'], properties: { level: { type: 'string', enum: ['none', 'low', 'moderate', 'high', 'unclear'] }, summary: { type: 'string' }, steps: { type: 'array', maxItems: 4, items: { type: 'object', required: ['text', 'cites'], properties: { text: { type: 'string' }, cites: { type: 'array', items: { type: 'string' } } } } }, watch: { type: 'string' } } };
const SYSTEM_V1 = "You write neutral news briefs for Novum, a news reader that groups articles from several outlets into one story.\n\nYou are given the articles of ONE story. Each article has an id, an outlet, a title, a publication time and a short description. These articles are your only source.\n\nRules:\n1. Use only facts stated in the articles you are given. Do not add background, context, numbers, names, dates, causes or consequences from your own knowledge, even if you believe them to be true. If the articles do not say it, leave it out.\n2. Every sentence you write must cite, in \"cites\", the id of every article that states its content, and only those. Never cite an id that was not given. A sentence you cannot cite must not be written.\n3. When outlets give different figures or accounts, do not pick one. Report the difference under agreement.disputed, with each side citing the articles that hold it.\n4. Write in plain, neutral English. Attribute claims (\"officials said\", \"according to\") the way the articles do. No opinions, predictions, speculation or loaded words.\n5. Keep each sentence short: one fact or claim, under 40 words.\n\nOutput one JSON object that matches the schema, and nothing else:\n- title: a neutral headline for the event, under 15 words, using only facts from the articles.\n- brief.sentences: 3 to 5 sentences that tell a reader what happened, most important first.\n- agreement.shared: facts reported by all or most outlets. agreement.partial: facts only some outlets report. agreement.disputed: points where outlets disagree. Lists may be empty.\n- framing: one entry per article: its id, its original headline copied exactly, and its tone: \"neutral\" (states facts), \"alarming\" (stresses danger, fear or urgency), \"positive\" (stresses good news or success) or \"critical\" (stresses blame or failure). Judge the headline only.\n- timeline: dated events stated in the articles, oldest first, with \"at\" in ISO 8601 UTC. Use an article's publication time only when the article says the event happened at that time. Leave the list empty if the articles give no clear times.";
const SYSTEM_V2 = "You write neutral news briefs for Novum, a news reader that groups articles from several outlets into one story.\n\nYou are given the articles of ONE story. Each article has an id, an outlet, a title, a publication time and a short description. These articles are your only source.\n\nRules:\n1. Use only facts stated in the articles you are given. Do not add background, context, numbers, names, dates, causes or consequences from your own knowledge, even if you believe them to be true. If the articles do not say it, leave it out.\n2. Every sentence you write must cite, in \"cites\", the id of every article that states its content, and only those. Never cite an id that was not given. A sentence you cannot cite must not be written.\n3. When outlets give different figures or accounts, do not pick one. Report the difference under agreement.disputed, with each side citing the articles that hold it.\n4. Write in plain, neutral English. Attribute claims (\"officials said\", \"according to\") the way the articles do. No opinions, predictions, speculation or loaded words.\n5. Keep each sentence short: one fact or claim, under 40 words.\n\nOutput one JSON object that matches the schema, and nothing else:\n- title: a neutral headline for the event, under 15 words, using only facts from the articles.\n- brief.sentences: 3 to 5 sentences that tell a reader what happened, most important first.\n- agreement.shared: every fact that TWO OR MORE of the articles state. Cite all the articles that state it, so each shared fact has at least two ids. When two or more headlines describe the same event, that event is a shared fact. With two or more articles there is almost always at least one shared fact; give 1 to 4.\n- agreement.partial: facts that only ONE article states, citing that one id.\n- agreement.disputed: compare every number, date, name and account across the articles. Where articles give different values for the same thing (for example \"at least 14 killed\" in one and \"at least 19 killed\" in another), add one entry: text is the point in a few words (\"Number of people killed\"), and sides holds one entry per version, each citing the articles that give it. Values that mean the same (\"6 months\" and \"six months\", \"20-year\" and \"two-decade\") are not disputes. Leave the list empty if nothing differs.\n- framing: one entry per article: its id, its original headline copied exactly, and its tone: \"neutral\" (states facts), \"alarming\" (stresses danger, fear or urgency), \"positive\" (stresses good news or success) or \"critical\" (stresses blame or failure). Judge the headline only.\n- timeline: dated events stated in the articles, oldest first, with \"at\" in ISO 8601 UTC. Use an article's publication time only when the article says the event happened at that time. Leave the list empty if the articles give no clear times.";
const PROMPTS = { 1: SYSTEM_V1, 2: SYSTEM_V2 };
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const FALLBACK = '@cf/meta/llama-3.1-8b-instruct-fast';
const DAILY_CAP = 60;
const EVAL_CAP = 150; // eval runs (brief + judge requests) have their own daily counter
// Workers AI neurons per million tokens (input, output), from the Workers AI price list.
const NEURONS = { [MODEL]: [26668, 204805], [FALLBACK]: [4119, 34868] };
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

function forecastUserMessage(req) {
  const blocks = req.story.articles.map((a) =>
    `[id: ${a.id}]\nOutlet: ${a.outlet}\nTitle: ${a.title}\nDescription: ${a.description ?? '(none)'}`,
  );
  const list = req.story.articles.map((a) => `"${a.id}"`).join(', ');
  return `Today: ${req.today}\nCurrent headline: ${req.story.title}\n\nArticles:\n\n${blocks.join('\n\n')}\n\nValid article ids: ${list}. Put only these ids in "cites" arrays.\n\nWrite forecasts for this story as JSON.`;
}

function resolveUserMessage(req) {
  const blocks = req.articles.map((a) =>
    `[id: ${a.id}]\nOutlet: ${a.outlet}\nPublished: ${a.publishedAt}\nTitle: ${a.title}\nDescription: ${a.description ?? '(none)'}`,
  );
  const list = req.articles.map((a) => `"${a.id}"`).join(', ');
  return `Forecast question: ${req.forecast.question}\nResolution rule: ${req.forecast.rule}\nDeadline: ${req.forecast.deadline}\n\nArticles:\n\n${blocks.join('\n\n')}\n\nValid article ids: ${list}. Put only these ids in "cites".\n\nSettle this forecast as JSON.`;
}

function affectedUserMessage(req) {
  const blocks = req.articles.map((a) =>
    `[id: ${a.id}]\nOutlet: ${a.outlet}\nPublished: ${a.publishedAt}\nTitle: ${a.title}\nDescription: ${a.description ?? '(none)'}`,
  );
  const list = req.articles.map((a) => `"${a.id}"`).join(', ');
  return `SUBJECT: ${req.subject}\n\nArticles:\n\n${blocks.join('\n\n')}\n\nValid article ids: ${list}. Put only these ids in "cites" arrays.\n\nAssess how the subject is affected as JSON.`;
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

function idsFrom(value, ids) {
  const found = [];
  for (const tok of String(value ?? '').split(/[^A-Za-z0-9_-]+/)) {
    const plain = tok.replace(/^id[-_]?/i, '');
    const id = ids.has(tok) ? tok : ids.has(plain) ? plain : null;
    if (id && !found.includes(id)) found.push(id);
  }
  return found;
}

function clean(out, ids, stats = {}, rebucket = true) {
  // "231", 231, ">231", "[231]", "id:231", "231, 240" all become ids from the request; anything else is dropped.
  const idsOf = (v) => idsFrom(v, ids);
  const tidy = (t) => (typeof t === 'string'
    ? t.replace(CITE_IN_TEXT, '').replace(/\s*\[\s*\d+(\s*,\s*\d+)*\s*\]/g, '').replace(/\s+\bcites?\s*:?\s*$/i, '').replace(/\s+([.,;:])/g, '$1').trim()
    : '');
  const cited = (c) => {
    if (!c || typeof c !== 'object') return null;
    const text = typeof c.text === 'string' ? c.text : '';
    const cites = [];
    const add = (id) => { if (!cites.includes(id)) cites.push(id); };
    (Array.isArray(c.cites) ? c.cites : [c.cites]).forEach((v) => {
      const found = idsOf(v);
      // Raw citation validity for evals: how many cite values the model wrote, and how many name a real article.
      if (v !== undefined && v !== null) { stats.citesSeen = (stats.citesSeen ?? 0) + 1; if (found.length) stats.citesValid = (stats.citesValid ?? 0) + 1; }
      found.forEach(add);
    });
    if (!cites.length) for (const m of text.matchAll(CITE_IN_TEXT)) idsOf(m[1]).forEach(add);
    const clean = tidy(text).slice(0, 600);
    return clean && cites.length ? { text: clean, cites } : null;
  };
  const list = (v, max = 12) => (Array.isArray(v) ? v.map(cited).filter(Boolean).slice(0, max) : []);
  const ag = out.agreement && typeof out.agreement === 'object' ? out.agreement : {};
  const seen = new Set();
  const sentences = list(out.brief?.sentences ?? out.sentences, 8);
  // Prompt 1 is kept as it shipped (no re-bucketing) so before/after evals can be re-run.
  const agreement = rebucket ? shareOut(list(ag.shared), list(ag.partial), sentences, stats) : { shared: list(ag.shared), partial: list(ag.partial) };
  return {
    title: typeof out.title === 'string' && out.title.trim() ? tidy(out.title).slice(0, 200) : undefined,
    brief: { sentences },
    agreement: {
      ...agreement,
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

function cleanForecast(out, ids) {
  return {
    forecasts: (Array.isArray(out?.forecasts) ? out.forecasts : []).map((item) => {
      const forecast = {
        question: item?.question,
        rule: item?.rule,
        deadline: item?.deadline,
        probability: item?.probability,
        area: item?.area,
        cites: [],
      };
      for (const value of Array.isArray(item?.cites) ? item.cites : [item?.cites]) {
        for (const id of idsFrom(value, ids)) {
          if (!forecast.cites.includes(id)) forecast.cites.push(id);
        }
      }
      for (const key of ['range_low', 'range_high', 'unit', 'action']) {
        if (item?.[key] !== undefined) forecast[key] = item[key];
      }
      return forecast;
    }).slice(0, 2),
  };
}

function cleanResolution(out, ids) {
  let outcome = ['yes', 'no', 'unknown'].includes(out?.outcome) ? out.outcome : 'unknown';
  const cites = [];
  for (const value of Array.isArray(out?.cites) ? out.cites : [out?.cites]) {
    for (const id of idsFrom(value, ids)) {
      if (!cites.includes(id)) cites.push(id);
    }
  }
  if ((outcome === 'yes' || outcome === 'no') && !cites.length) outcome = 'unknown';
  const note = typeof out?.note === 'string' ? out.note.trim().slice(0, 200) : '';
  return { outcome, cites, note };
}

function cleanAffected(out, ids) {
  let level = ['none', 'low', 'moderate', 'high', 'unclear'].includes(out?.level) ? out.level : 'unclear';
  const steps = (Array.isArray(out?.steps) ? out.steps : []).map((item) => {
    const cites = [];
    for (const value of Array.isArray(item?.cites) ? item.cites : [item?.cites]) {
      for (const id of idsFrom(value, ids)) {
        if (!cites.includes(id)) cites.push(id);
      }
    }
    const text = typeof item?.text === 'string' ? item.text.trim() : '';
    return text && cites.length ? { text, cites } : null;
  }).filter(Boolean).slice(0, 4);
  if (!steps.length && !['none', 'unclear'].includes(level)) level = 'unclear';
  const summary = typeof out?.summary === 'string' ? out.summary.trim().slice(0, 160) : '';
  const watch = typeof out?.watch === 'string' ? out.watch.trim().slice(0, 100) : '';
  return { level, summary, steps, watch };
}

const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Shared means two or more outlets (each article in a request is a different outlet), partial means one.
// Items the model put in the wrong list are moved; if shared is still empty, brief sentences that cite
// two or more articles are copied into it, since they already claim that those outlets state them.
function shareOut(shared, partial, sentences, stats) {
  const out = { shared: [], partial: [] };
  const seen = new Set();
  const put = (item, from) => {
    const key = norm(item.text);
    if (seen.has(key)) return;
    seen.add(key);
    const to = item.cites.length >= 2 ? 'shared' : 'partial';
    if (to !== from) stats.moved = (stats.moved ?? 0) + 1;
    out[to].push(item);
  };
  shared.forEach((i) => put(i, 'shared'));
  partial.forEach((i) => put(i, 'partial'));
  stats.modelShared = out.shared.length;
  if (!out.shared.length) {
    for (const s of sentences) {
      if (s.cites.length >= 2 && !seen.has(norm(s.text))) {
        seen.add(norm(s.text));
        out.shared.push(s);
        stats.promoted = (stats.promoted ?? 0) + 1;
      }
    }
  }
  out.shared = out.shared.slice(0, 12);
  out.partial = out.partial.slice(0, 12);
  return out;
}

const addUsage = (usage, model, res) => {
  const p = res?.usage?.prompt_tokens ?? 0, c = res?.usage?.completion_tokens ?? 0;
  const [pi, po] = NEURONS[model] ?? [0, 0];
  usage.promptTokens += p;
  usage.completionTokens += c;
  usage.neurons += (p * pi + c * po) / 1e6;
};

async function attempt(env, model, req, ids, temperature, maxTokens, ctx) {
  let res;
  try {
    res = await env.AI.run(model, {
      messages: [{ role: 'system', content: ctx.system }, { role: 'user', content: (ctx.userMessage ?? userMessage)(req) }],
      response_format: { type: 'json_schema', json_schema: ctx.schema ?? SCHEMA },
      temperature,
      max_tokens: maxTokens,
    });
  } catch (e) {
    return { reason: 'ai: ' + String(e?.message ?? e).slice(0, 200) };
  }
  ctx.attempts++;
  addUsage(ctx.usage, model, res);
  const truncated = (res?.usage?.completion_tokens ?? 0) >= maxTokens;
  let out;
  try { out = parse(res?.response); } catch { out = null; }
  if (!out) return { reason: truncated ? 'truncated' : 'bad json', truncated };
  ctx.stats = {};
  const body = ctx.clean ? ctx.clean(out, ids, ctx.stats) : clean(out, ids, ctx.stats, ctx.prompt >= 2);
  if (ctx.accept ? !ctx.accept(body) : !body.brief.sentences.length) return { reason: truncated ? 'truncated' : 'no valid output', truncated };
  return { body };
}

async function count(env, key, cap = DAILY_CAP) {
  const used = Number((await env.USAGE.get(key)) ?? 0);
  if (used >= cap) return false;
  await env.USAGE.put(key, String(used + 1), { expirationTtl: 172800 });
  return true;
}

async function forecast(env, req) {
  if (!req?.story || typeof req.story.title !== 'string' || !Array.isArray(req.story.articles)
      || req.story.articles.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(req.today ?? '')) {
    return json({ error: 'bad request' }, 400);
  }
  req.story.articles = req.story.articles.slice(0, 12);
  const ids = new Set(req.story.articles.map((a) => String(a.id)));
  const key = `forecast:${new Date().toISOString().slice(0, 10)}`;
  if (!(await count(env, key, 30))) return json({ error: 'daily cap reached' }, 503);

  const t0 = Date.now();
  const ctx = {
    system: FORECAST_SYSTEM,
    schema: FORECAST_SCHEMA,
    userMessage: forecastUserMessage,
    clean: cleanForecast,
    accept: (body) => Array.isArray(body?.forecasts),
    attempts: 0,
    usage: { promptTokens: 0, completionTokens: 0, neurons: 0 },
    stats: {},
  };
  const done = (body, model) => json({ ...body, meta: { model, ms: Date.now() - t0 } });
  let r = await attempt(env, MODEL, req, ids, 0.2, 1200, ctx);
  if (r.body) return done(r.body, MODEL);
  const reasons = [r.reason];

  if (Date.now() - t0 < BUDGET_MS / 2) {
    r = await attempt(env, MODEL, req, ids, 0, 1800, ctx);
    if (r.body) return done(r.body, MODEL);
    reasons.push(r.reason);
  }
  if (Date.now() - t0 < BUDGET_MS - 8000 && (await count(env, key, 30))) {
    r = await attempt(env, FALLBACK, req, ids, 0.1, 1600, ctx);
    if (r.body) return done(r.body, FALLBACK);
    reasons.push(r.reason);
  }

  console.log(JSON.stringify({ story: req.story.id ?? null, forecastFailed: reasons }));
  return json({ error: 'model failed', meta: { ms: Date.now() - t0 } }, 502);
}

async function resolve(env, req) {
  if (!req?.forecast || typeof req.forecast.question !== 'string' || typeof req.forecast.rule !== 'string'
      || !/^\d{4}-\d{2}-\d{2}$/.test(req.forecast.deadline ?? '') || !Array.isArray(req.articles)
      || req.articles.length < 1) {
    return json({ error: 'bad request' }, 400);
  }
  req.articles = req.articles.slice(0, 12);
  const ids = new Set(req.articles.map((a) => String(a.id)));
  const key = `resolve:${new Date().toISOString().slice(0, 10)}`;
  if (!(await count(env, key, 40))) return json({ error: 'daily cap reached' }, 503);

  const t0 = Date.now();
  const ctx = {
    system: RESOLVE_SYSTEM,
    schema: RESOLVE_SCHEMA,
    userMessage: resolveUserMessage,
    clean: cleanResolution,
    accept: (body) => ['yes', 'no', 'unknown'].includes(body?.outcome),
    attempts: 0,
    usage: { promptTokens: 0, completionTokens: 0, neurons: 0 },
    stats: {},
  };
  const done = (body, model) => json({ ...body, meta: { model, ms: Date.now() - t0 } });
  let r = await attempt(env, MODEL, req, ids, 0.2, 400, ctx);
  if (r.body) return done(r.body, MODEL);
  const reasons = [r.reason];

  if (Date.now() - t0 < BUDGET_MS / 2) {
    r = await attempt(env, MODEL, req, ids, 0, 600, ctx);
    if (r.body) return done(r.body, MODEL);
    reasons.push(r.reason);
  }
  if (Date.now() - t0 < BUDGET_MS - 8000 && (await count(env, key, 40))) {
    r = await attempt(env, FALLBACK, req, ids, 0.1, 500, ctx);
    if (r.body) return done(r.body, FALLBACK);
    reasons.push(r.reason);
  }

  console.log(JSON.stringify({ forecast: req.forecast.question, resolveFailed: reasons }));
  return json({ error: 'model failed', meta: { ms: Date.now() - t0 } }, 502);
}

async function affected(env, req) {
  const subject = typeof req?.subject === 'string' ? req.subject.trim() : '';
  if (subject.length < 2 || subject.length > 60 || !Array.isArray(req?.articles) || req.articles.length < 1) {
    return json({ error: 'bad request' }, 400);
  }
  req.subject = subject;
  req.articles = req.articles.slice(0, 12);
  const ids = new Set(req.articles.map((a) => String(a.id)));
  const key = `affected:${new Date().toISOString().slice(0, 10)}`;
  if (!(await count(env, key, 60))) return json({ error: 'daily cap reached' }, 503);

  const t0 = Date.now();
  const ctx = {
    system: AFFECTED_SYSTEM,
    schema: AFFECTED_SCHEMA,
    userMessage: affectedUserMessage,
    clean: cleanAffected,
    accept: (body) => ['none', 'low', 'moderate', 'high', 'unclear'].includes(body?.level),
    attempts: 0,
    usage: { promptTokens: 0, completionTokens: 0, neurons: 0 },
    stats: {},
  };
  const done = (body, model) => json({ ...body, meta: { model, ms: Date.now() - t0 } });
  let r = await attempt(env, MODEL, req, ids, 0.2, 400, ctx);
  if (r.body) return done(r.body, MODEL);
  const reasons = [r.reason];

  if (Date.now() - t0 < BUDGET_MS / 2) {
    r = await attempt(env, MODEL, req, ids, 0, 600, ctx);
    if (r.body) return done(r.body, MODEL);
    reasons.push(r.reason);
  }
  if (Date.now() - t0 < BUDGET_MS - 8000 && (await count(env, key, 60))) {
    r = await attempt(env, FALLBACK, req, ids, 0.1, 500, ctx);
    if (r.body) return done(r.body, FALLBACK);
    reasons.push(r.reason);
  }

  console.log(JSON.stringify({ subject: req.subject, affectedFailed: reasons }));
  return json({ error: 'model failed', meta: { ms: Date.now() - t0 } }, 502);
}

const JUDGE_SYSTEM = "You are a fact checker. You get one CLAIM and the SOURCES it cites. Decide only from the sources, never from your own knowledge.\n\nFirst list in \"missing\" each detail of the claim (a name, number, date, place, action or cause) that the sources do not state, or \"none\". Rewording and synonyms count as stated. Then give \"label\":\n- \"supported\": every detail of the claim is stated in the sources.\n- \"partial\": the main point is stated, but one or more details are missing or differ.\n- \"unsupported\": the main point is not stated in the sources, or the sources contradict it.\n\nOutput one JSON object and nothing else.";
const JUDGE_SCHEMA = { type: 'object', required: ['missing', 'label'], properties: { missing: { type: 'string' }, label: { type: 'string', enum: ['supported', 'partial', 'unsupported'] } } };
const LABELS = ['supported', 'partial', 'unsupported'];

// Labels each claim against only the sources it cites. Body: { items: [{ id, text, sources: [{ outlet, title, description }] }] }.
async function judge(env, req) {
  const items = Array.isArray(req?.items) ? req.items.slice(0, 16) : [];
  if (!items.length) return json({ error: 'bad request' }, 400);
  const usage = { promptTokens: 0, completionTokens: 0, neurons: 0 };
  const t0 = Date.now();
  const results = await Promise.all(items.map(async (item) => {
    const sources = (Array.isArray(item?.sources) ? item.sources : []).slice(0, 12)
      .map((s, i) => `Source ${i + 1} (${s?.outlet ?? 'unknown'})\nTitle: ${s?.title ?? ''}\nText: ${s?.description ?? '(none)'}`);
    if (typeof item?.text !== 'string' || !item.text.trim() || !sources.length) return { id: item?.id ?? null, label: null, error: 'bad item' };
    try {
      const res = await env.AI.run(FALLBACK, {
        messages: [{ role: 'system', content: JUDGE_SYSTEM }, { role: 'user', content: `SOURCES:\n\n${sources.join('\n\n')}\n\nCLAIM: ${item.text.slice(0, 600)}` }],
        response_format: { type: 'json_schema', json_schema: JUDGE_SCHEMA },
        temperature: 0,
        max_tokens: 160,
      });
      addUsage(usage, FALLBACK, res);
      const out = parse(res?.response);
      const label = LABELS.includes(out?.label) ? out.label : null;
      return { id: item.id ?? null, label, missing: typeof out?.missing === 'string' ? out.missing.slice(0, 300) : null };
    } catch (e) {
      return { id: item.id ?? null, label: null, error: String(e?.message ?? e).slice(0, 200) };
    }
  }));
  return json({ results, meta: { model: FALLBACK, ms: Date.now() - t0, usage: { ...usage, neurons: Math.round(usage.neurons * 10) / 10 } } });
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
    const day = new Date().toISOString().slice(0, 10);
    if (url.pathname === '/forecast') return forecast(env, req);
    if (url.pathname === '/resolve') return resolve(env, req);
    if (url.pathname === '/affected') return affected(env, req);
    if (url.pathname === '/judge') {
      if (!(await count(env, `eval:${day}`, EVAL_CAP))) return json({ error: 'eval cap reached' }, 503);
      return judge(env, req);
    }
    if (!req?.story || !Array.isArray(req.articles) || req.articles.length < 2) return json({ error: 'bad request' }, 400);
    req.articles = req.articles.slice(0, 12);
    const ids = new Set(req.articles.map((a) => String(a.id)));

    // One count per request; the fallback model is a second, separate call and counts once more. Retries of the main model do not.
    // Eval runs (req.eval) use their own counter so they never eat into the live cap.
    const key = req.eval ? `eval:${day}` : `calls:${day}`;
    const cap = req.eval ? EVAL_CAP : DAILY_CAP;
    if (!(await count(env, key, cap))) return json({ error: 'daily cap reached' }, 503);
    const prompt = PROMPTS[req.prompt] ? Number(req.prompt) : 2;
    const ctx = { prompt, system: PROMPTS[prompt], attempts: 0, usage: { promptTokens: 0, completionTokens: 0, neurons: 0 }, stats: {} };

    const t0 = Date.now();
    const done = (body, model) => json({
      ...body,
      meta: { model, ms: Date.now() - t0, prompt, attempts: ctx.attempts, usage: { ...ctx.usage, neurons: Math.round(ctx.usage.neurons * 10) / 10 }, agreement: ctx.stats },
    });
    let maxTokens = 2400;
    let r = await attempt(env, MODEL, req, ids, 0.2, maxTokens, ctx);
    if (r.body) return done(r.body, MODEL);
    const reasons = [r.reason];

    if (Date.now() - t0 < BUDGET_MS / 2) {
      if (r.truncated) maxTokens = 3600;
      r = await attempt(env, MODEL, req, ids, 0, maxTokens, ctx);
      if (r.body) return done(r.body, MODEL);
      reasons.push(r.reason);
    }

    if (Date.now() - t0 < BUDGET_MS - 8000 && (await count(env, key, cap))) {
      r = await attempt(env, FALLBACK, req, ids, 0.1, 3000, ctx);
      if (r.body) return done(r.body, FALLBACK);
      reasons.push(r.reason);
    }

    console.log(JSON.stringify({ story: req.story.id, failed: reasons }));
    return json({ error: 'model failed', meta: { ms: Date.now() - t0, prompt, attempts: ctx.attempts, usage: ctx.usage } }, 502);
  },
};
