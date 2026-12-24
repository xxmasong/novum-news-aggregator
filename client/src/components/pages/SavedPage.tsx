import { useMemo, useState } from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import MainTemplate from '@/components/molecules/main/MainTemplate';
import MainResponsive from '@/components/atoms/MainResponsive';
import ArticleCardGrid from '@/components/atoms/ArticleCardGrid';
import SelectMenu from '@/components/atoms/SelectMenu';
import EmptyState from '@/components/molecules/main/EmptyState';
import AppBanners from '@/components/molecules/banner/AppBanners';
import { BannerButton } from '@/components/molecules/banner/AppBanners';
import useReader from '@/hooks/useReader';
import useHeader from '@/hooks/useHeader';
import { fromApi } from '@/lib/stories';
import { followLabel } from '@/lib/reader';
import { categoryLabel, plural } from '@/lib/labels';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';

/** Saved stories, kept on this device for offline reading. */
function SavedPage() {
  const { saved, follows, ready, syncing, toggleFollow } = useReader();
  const { onLogin } = useHeader();
  const [category, setCategory] = useState('all');

  const categories = useMemo(
    () => Array.from(new Set(saved.map((s) => s.story.category))).sort(),
    [saved],
  );
  const active = category === 'all' || categories.includes(category) ? category : 'all';
  const stories = useMemo(
    () => saved.filter((s) => active === 'all' || s.story.category === active).map((s) => fromApi(s.story)),
    [saved, active],
  );
  // Saved stories are always readable here, online or not.
  const reasons = useMemo(() => {
    const out: Record<string, string> = {};
    saved.forEach((s) => {
      out[s.id] = `Saved ${new Date(s.savedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    });
    return out;
  }, [saved]);

  return (
    <MainTemplate>
      <MainResponsive>
        <Block>
          <Head>
            <div>
              <div className="kick">Your library</div>
              <h1>Saved</h1>
              <p>
                {saved.length
                  ? `${plural(saved.length, 'story', 'stories')}, readable offline on this device${syncing ? ' and synced to your account' : ''}.`
                  : ready ? 'Stories you save are kept here and open offline.' : 'Loading…'}
              </p>
            </div>
            {categories.length > 1 && (
              <SelectMenu
                label="Show"
                value={active}
                onChange={setCategory}
                options={[{ value: 'all', label: 'All' }, ...categories.map((c) => ({ value: c, label: categoryLabel(c) }))]}
              />
            )}
          </Head>
          <AppBanners offerInstall={false} savedNote={saved.length ? 'Your saved stories open as usual.' : undefined} />
          {!syncing && (
            <Sync>
              <p>Saved stories and follows stay on this device. Sign in to sync them across devices.</p>
              <BannerButton type="button" className="ghost" onClick={onLogin}>Sign in to sync</BannerButton>
            </Sync>
          )}
          {ready && !saved.length ? (
            <EmptyState title="Nothing saved yet">
              Tap the bookmark on any story to keep it here for offline reading. <Link to="/">Go to top stories</Link>
            </EmptyState>
          ) : (
            <ArticleCardGrid stories={stories} reasons={reasons} loading={!ready} />
          )}
          {follows.length > 0 && (
            <Follows aria-label="Following">
              <h2>Following</h2>
              <ul>
                {follows.map((f) => (
                  <li key={`${f.kind}:${f.value}`}>
                    {f.kind === 'category' ? (
                      <Link to={`/category/${encodeURIComponent(f.value)}`}>{followLabel(f)}</Link>
                    ) : (
                      <Link to={`/search?q=${encodeURIComponent(f.value)}`}>{followLabel(f)}</Link>
                    )}
                    <button
                      type="button"
                      aria-label={`Unfollow ${followLabel(f)}`}
                      onClick={() => toggleFollow(f.kind, f.value)}
                    >
                      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            </Follows>
          )}
        </Block>
      </MainResponsive>
    </MainTemplate>
  );
}

const Block = styled.main`
  padding-top: 24px;
  padding-bottom: 40px;
  ${media.phone} {
    padding-top: 16px;
  }
`;

const Head = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px;
  align-items: end;
  padding-bottom: 16px;
  margin-bottom: 20px;
  border-bottom: 2px solid ${themedPalette.ink};
  .kick {
    font-size: 13px;
    font-weight: 600;
    color: ${themedPalette.mute};
  }
  h1 {
    margin: 4px 0 6px;
    font-size: 64px;
    letter-spacing: -0.03em;
  }
  p {
    margin: 0;
    color: ${themedPalette.mute};
    font-size: 15px;
  }
  ${media.phone} {
    grid-template-columns: minmax(0, 1fr);
    h1 {
      font-size: 44px;
    }
  }
`;

const Sync = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  margin-bottom: 24px;
  padding: 14px 16px;
  border-radius: 14px;
  background: ${themedPalette.soft};
  p {
    flex: 1 1 220px;
    margin: 0;
    font-size: 15px;
    color: ${themedPalette.ink};
  }
`;

const Follows = styled.section`
  margin-top: 40px;
  border-top: 2px solid ${themedPalette.ink};
  padding-top: 10px;
  h2 {
    margin: 0 0 12px;
    font-size: 26px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  li {
    display: inline-flex;
    align-items: center;
    border: 1px solid ${themedPalette.border2};
    border-radius: 12px;
    padding-left: 14px;
  }
  li a {
    font-weight: 600;
    font-size: 15px;
    min-height: 44px;
    display: flex;
    align-items: center;
  }
  li button {
    min-width: 44px;
    min-height: 44px;
    border: 0;
    background: none;
    color: ${themedPalette.mute};
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
  }
  ${media.hover} {
    li button:hover {
      color: ${themedPalette.ink};
      background: ${themedPalette.soft};
    }
  }
`;

export default SavedPage;
