const fs = require('fs');
const path = require('path');

const basePath = path.join(__dirname, '..', 'src', 'features', 'attendance', 'components');

const dashboardCode = `import React from 'react';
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
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-64 rounded bg-slate-200 dark:bg-slate-700"></div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-700"></div>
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

  return (
    <div className="space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Attendance Management
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Track attendance and keep your team on schedule.
        </p>
      </div>

      <SummaryCards summary={data.summary} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <AttendanceOverview data={data.attendance_overview} />
        </div>
        <div className="xl:col-span-1">
          <AttendanceStatus data={data.attendance_status} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="xl:col-span-1">
          <TodaysAttendance attendance={data.todays_attendance.items} />
        </div>
      </div>
    </div>
  );
};
`;

const summaryCardsCode = `import React from 'react';
import { Users, CalendarX, Clock } from 'lucide-react';
import type { AttendanceSummary } from '../types';

interface SummaryCardsProps {
  summary: AttendanceSummary;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({ summary }) => {
  const cards = [
    {
      title: 'Present Today',
      value: summary.present_today.count,
      color: '#10B981', // Emerald 500
      icon: Users,
    },
    {
      title: 'Absent Today',
      value: summary.absent_today.count,
      color: '#EF4444', // Red 500
      icon: CalendarX,
    },
    {
      title: 'Late Arrivals',
      value: summary.late_arrivals.count,
      color: '#F59E0B', // Amber 500
      icon: Clock,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-brand-dark-card"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  {card.title}
                </p>
                <h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {card.value}
                </h3>
              </div>
              <div
                className="flex size-10 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: \`\${card.color}15\`, color: card.color }}
              >
                <Icon className="size-5" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
`;

const attendanceOverviewCode = `import React from 'react';
import type { AttendanceOverview as AttendanceOverviewType } from '../types';

interface AttendanceOverviewProps {
  data: AttendanceOverviewType;
}

export const AttendanceOverview: React.FC<AttendanceOverviewProps> = ({ data }) => {
  const maxValue = Math.max(...data.present, ...data.absent) || 400;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Attendance Overview</h3>
        <select className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-brand-blue/20 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
          <option value="This Month">This Month</option>
          <option value="Last Month">Last Month</option>
        </select>
      </div>

      <div className="mb-6 flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="size-3 rounded-full bg-emerald-500" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Present</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="size-3 rounded-full bg-red-500" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Absent</span>
        </div>
      </div>

      <div className="relative mt-auto h-52 w-full">
        {/* Y-Axis Grid Lines */}
        <div className="absolute inset-0 flex flex-col justify-between pt-1">
          {[400, 300, 200, 100, 0].map((val, i) => (
            <div key={i} className="flex w-full items-center gap-4">
              <span className="w-8 text-right text-xs font-medium text-slate-400">{val}</span>
              <div className="flex-1 border-t border-dashed border-slate-200 dark:border-white/10"></div>
            </div>
          ))}
        </div>

        {/* Bars Container */}
        <div className="absolute inset-0 ml-12 flex items-end justify-between px-2 pb-5">
          {data.labels.map((label, idx) => {
            const presentH = (data.present[idx] / maxValue) * 100;
            const absentH = (data.absent[idx] / maxValue) * 100;

            return (
              <div key={idx} className="group relative flex h-full flex-col justify-end">
                <div className="flex items-end gap-1 sm:gap-1.5 h-full pt-10">
                  <div className="w-3 sm:w-5 rounded-t-sm bg-emerald-500" style={{ height: \`\${presentH}%\` }} />
                  <div className="w-3 sm:w-5 rounded-t-sm bg-red-500" style={{ height: \`\${absentH}%\` }} />
                </div>
                <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-center">
                  <span className="block text-[10px] font-semibold text-slate-500">{label}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
`;

const attendanceStatusCode = `import React from 'react';
import type { AttendanceStatus as AttendanceStatusType } from '../types';

interface AttendanceStatusProps {
  data: AttendanceStatusType;
}

export const AttendanceStatus: React.FC<AttendanceStatusProps> = ({ data }) => {
  const total = data.present + data.absent + data.late;
  const statuses = [
    { label: 'Present', count: data.present, color: '#10B981' },
    { label: 'Absent', count: data.absent, color: '#EF4444' },
    { label: 'Late', count: data.late, color: '#F59E0B' },
  ].map(s => ({
    ...s,
    percentage: total > 0 ? Math.round((s.count / total) * 100) : 0,
  }));

  const radius = 65;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  let currentAngle = 0;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <h3 className="mb-6 text-lg font-bold text-slate-900 dark:text-white">Attendance Status</h3>

      <div className="relative mx-auto flex size-[180px] shrink-0 items-center justify-center">
        <svg width="180" height="180" className="-rotate-90 transform">
          {total === 0 ? (
            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth={strokeWidth}
              className="dark:stroke-slate-800"
            />
          ) : (
            statuses.map((status) => {
              const strokeDasharray = \`\${(status.percentage / 100) * circumference} \${circumference}\`;
              const strokeDashoffset = -((currentAngle / 100) * circumference);
              currentAngle += status.percentage;

              return (
                <circle
                  key={status.label}
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke={status.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500 ease-out"
                />
              );
            })
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold text-slate-900 dark:text-white">
            {total}
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Employees
          </span>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3">
        {statuses.map((status) => (
          <div key={status.label} className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className="size-3 rounded-full"
                style={{ backgroundColor: status.color }}
              />
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {status.label}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {status.count}
              </span>
              <span className="w-10 text-right text-xs font-medium text-slate-400">
                ({status.percentage}%)
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
`;

fs.writeFileSync(path.join(basePath, 'attendance-dashboard.tsx'), dashboardCode);
fs.writeFileSync(path.join(basePath, 'summary-cards.tsx'), summaryCardsCode);
fs.writeFileSync(path.join(basePath, 'attendance-overview.tsx'), attendanceOverviewCode);
fs.writeFileSync(path.join(basePath, 'attendance-status.tsx'), attendanceStatusCode);

console.log('Removed all leave-related elements!');
