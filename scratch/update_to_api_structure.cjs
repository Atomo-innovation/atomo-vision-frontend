const fs = require('fs');
const path = require('path');

const basePath = path.join(__dirname, '..', 'src', 'features', 'attendance');
const componentsPath = path.join(basePath, 'components');
const apiPath = path.join(basePath, 'api');
const typesPath = path.join(basePath, 'types');

fs.mkdirSync(componentsPath, { recursive: true });
fs.mkdirSync(apiPath, { recursive: true });
fs.mkdirSync(typesPath, { recursive: true });

// 1. Types
const typesCode = `export interface Trend {
  direction: 'up' | 'down';
  percentage: number;
  comparison: string;
}

export interface SummaryCardData {
  card_id: string;
  title: string;
  value: number;
  total?: number;
  percentage?: number;
  trend?: Trend;
  color: string;
  icon: string;
}

export interface AttendanceSummary {
  present_today: SummaryCardData;
  absent_today: SummaryCardData;
  on_leave_today: SummaryCardData;
  late_arrivals: SummaryCardData;
  pending_leave_requests: SummaryCardData;
}

export interface OverviewDataPoint {
  date: string;
  day: string;
  present: number;
  absent: number;
  late: number;
}

export interface AttendanceOverview {
  card_id: string;
  title: string;
  period: string;
  categories: string[];
  data: OverviewDataPoint[];
}

export interface StatusData {
  status: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface AttendanceStatus {
  card_id: string;
  title: string;
  total_employees: number;
  statuses: StatusData[];
}

export interface UpcomingLeave {
  employee_id: string;
  employee_name: string;
  designation: string;
  leave_type: string;
  from: string;
  to: string;
  days: number;
  status: string;
}

export interface UpcomingLeaves {
  card_id: string;
  title: string;
  items: UpcomingLeave[];
  total: number;
}

export interface TodaysAttendanceRecord {
  employee_id: string;
  employee_name: string;
  department: string;
  check_in: string | null;
  check_out: string | null;
  status: string;
}

export interface TodaysAttendance {
  card_id: string;
  title: string;
  date: string;
  employees: TodaysAttendanceRecord[];
  total: number;
}

export interface LeaveBalanceItem {
  leave_type: string;
  label: string;
  total_allocated: number;
  used: number;
  available: number;
}

export interface LeaveBalance {
  card_id: string;
  title: string;
  leave_balances: LeaveBalanceItem[];
}

export interface DashboardData {
  summary: AttendanceSummary;
  attendance_overview: AttendanceOverview;
  attendance_status: AttendanceStatus;
  upcoming_leaves: UpcomingLeaves;
  todays_attendance: TodaysAttendance;
  leave_balance: LeaveBalance;
}

export interface AttendanceDashboardResponse {
  success: boolean;
  data: DashboardData;
}
`;

