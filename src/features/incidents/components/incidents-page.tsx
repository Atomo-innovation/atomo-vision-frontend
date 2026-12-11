import React from 'react';
import { useSearchParams } from 'react-router';
import { useIncidents } from '../api/get-incidents';
import { IncidentsTable } from './incidents-table';
import PaginationUnderlineDemo from '@/components/shadcn-studio/pagination/pagination-09';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

export const IncidentsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentPage = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = 20;

  const { data, isLoading, isError, refetch } = useIncidents({ page: currentPage, pageSize });

  const totalPages = data ? Math.ceil(data.total / pageSize) : 0;

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header section */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)] transition-colors duration-150 dark:border-white/10 dark:bg-[#111724] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg">
                Incidents
              </h1>
              {data && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 shadow-sm dark:border-white/10 dark:bg-[#182030] dark:text-slate-300">
                  {data.total} Total
                </span>
              )}
            </div>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              View and manage system incidents and alerts.
            </p>
          </div>
        </div>
      </div>

      {/* Main Table Content */}
      {isLoading ? (
        <div className="space-y-4 rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] dark:border-white/10 dark:bg-[#111724]">
          <Skeleton height={40} className="w-full" />
          <Skeleton height={40} className="w-full" />
          <Skeleton height={40} className="w-full" />
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/30 dark:bg-red-900/10">
          <p className="text-sm font-medium text-red-600 dark:text-red-400">
            Failed to load incidents.
          </p>
          <Button variant="outline" className="mt-4" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <IncidentsTable incidents={data?.items || []} />
          {totalPages > 1 && (
            <div className="flex justify-center pb-4 pt-2">
              <PaginationUnderlineDemo
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(p) => {
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.set('page', p.toString());
                    return next;
                  });
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
