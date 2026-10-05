import { queryOptions, useQuery } from '@tanstack/react-query';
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