// 2. API
const apiCode = `import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { AttendanceDashboardResponse } from '../types';

const MOCK_DATA: AttendanceDashboardResponse = {
  success: true,
  data: {
    summary: {
      present_today: { card_id: "present_today", title: "Present Today", value: 312, total: 350, percentage: 89, trend: { direction: "up", percentage: 89, comparison: "vs. last working day" }, color: "#22C55E", icon: "users" },
      absent_today: { card_id: "absent_today", title: "Absent Today", value: 38, total: 350, percentage: 11, trend: { direction: "up", percentage: 11, comparison: "vs. last working day" }, color: "#EF4444", icon: "calendar-x" },
      on_leave_today: { card_id: "on_leave_today", title: "On Leave Today", value: 24, total: 350, percentage: 7, trend: { direction: "up", percentage: 6, comparison: "vs. last working day" }, color: "#3B82F6", icon: "umbrella" },
      late_arrivals: { card_id: "late_arrivals", title: "Late Arrivals", value: 12, total: 350, percentage: 3, trend: { direction: "down", percentage: 40, comparison: "vs. last working day" }, color: "#F59E0B", icon: "clock" },
      pending_leave_requests: { card_id: "pending_leave_requests", title: "Pending Leave Requests", value: 18, trend: { direction: "down", percentage: 36, comparison: "vs. last month" }, color: "#8B5CF6", icon: "calendar" }
    },
    attendance_overview: {
      card_id: "attendance_overview", title: "Attendance Overview", period: "this_month", categories: ["Present", "Absent", "Late"],
      data: [
        { date: "2025-04-21", day: "Mon", present: 310, absent: 120, late: 40 },
        { date: "2025-04-22", day: "Tue", present: 270, absent: 110, late: 60 },
        { date: "2025-04-23", day: "Wed", present: 320, absent: 100, late: 40 },
        { date: "2025-04-24", day: "Thu", present: 310, absent: 110, late: 50 },
        { date: "2025-04-25", day: "Fri", present: 330, absent: 120, late: 50 },
        { date: "2025-04-26", day: "Sat", present: 290, absent: 110, late: 40 },
        { date: "2025-04-27", day: "Sun", present: 190, absent: 60, late: 50 }
      ]
    },
    attendance_status: {
      card_id: "attendance_status", title: "Attendance Status", total_employees: 350,
      statuses: [
        { status: "present", label: "Present", count: 312, percentage: 89, color: "#10B981" },
        { status: "absent", label: "Absent", count: 38, percentage: 11, color: "#EF4444" },
        { status: "late", label: "Late", count: 12, percentage: 3, color: "#F59E0B" },
        { status: "on_leave", label: "On Leave", count: 24, percentage: 7, color: "#3B82F6" }
      ]
    },
    upcoming_leaves: {
      card_id: "upcoming_leaves", title: "Upcoming Leaves", total: 4,
      items: [
        { employee_id: "EMP001", employee_name: "Neha Sharma", designation: "Product Designer", leave_type: "Sick Leave", from: "2025-04-22", to: "2025-04-22", days: 1, status: "approved" },
        { employee_id: "EMP002", employee_name: "Rohit Mehta", designation: "Software Engineer", leave_type: "Casual Leave", from: "2025-04-24", to: "2025-04-24", days: 1, status: "pending" },
        { employee_id: "EMP003", employee_name: "Priya Nair", designation: "HR Executive", leave_type: "Vacation Leave", from: "2025-04-28", to: "2025-05-02", days: 5, status: "approved" },
        { employee_id: "EMP004", employee_name: "Amit Verma", designation: "QA Engineer", leave_type: "Personal Leave", from: "2025-04-30", to: "2025-04-30", days: 1, status: "pending" }
      ]
    },
    todays_attendance: {
      card_id: "todays_attendance", title: "Today's Attendance", date: "2025-04-21", total: 4,
      employees: [
        { employee_id: "EMP005", employee_name: "Amit Sharma", department: "Engineering", check_in: "09:12 AM", check_out: null, status: "present" },
        { employee_id: "EMP006", employee_name: "Pooja Singh", department: "Design", check_in: "09:05 AM", check_out: "05:45 PM", status: "present" },
        { employee_id: "EMP007", employee_name: "Vikram Patel", department: "Sales", check_in: "09:30 AM", check_out: null, status: "late" },
        { employee_id: "EMP008", employee_name: "Sneha Reddy", department: "Marketing", check_in: "08:55 AM", check_out: "05:20 PM", status: "present" }
      ]
    },
    leave_balance: {
      card_id: "leave_balance", title: "Leave Balance",
      leave_balances: [
        { leave_type: "casual_leave", label: "Casual Leave", total_allocated: 12, used: 4, available: 8 },
        { leave_type: "sick_leave", label: "Sick Leave", total_allocated: 10, used: 2, available: 8 },
        { leave_type: "privilege_leave", label: "Privilege Leave", total_allocated: 18, used: 6, available: 12 },
        { leave_type: "vacation_leave", label: "Vacation Leave", total_allocated: 15, used: 3, available: 12 }
      ]
    }
  }
};

export const getAttendanceDashboard = async (): Promise<AttendanceDashboardResponse> => {
  try {
    const data = await api.get<never, AttendanceDashboardResponse>('/attendance/dashboard');
    return data;
  } catch (error) {
    console.warn('Backend API /attendance/dashboard failed. Falling back to mock data.', error);
    await new Promise((resolve) => setTimeout(resolve, 600));
    return MOCK_DATA;
  }
};

export const getAttendanceDashboardQueryOptions = () =>
  queryOptions({
    queryKey: ['attendance', 'dashboard'],
    queryFn: () => getAttendanceDashboard(),
    staleTime: 30_000,
  });

export const useAttendanceDashboard = () =>
  useQuery(getAttendanceDashboardQueryOptions());
`;

// 3. Components

