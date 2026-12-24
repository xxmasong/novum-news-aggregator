import styled from 'styled-components';
import { Link } from 'react-router-dom';
import MainResponsive from '@/components/atoms/MainResponsive';
import useAuth from '@/hooks/useAuth';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';

function Footer() {
  const { user } = useAuth();

  return (
    <FooterContainer>
      <Row>
        <span>
          <b>Novum</b> · a project by{' '}
          <a href="https://xenitsystems.com" target="_blank" rel="noopener noreferrer">
            <b>Xen IT Systems</b>
          </a>
        </span>
        <nav aria-label="Footer">
          <Link to="/">Feed</Link>
          <Link to="/category/top">Categories</Link>
          <Link to="/search">Search</Link>
          <Link to="/saved">Saved</Link>
          <Link to="/status">Status</Link>
          <Link to="/quality">How Novum checks its briefs</Link>
          {user && <Link to="/account">Settings</Link>}
        </nav>
      </Row>
    </FooterContainer>
  );
};

const FooterContainer = styled.footer`
  border-top: 1px solid ${themedPalette.line};
  background: ${themedPalette.paper};
  font-size: 13px;
  color: ${themedPalette.mute};
`;

const Row = styled(MainResponsive)`
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  justify-content: space-between;
  align-items: center;
  padding-top: 20px;
  padding-bottom: 20px;
  b {
    color: ${themedPalette.ink};
    font-weight: 700;
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin: 0 -8px;
  }
  nav a {
    min-height: 44px;
    display: flex;
    align-items: center;
    padding: 0 8px;
    color: ${themedPalette.ink2};
    font-weight: 600;
  }
  ${media.phone} {
    padding-top: 16px;
    padding-bottom: 16px;
  }
`;

export default Footer;
