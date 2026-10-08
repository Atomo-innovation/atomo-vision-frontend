import { Head } from '@/components/seo';
import { MainDashboard } from '@/features/dashboard/components/main-dashboard';

const DashboardRoute = () => {
  return (
    <>
      <Head title="Dashboard" />
      <MainDashboard />
    </>
  );
};

export default DashboardRoute;