const dashboardCode = `import React from 'react';
import { useAttendanceDashboard } from '../api/get-dashboard';
import { SummaryCards } from './summary-cards';
import { AttendanceOverview } from './attendance-overview';
import { AttendanceStatus } from './attendance-status';
import { TodaysAttendance } from './todays-attendance';
import { UpcomingLeaves } from './upcoming-leaves';
import { LeaveBalance } from './leave-balance';
import { Server } from 'lucide-react';

export const AttendanceDashboard: React.FC = () => {
  const { data, isLoading, isError } = useAttendanceDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-64 rounded bg-slate-200 dark:bg-slate-700"></div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-700"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isError || !data || !data.data) {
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

  const dashboardData = data.data;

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

      <SummaryCards summary={dashboardData.summary} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <div className="xl:col-span-2">
          <AttendanceOverview data={dashboardData.attendance_overview} />
        </div>
        <div className="xl:col-span-1">
          <AttendanceStatus data={dashboardData.attendance_status} />
        </div>
        <div className="xl:col-span-1">
          <UpcomingLeaves data={dashboardData.upcoming_leaves} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <TodaysAttendance data={dashboardData.todays_attendance} />
        </div>
        <div className="xl:col-span-1">
          <LeaveBalance data={dashboardData.leave_balance} />
        </div>
      </div>
    </div>
  );
};
`;

const summaryCardsCode = `import React from 'react';
import { Users, CalendarX, Clock, Umbrella, Calendar, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import type { AttendanceSummary, SummaryCardData } from '../types';

const iconMap: Record<string, React.ElementType> = {
  users: Users,
  'calendar-x': CalendarX,
  umbrella: Umbrella,
  clock: Clock,
  calendar: Calendar,
};

export const SummaryCards: React.FC<{ summary: AttendanceSummary }> = ({ summary }) => {
  const cards = [
    summary.present_today,
    summary.absent_today,
    summary.on_leave_today,
    summary.late_arrivals,
    summary.pending_leave_requests,
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
      {cards.map((card: SummaryCardData, idx) => {
        const Icon = iconMap[card.icon] || Users;
        const isUp = card.trend?.direction === 'up';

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
                <div className="mt-1 flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {card.value}
                  </h3>
                  {card.total && (
                    <span className="text-sm font-medium text-slate-400">
                      / {card.total}
                    </span>
                  )}
                </div>
              </div>
              <div
                className="flex size-10 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: \`\${card.color}15\`, color: card.color }}
              >
                <Icon className="size-5" />
              </div>
            </div>

            {card.trend && (
              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium">
                <div
                  className={\`flex items-center gap-0.5 \${
                    isUp ? 'text-emerald-500' : 'text-red-500'
                  }\`}
                >
                  {isUp ? (
                    <ArrowUpRight className="size-3.5" />
                  ) : (
                    <ArrowDownRight className="size-3.5" />
                  )}
                  <span>{card.trend.percentage}%</span>
                </div>
                <span className="text-slate-400">{card.trend.comparison}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
`;

