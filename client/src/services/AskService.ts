import { post } from './ApiService';
import { AskError, AskResponse } from '@/types/ask';

const mainRoute = '/api/news/ask';

export const ASK_MIN = 3;
export const ASK_MAX = 300;

export class AskFailure extends Error {
  constructor(public kind: AskError) {
    super(kind);
  }
}

/** Asks Novum a question. Throws AskFailure on a failed request. */
export const ask = async (q: string): Promise<AskResponse> => {
  let response;
  try {
    response = await post(mainRoute, { q });
  } catch (e: any) {
    const status = e?.response?.status;
    throw new AskFailure(status === 429 ? 'rate' : status === 422 ? 'invalid' : 'network');
  }
  const body = response?.data;
  if (!body || !Array.isArray(body.answer?.sentences) || !Array.isArray(body.sources)) {
    throw new AskFailure('network');
  }
  const ids = new Set<string>(body.sources.map((s: any) => String(s.id)));
  return {
    answer: {
      sentences: body.answer.sentences
        .map((s: any) => ({ text: String(s.text || ''), cites: (s.cites || []).map(String).filter((id: string) => ids.has(id)) }))
        .filter((s: any) => s.text && s.cites.length),
    },
    sources: body.sources,
    followups: Array.isArray(body.followups) ? body.followups.filter((f: any) => typeof f === 'string') : [],
    note: typeof body.note === 'string' ? body.note : null,
    meta: body.meta || { ms: 0, model: null, cached: false },
  };
};
