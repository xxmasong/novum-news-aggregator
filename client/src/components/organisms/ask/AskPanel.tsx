import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import { useHistory, useLocation } from 'react-router-dom';
import qs from 'qs';
import AskForm from '@/components/molecules/ask/AskForm';
import AskChips from '@/components/molecules/ask/AskChips';
import AskAnswer from '@/components/molecules/ask/AskAnswer';
import AskSources from '@/components/molecules/ask/AskSources';
import Skeleton from '@/components/atoms/Skeleton';
import useAsk from '@/hooks/useAsk';
import { stories } from '@/services/StoryService';
import { fonts, themedPalette } from '@/styles/themes';
import { AskError } from '@/types/ask';

const ERRORS: Record<AskError, string> = {
  rate: 'That was a lot of questions in a minute. Wait a moment, then try again.',
  invalid: 'Ask a question between 3 and 300 characters.',
  network: 'Novum could not be reached. Check the connection and try again.',
};

export const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const clip = (text: string, max = 64) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 30 ? cut.lastIndexOf(' ') : max)}…`;
};

/** Ask the news: question box, cited answer, follow-ups and sources. */
function AskPanel() {
  const history = useHistory();
  const location = useLocation();
  const q = useMemo(() => {
    const parsed = qs.parse(location.search, { ignoreQueryPrefix: true }) as { q?: string };
    return typeof parsed.q === 'string' ? parsed.q.trim().slice(0, 300) : '';
  }, [location.search]);
  const { data, error, loading, retry } = useAsk(q);
  const [active, setActive] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<{ id: string; seq: number } | null>(null);
  const [suggested, setSuggested] = useState<{ label: string; q: string }[]>([]);
  const status = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    stories().then((res) => {
      if (!live || !res) return;
      setSuggested(
        res.data.slice(0, 5).map((s) => ({ label: clip(s.title), q: `What happened with ${s.title.replace(/[.?!]+$/, '')}?` })),
      );
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    setActive(null);
    setHighlight(null);
  }, [q]);

  const onAsk = useCallback(
    (next: string) => {
      if (next === q) retry();
      else history.push(`/ask?${qs.stringify({ q: next })}`);
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    },
    [history, q, retry],
  );

  const onCite = useCallback((id: string) => {
    setActive(id);
    setHighlight((prev) => ({ id, seq: (prev?.seq || 0) + 1 }));
  }, []);

  const answered = !!data && data.answer.sentences.length > 0;

  return (
    <Block>
      <h1>Ask the news</h1>
      <p className="lede">Answers come only from Novum's articles of the last three days, and every line shows its source.</p>
      <AskForm initial={q} busy={loading} onAsk={onAsk} />

      {!q && <AskChips label="Try a top story" items={suggested} onPick={onAsk} />}

      <div ref={status} aria-live="polite" aria-busy={loading}>
        {loading && (
          <Loading>
            <span>Reading Novum's recent articles…</span>
            <Skeleton width="96%" />
            <Skeleton width="88%" />
            <Skeleton width="62%" />
          </Loading>
        )}

        {!loading && error && (
          <Notice role="alert">
            <p>{ERRORS[error]}</p>
            {error !== 'invalid' && (
              <button type="button" onClick={retry}>Try again</button>
            )}
          </Notice>
        )}

        {!loading && data && (
          <>
            {answered ? (
              <AskAnswer sentences={data.answer.sentences} sources={data.sources} active={active} onCite={onCite} />
            ) : (
              <Notice>
                <p>{data.note || "Novum's recent articles don't cover that."}</p>
              </Notice>
            )}
            <AskChips
              label="Ask next"
              items={data.followups.map((f) => ({ label: f, q: f }))}
              onPick={onAsk}
            />
            <AskSources
              title={answered ? 'Sources' : 'Closest articles'}
              sources={data.sources}
              highlight={highlight}
            />
          </>
        )}
      </div>
    </Block>
  );
}

const Block = styled.main`
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  padding: 32px 28px 48px;
  > h1,
  > .lede,
  > form,
  > section:first-of-type {
    max-width: 760px;
  }
  h1 {
    margin: 0 0 6px;
    font-size: clamp(2.125rem, 1.4rem + 3vw, 3.25rem);
    line-height: 0.98;
    letter-spacing: -0.03em;
  }
  .lede {
    margin: 0 0 20px;
    color: ${themedPalette.mute};
    font-size: 15px;
  }
  @media (max-width: 520px) {
    padding: 16px 16px 40px;
  }
`;

const Loading = styled.div`
  display: grid;
  gap: 10px;
  max-width: 760px;
  margin-top: 24px;
  padding: 22px;
  border-radius: 16px;
  background: ${themedPalette.soft};
  span {
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
  }
`;

const Notice = styled.div`
  max-width: 760px;
  margin-top: 24px;
  padding: 18px 22px;
  border-radius: 16px;
  background: ${themedPalette.soft};
  p {
    margin: 0;
    font: 500 17px/1.5 ${fonts.serif};
  }
  button {
    min-height: 44px;
    margin-top: 12px;
    padding: 0 18px;
    border: 1px solid ${themedPalette.ink};
    border-radius: 12px;
    background: transparent;
    color: ${themedPalette.ink};
    font: 600 15px/1 ${fonts.sans};
    cursor: pointer;
  }
`;

export default AskPanel;
