const fs = require('fs');
const path = require('path');

const basePath = path.join(__dirname, '..', 'src', 'features', 'attendance', 'components');

const dashboardCode = `import React from 'react';
import { useAttendanceDashboard } from '../api/get-dashboard';
import { SummaryCards } from './summary-cards';
import { AttendanceOverview } from './attendance-overview';
import { AttendanceStatus } from './attendance-status';
import { UpcomingLeaves } from './upcoming-leaves';
import { TodaysAttendance } from './todays-attendance';
import { LeaveBalance } from './leave-balance';
import { Server } from 'lucide-react';

export const AttendanceDashboard: React.FC = () => {
  const { data, isLoading, isError } = useAttendanceDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-64 rounded bg-slate-200 dark:bg-slate-700"></div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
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
          Attendance & Leave Management
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Track attendance, manage leaves, and keep your team on schedule.
        </p>
      </div>

      <SummaryCards summary={data.summary} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <div className="xl:col-span-2">
          <AttendanceOverview data={data.attendance_overview} />
        </div>
        <div className="xl:col-span-1">
          <AttendanceStatus data={data.attendance_status} />
        </div>
        <div className="xl:col-span-1">
          <UpcomingLeaves leaves={data.upcoming_leaves.items} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <TodaysAttendance attendance={data.todays_attendance.items} />
        </div>
        <div className="xl:col-span-1">
          <LeaveBalance balances={data.leave_balance} />
        </div>
      </div>
    </div>
  );
};
`;

const summaryCardsCode = `import React from 'react';
import { Users, CalendarX, Umbrella, Clock, Calendar } from 'lucide-react';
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
      title: 'On Leave Today',
      value: summary.on_leave_today.count,
      color: '#3B82F6', // Blue 500
      icon: Umbrella,
    },
    {
      title: 'Late Arrivals',
      value: summary.late_arrivals.count,
      color: '#F59E0B', // Amber 500
      icon: Clock,
    },
    {
      title: 'Pending Leave Requests',
      value: summary.pending_leave_requests.count,
      color: '#8B5CF6', // Violet 500
      icon: Calendar,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface AttendanceOverviewProps {
  data: AttendanceOverviewType;
}

export const AttendanceOverview: React.FC<AttendanceOverviewProps> = ({ data }) => {
  const maxValue = Math.max(...data.present, ...data.absent, ...data.on_leave) || 400;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Attendance Overview</h3>
        <Select defaultValue="This Month">
          <SelectTrigger className="w-[130px] h-8 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="This Month">This Month</SelectItem>
            <SelectItem value="Last Month">Last Month</SelectItem>
          </SelectContent>
        </Select>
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
        <div className="flex items-center gap-2">
          <div className="size-3 rounded-full bg-amber-500" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Late / Leave</span>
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
            const onLeaveH = (data.on_leave[idx] / maxValue) * 100;

            return (
              <div key={idx} className="group relative flex h-full flex-col justify-end">
                <div className="flex items-end gap-1 sm:gap-1.5 h-full pt-10">
                  <div className="w-2 sm:w-3.5 rounded-t-sm bg-emerald-500" style={{ height: \`\${presentH}%\` }} />
                  <div className="w-2 sm:w-3.5 rounded-t-sm bg-red-500" style={{ height: \`\${absentH}%\` }} />
                  <div className="w-2 sm:w-3.5 rounded-t-sm bg-amber-400" style={{ height: \`\${onLeaveH}%\` }} />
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
  const total = data.present + data.absent + data.late + data.on_leave;
  const statuses = [
    { label: 'Present', count: data.present, color: '#10B981' },
    { label: 'Absent', count: data.absent, color: '#EF4444' },
    { label: 'Late', count: data.late, color: '#F59E0B' },
    { label: 'On Leave', count: data.on_leave, color: '#3B82F6' },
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

const upcomingLeavesCode = `import React from 'react';
import type { UpcomingLeave } from '../types';

interface UpcomingLeavesProps {
  leaves: UpcomingLeave[];
}

