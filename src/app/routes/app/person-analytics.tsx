import { Head } from '@/components/seo';
import { PersonAnalyticsDashboard } from '@/features/dashboard/components/person-analytics-dashboard';

const PersonAnalyticsRoute = () => {
  return (
    <>
      <Head title="Person Analytics" />
      <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-4">
        <div className="flex shrink-0 flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Person Analytics
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live person occupancy, capacity status, footfall trends, and crowd
            density heatmaps.
          </p>
        </div>
        <PersonAnalyticsDashboard />
      </div>
    </>
  );
};

export default PersonAnalyticsRoute;
