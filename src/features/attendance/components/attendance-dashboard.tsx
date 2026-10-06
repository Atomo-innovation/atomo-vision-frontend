import React from 'react';
import { useAttendanceDashboard } from '../api/get-dashboard';
import { SummaryCards } from './summary-cards';
import { AttendanceOverview } from './attendance-overview';
import { AttendanceStatus } from './attendance-status';
import { TodaysAttendance } from './todays-attendance';
import { Server } from 'lucide-react';

export const AttendanceDashboard: React.FC = () => {
  const { data, isLoading, isError } = useAttendanceDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
        <div>
          <div className="h-8 w-64 rounded bg-slate-200 dark:bg-slate-700 animate-pulse"></div>
          <div className="mt-2 h-4 w-96 rounded bg-slate-200 dark:bg-slate-700 animate-pulse"></div>
        </div>
        
        {/* Summary Cards Skeleton */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col justify-between h-[120px] rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-brand-dark-card animate-pulse">
              <div className="h-4 w-24 rounded bg-slate-200 dark:bg-slate-700 mb-2"></div>
              <div className="h-8 w-16 rounded bg-slate-200 dark:bg-slate-700"></div>
            </div>
          ))}
        </div>

        {/* Overview & Status Skeleton */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 h-[400px] rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#111724] animate-pulse">
            <div className="h-6 w-48 rounded bg-slate-200 dark:bg-slate-700 mb-6"></div>
            <div className="h-[280px] w-full rounded bg-slate-100 dark:bg-slate-800"></div>
          </div>
          <div className="lg:col-span-1 h-[400px] rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#111724] animate-pulse">
            <div className="h-6 w-40 rounded bg-slate-200 dark:bg-slate-700 mb-6"></div>
            <div className="h-48 w-48 mx-auto rounded-full bg-slate-100 dark:bg-slate-800"></div>
          </div>
        </div>

        {/* Todays Attendance Skeleton */}
        <div className="h-[300px] rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#111724] animate-pulse mt-6">
           <div className="h-6 w-48 rounded bg-slate-200 dark:bg-slate-700 mb-6"></div>
           <div className="space-y-4">
             {[1, 2, 3].map(i => (
               <div key={i} className="h-12 w-full rounded bg-slate-100 dark:bg-slate-800"></div>
             ))}
           </div>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white px-6 py-16 text-center shadow-sm dark:border-white/10 dark:bg-[#111724]">
          <Server className="size-7 text-red-500" aria-hidden="true" />
          <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
            Failed to load Dashboard
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            There was an error loading the attendance data.
          </p>
        </div>
      </div>
    );
  }

  const dashboardData = data;

  return (
    <div className="space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Attendance & Leave Management
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Track attendance, manage leaves, and keep your team on schedule.
        </p>
      </div>

      <SummaryCards 
        summary={{
          present_today: dashboardData.present_today,
          absent_today: dashboardData.absent_today,
          late_arrivals: dashboardData.late_arrivals,
        }} 
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AttendanceOverview data={dashboardData.attendance_overview} />
        </div>
        <div className="lg:col-span-1">
          <AttendanceStatus data={dashboardData.attendance_status} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 mt-6">
        <TodaysAttendance data={dashboardData.todays_attendance} />
      </div>
    </div>
  );
};