export const UpcomingLeaves: React.FC<UpcomingLeavesProps> = ({ leaves }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Upcoming Leaves</h3>
        <button className="text-xs font-semibold text-brand-blue hover:underline dark:text-blue-400">
          View All
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-white/10">
              <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Employee</th>
              <th className="pb-3 px-4 font-semibold text-slate-500 dark:text-slate-400">Leave Type</th>
              <th className="pb-3 px-4 font-semibold text-slate-500 dark:text-slate-400">Duration</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {leaves.length === 0 ? (
               <tr><td colSpan={3} className="py-4 text-center text-slate-500">No upcoming leaves</td></tr>
            ) : leaves.map((leave, idx) => (
              <tr key={idx}>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-blue/10 text-xs font-bold text-brand-blue dark:bg-blue-500/20 dark:text-blue-300">
                      {leave.employee_name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{leave.employee_name}</p>
                      <p className="text-[11px] text-slate-500">{leave.employee_id}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-300">
                  {leave.leave_type}
                </td>
                <td className="py-3 px-4">
                  <span className="font-medium text-slate-900 dark:text-white">{leave.start_date}</span>
                  <span className="block text-[11px] text-slate-500">to {leave.end_date}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
`;

const todaysAttendanceCode = `import React from 'react';
import type { TodaysAttendance } from '../types';

interface TodaysAttendanceProps {
  attendance: TodaysAttendance[];
}

export const TodaysAttendance: React.FC<TodaysAttendanceProps> = ({ attendance }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Today's Attendance</h3>
        <button className="text-xs font-semibold text-brand-blue hover:underline dark:text-blue-400">
          View All
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-white/10">
              <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Employee</th>
              <th className="pb-3 px-4 font-semibold text-slate-500 dark:text-slate-400">Check In</th>
              <th className="pb-3 px-4 font-semibold text-slate-500 dark:text-slate-400">Check Out</th>
              <th className="pb-3 pl-4 text-right font-semibold text-slate-500 dark:text-slate-400">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {attendance.length === 0 ? (
               <tr><td colSpan={4} className="py-4 text-center text-slate-500">No records found for today</td></tr>
            ) : attendance.map((record, idx) => (
              <tr key={idx}>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      {record.employee_name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{record.employee_name}</p>
                      <p className="text-[11px] text-slate-500">{record.employee_id}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-300">
                  {record.check_in || '-'}
                </td>
                <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-300">
                  {record.check_out || '-'}
                </td>
                <td className="py-3 pl-4 text-right">
                  {record.status.toLowerCase() === 'present' ? (
                    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                      Present
                    </span>
                  ) : record.status.toLowerCase() === 'late' ? (
                    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                      Late
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                      {record.status}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
`;

const leaveBalanceCode = `import React from 'react';
import type { LeaveBalance as LeaveBalanceType } from '../types';

interface LeaveBalanceProps {
  balances: LeaveBalanceType;
}

export const LeaveBalance: React.FC<LeaveBalanceProps> = ({ balances }) => {
  const data = [
    { label: 'Annual Leave', total: balances.annual_leave },
    { label: 'Sick Leave', total: balances.sick_leave },
    { label: 'Casual Leave', total: balances.casual_leave },
  ];

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Leave Balance</h3>
        <button className="text-xs font-semibold text-brand-blue hover:underline dark:text-blue-400">
          View All
        </button>
      </div>

      <div className="flex flex-col gap-4">
        {data.map((item, idx) => (
          <div key={idx} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-white/5 dark:bg-white/5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-blue/10 text-brand-blue dark:bg-blue-500/20 dark:text-blue-300">
                <span className="text-sm font-bold">{item.label.charAt(0)}</span>
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{item.label}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-slate-900 dark:text-white">{item.total} <span className="text-sm font-medium text-slate-500">days</span></p>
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
fs.writeFileSync(path.join(basePath, 'upcoming-leaves.tsx'), upcomingLeavesCode);
fs.writeFileSync(path.join(basePath, 'todays-attendance.tsx'), todaysAttendanceCode);
fs.writeFileSync(path.join(basePath, 'leave-balance.tsx'), leaveBalanceCode);

console.log('Successfully updated all components to match the new Redis API types.');
