export interface Trend {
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
