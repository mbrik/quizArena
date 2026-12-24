import { StudentDashboard } from "../components/dashboard/StudentDashboard";
import { TeacherDashboard } from "../components/dashboard/TeacherDashboard";
import { useAuth } from "../context/AuthContext";

export function DashboardPage() {
  const { user } = useAuth();
  return user?.role === "teacher" ? <TeacherDashboard /> : <StudentDashboard />;
}