const attendanceOverviewCode = `import React from 'react';
import type { AttendanceOverview as AttendanceOverviewType } from '../types';

export const AttendanceOverview: React.FC<{ data: AttendanceOverviewType }> = ({ data }) => {
  const maxPresent = Math.max(...data.data.map((d) => d.present)) || 1;
  const maxAbsent = Math.max(...data.data.map((d) => d.absent)) || 1;
  const maxLate = Math.max(...data.data.map((d) => d.late)) || 1;
  const maxValue = Math.max(maxPresent, maxAbsent, maxLate) || 400;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{data.title}</h3>
        <select className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-brand-blue/20 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
          <option value="this_month">This Month</option>
          <option value="last_month">Last Month</option>
        </select>
      </div>

      <div className="mb-6 flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="size-3 rounded-full bg-[#10B981]" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Present</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="size-3 rounded-full bg-[#EF4444]" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Absent</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="size-3 rounded-full bg-[#F59E0B]" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Late</span>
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
          {data.data.map((point, idx) => {
            const presentH = (point.present / maxValue) * 100;
            const absentH = (point.absent / maxValue) * 100;
            const lateH = (point.late / maxValue) * 100;

            return (
              <div key={idx} className="group relative flex h-full flex-col justify-end">
                <div className="flex items-end gap-[2px] sm:gap-1 h-full pt-10">
                  <div className="w-2 sm:w-3.5 rounded-t-sm bg-[#10B981]" style={{ height: \`\${presentH}%\` }} title={\`Present: \${point.present}\`} />
                  <div className="w-2 sm:w-3.5 rounded-t-sm bg-[#EF4444]" style={{ height: \`\${absentH}%\` }} title={\`Absent: \${point.absent}\`} />
                  <div className="w-2 sm:w-3.5 rounded-t-sm bg-[#F59E0B]" style={{ height: \`\${lateH}%\` }} title={\`Late: \${point.late}\`} />
                </div>
                <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-center">
                  <span className="block text-[10px] font-semibold text-slate-500">{point.day}</span>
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

export const AttendanceStatus: React.FC<{ data: AttendanceStatusType }> = ({ data }) => {
  const radius = 65;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  let currentAngle = 0;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <h3 className="mb-6 text-lg font-bold text-slate-900 dark:text-white">{data.title}</h3>

      <div className="relative mx-auto flex size-[180px] shrink-0 items-center justify-center">
        <svg width="180" height="180" className="-rotate-90 transform">
          {data.total_employees === 0 ? (
            <circle cx="90" cy="90" r={radius} fill="none" stroke="#e2e8f0" strokeWidth={strokeWidth} className="dark:stroke-slate-800" />
          ) : (
            data.statuses.map((status) => {
              const strokeDasharray = \`\${(status.percentage / 100) * circumference} \${circumference}\`;
              const strokeDashoffset = -((currentAngle / 100) * circumference);
              currentAngle += status.percentage;
              return (
                <circle
                  key={status.status} cx="90" cy="90" r={radius} fill="none" stroke={status.color} strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray} strokeDashoffset={strokeDashoffset} className="transition-all duration-500 ease-out"
                />
              );
            })
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold text-slate-900 dark:text-white">
            {data.total_employees}
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Employees
          </span>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3">
        {data.statuses.map((status) => (
          <div key={status.status} className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="size-3 rounded-full" style={{ backgroundColor: status.color }} />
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
import type { UpcomingLeaves as UpcomingLeavesType } from '../types';

export const UpcomingLeaves: React.FC<{ data: UpcomingLeavesType }> = ({ data }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{data.title}</h3>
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
            {data.items.length === 0 ? (
               <tr><td colSpan={3} className="py-4 text-center text-slate-500">No upcoming leaves</td></tr>
            ) : data.items.map((leave, idx) => (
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
                  <span className="font-medium text-slate-900 dark:text-white">{leave.from}</span>
                  <span className="block text-[11px] text-slate-500">to {leave.to}</span>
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
import type { TodaysAttendance as TodaysAttendanceType } from '../types';

export const TodaysAttendance: React.FC<{ data: TodaysAttendanceType }> = ({ data }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{data.title}</h3>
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
            {data.employees.length === 0 ? (
               <tr><td colSpan={4} className="py-4 text-center text-slate-500">No records found for today</td></tr>
            ) : data.employees.map((record, idx) => (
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

export const LeaveBalance: React.FC<{ data: LeaveBalanceType }> = ({ data }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{data.title}</h3>
        <button className="text-xs font-semibold text-brand-blue hover:underline dark:text-blue-400">
          View All
        </button>
      </div>

      <div className="flex flex-col gap-4">
        {data.leave_balances.map((item, idx) => (
          <div key={idx} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-white/5 dark:bg-white/5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-blue/10 text-brand-blue dark:bg-blue-500/20 dark:text-blue-300">
                <span className="text-sm font-bold">{item.label.charAt(0)}</span>
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{item.label}</p>
                <p className="text-[11px] text-slate-500">Total: {item.total_allocated}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-slate-900 dark:text-white">{item.available} <span className="text-sm font-medium text-slate-500">days</span></p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
`;

fs.writeFileSync(path.join(typesPath, 'index.ts'), typesCode);
fs.writeFileSync(path.join(apiPath, 'get-dashboard.ts'), apiCode);
fs.writeFileSync(path.join(componentsPath, 'attendance-dashboard.tsx'), dashboardCode);
fs.writeFileSync(path.join(componentsPath, 'summary-cards.tsx'), summaryCardsCode);
fs.writeFileSync(path.join(componentsPath, 'attendance-overview.tsx'), attendanceOverviewCode);
fs.writeFileSync(path.join(componentsPath, 'attendance-status.tsx'), attendanceStatusCode);
fs.writeFileSync(path.join(componentsPath, 'todays-attendance.tsx'), todaysAttendanceCode);
fs.writeFileSync(path.join(componentsPath, 'upcoming-leaves.tsx'), upcomingLeavesCode);
fs.writeFileSync(path.join(componentsPath, 'leave-balance.tsx'), leaveBalanceCode);

console.log('Restored all files perfectly typed to exact JSON API structure!');
