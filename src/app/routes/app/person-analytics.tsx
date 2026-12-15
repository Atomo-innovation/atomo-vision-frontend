import { Head } from '@/components/seo';
import { PersonAnalyticsPage } from '@/features/dashboard/components/person-analytics-page';

const PersonAnalyticsRoute = () => {
  return (
    <>
      <Head title="Person Analytics" />
      <PersonAnalyticsPage />
    </>
  );
};

export default PersonAnalyticsRoute;
