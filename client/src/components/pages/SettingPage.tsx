import styled from 'styled-components';
import PageTemplate from '@/components/templates/PageTemplate';
import SettingRowsContainer from '@/components/organisms/setting/SettingRowsContainer';
import media from '@/styles/media';
import { themedPalette } from '@/styles/themes';
import SettingUserProfileContainer from '../organisms/setting/SettingUserProfileContainer';

export type SettingPageProps = {};

function SettingPage(props: SettingPageProps) {
  return (
    <SettingTemplate>
      <main>
        <h1>Settings</h1>
        <p className="lede">Your name, password, country and the categories in your feed.</p>
        <SettingUserProfileContainer />
        <SettingRowsContainer />
      </main>
    </SettingTemplate>
  );
}

export const SettingTemplate = styled(PageTemplate)`
  main {
    width: 100%;
    max-width: 824px;
    margin: 0 auto;
    padding: 32px 28px 64px;
    ${media.phone} {
      padding: 16px 16px 48px;
    }
  }
  h1 {
    margin: 0 0 6px;
    font-size: 48px;
    letter-spacing: -0.03em;
    ${media.phone} {
      font-size: 34px;
    }
  }
  .lede {
    margin: 0 0 20px;
    padding-bottom: 16px;
    border-bottom: 2px solid ${themedPalette.ink};
    color: ${themedPalette.mute};
    font-size: 15px;
  }
`;

export default SettingPage;
