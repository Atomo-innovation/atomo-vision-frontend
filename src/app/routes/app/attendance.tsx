import { Head } from '@/components/seo';
import { AttendanceDashboard } from '@/features/attendance/components/attendance-dashboard';

const AttendanceRoute = () => {
  return (
    <>
      <Head title="Attendance Dashboard" />
      <AttendanceDashboard />
    </>
  );
};

export default AttendanceRoute;
