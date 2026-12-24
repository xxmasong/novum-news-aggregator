import StoryViewer from '@/components/organisms/story/StoryViewer';
import PageTemplate from '@/components/templates/PageTemplate';

export type StoryPageProps = {
  match: { params: { id: string } };
};

function StoryPage({ match }: StoryPageProps) {
  const id = decodeURIComponent(match.params.id);

  return (
    <PageTemplate>
      <StoryViewer id={id} />
    </PageTemplate>
  );
}

export default StoryPage;
