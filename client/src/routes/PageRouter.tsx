import { Redirect, Route, Switch } from 'react-router-dom';
import configuredAsyncComponentLoader from '@/utils/loader';
import PageTemplate from '@/components/templates/PageTemplate';
import useOptions from '@/hooks/useOptions';
import useAuth from '@/hooks/useAuth';
import { SettingTemplate } from '@/components/pages/SettingPage';
import SearchTemplate from '@/components/templates/SearchTemplate';
import MainTemplate from '@/components/molecules/main/MainTemplate';

const HomePage = configuredAsyncComponentLoader(
  () => import('@/components/pages/HomePage'), 
  { fallback: <MainTemplate><></></MainTemplate> }
);
const CategoryPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/CategoryPage'), 
  { fallback: <MainTemplate><></></MainTemplate>  }
);
const ArticlePage = configuredAsyncComponentLoader(
  () => import('@/components/pages/ArticlePage'), 
  { fallback: <PageTemplate /> }
);
const StoryPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/StoryPage'), 
  { fallback: <PageTemplate /> }
);
const SearchPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/SearchPage'), 
  {fallback: <SearchTemplate><></></SearchTemplate>}
);
const AskPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/AskPage'),
  { fallback: <SearchTemplate><></></SearchTemplate> }
);
const AffectedPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/AffectedPage'),
  { fallback: <SearchTemplate><></></SearchTemplate> }
);
const BoardPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/BoardPage'),
  { fallback: <PageTemplate /> }
);
const DataPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/DataPage'),
  { fallback: <PageTemplate /> }
);
const SeriesPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/SeriesPage'),
  { fallback: <PageTemplate /> }
);
const SettingPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/SettingPage'), 
  { fallback: <SettingTemplate /> }
);
const SavedPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/SavedPage'),
  { fallback: <MainTemplate><></></MainTemplate> }
);
const StatusPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/StatusPage'),
  { fallback: <MainTemplate><></></MainTemplate> }
);
const QualityPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/QualityPage'), 
  { fallback: <PageTemplate /> }
);
const ForecastPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/ForecastPage'),
  { fallback: <PageTemplate /> }
);
const RecordPage = configuredAsyncComponentLoader(
  () => import('@/components/pages/RecordPage'),
  { fallback: <PageTemplate /> }
);
const NotFound = configuredAsyncComponentLoader(
  () => import('@/components/pages/NotFound'), 
  { fallback: <PageTemplate />} 
);

function PageRouter() {
  const { user } = useAuth();
  const {categories} = useOptions();
  const categoryRoutes = categories?.map(({name}) => name).join("|");

  return (
    <Switch>
      <Route path="/" component={HomePage} exact />
      <Route path={`/category/:category(top|${categoryRoutes})`} component={CategoryPage} exact />
      <Route path={`/category/*`} render={() => <Redirect to="/category/top" />}/>
      <Route path="/story/:id" component={StoryPage} exact />
      <Route path="/article/:urlTitle" component={ArticlePage} />
      <Route path={`/article/*`} render={() => <Redirect to="/" />}/>
      <Route path="/quality" component={QualityPage} exact />
      <Route path="/forecast/:id" component={ForecastPage} exact />
      <Route path="/record" component={RecordPage} exact />
      <Route path="/search" component={SearchPage} />
      <Route path="/ask" component={AskPage} exact />
      <Route path="/affected" component={AffectedPage} exact />
      <Route path="/board" component={BoardPage} exact />
      <Route path="/data" component={DataPage} exact />
      <Route path="/data/:key" component={SeriesPage} exact />
      <Route path={`/search/*`} render={() => <Redirect to="/search" />}/>
      <Route path="/saved" component={SavedPage} exact />
      <Route path="/status" component={StatusPage} exact />
      {user &&
        <>          
          <Route path="/account" component={SettingPage} />
          <Route path={`/account/*`} render={() => <Redirect to="/account" />}/>
        </>
      }
      <Route path={`/*`} render={() => <Redirect to="/" />}/>
      <Route component={NotFound} path="*" />
    </Switch>
  );
}

export default PageRouter;
