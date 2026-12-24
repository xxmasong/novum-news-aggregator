import styled from 'styled-components';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import useNews from '@/hooks/useNews';
import { outletName, plainText } from '@/lib/stories';

// The free news tier sends this in place of the article body.
const PLACEHOLDER = /only available in (paid|professional|corporate) plans/i;

function ArticleContent () {
  const { article } = useNews();
  if (!article) return null;

  const description = plainText(article.description);
  const content = plainText(article.content);
  const paragraphs = [description, PLACEHOLDER.test(content) ? '' : content]
    .filter((text, i, all) => text && all.indexOf(text) === i);
  const author = article.creator?.filter(Boolean).join(', ');
  const outlet = outletName(article.source_id);

  return (
    <ArticleContentBlock>
      {paragraphs.length ? (
        paragraphs.map((text, i) => <p key={i}>{text}</p>)
      ) : (
        <p className="none">{outlet || 'The outlet'} did not share a summary of this article.</p>
      )}
      <SubInfo>
        {author && (
          <span>
            By <b>{author}</b>
          </span>
        )}
        {article.link && (
          <External href={article.link} target="_blank" rel="noopener noreferrer">
            Read the full article{outlet ? ` at ${outlet}` : ''}
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="sr-only"> (opens in a new tab)</span>
          </External>
        )}
      </SubInfo>
    </ArticleContentBlock>
  );
}

const ArticleContentBlock = styled.div`
  margin-top: 24px;
  max-width: 68ch;
  p {
    margin: 0 0 16px;
    font: 400 19px/1.65 ${fonts.serif};
    color: ${themedPalette.ink};
    overflow-wrap: anywhere;
  }
  .none {
    color: ${themedPalette.mute};
    font-family: ${fonts.sans};
    font-size: 15px;
  }
  ${media.phone} {
    p {
      font-size: 17px;
    }
  }
`;

const SubInfo = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid ${themedPalette.line};
  font-size: 14px;
  color: ${themedPalette.mute};
  b {
    color: ${themedPalette.ink};
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
`;

const External = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 18px;
  border-radius: 12px;
  background: ${themedPalette.ink};
  color: ${themedPalette.paper};
  font-weight: 600;
  font-size: 15px;
  &:hover,
  &:visited,
  &:focus {
    color: ${themedPalette.paper};
  }
`;

export default ArticleContent;
