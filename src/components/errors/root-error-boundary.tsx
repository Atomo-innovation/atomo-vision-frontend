import { useRouteError } from 'react-router';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';

export const RootErrorBoundary = () => {
  const error = useRouteError() as any;

  const handleRefresh = () => {
    window.location.reload();
  };

  const handleGoBack = () => {
    window.history.back();
  };

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <div className="mb-6 rounded-full bg-red-100 p-4">
        <AlertTriangle className="h-10 w-10 text-red-600" strokeWidth={2} />
      </div>
      <h1 className="mb-2 text-2xl font-bold tracking-tight text-slate-900">
        Something went wrong
      </h1>
      <p className="mb-8 max-w-md text-sm text-slate-500">
        {error?.message ||
          'An unexpected error occurred while loading this page. This might be due to a recent update or network issue.'}
      </p>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button onClick={handleGoBack} variant="outline" className="w-full sm:w-auto">
          Go Back
        </Button>
        <Button onClick={handleRefresh} className="w-full sm:w-auto">
          Refresh Page
        </Button>
      </div>
    </div>
  );
};
