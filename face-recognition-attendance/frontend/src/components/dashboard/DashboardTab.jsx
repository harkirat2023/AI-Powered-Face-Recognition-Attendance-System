import React, { useEffect, useState } from "react";
import {
  Users,
  GraduationCap,
  CheckCircle2,
  TrendingUp,
  ScanFace,
  UserPlus,
  PlusCircle,
  Calendar,
  Clock,
  ArrowUpRight,
  ShieldAlert,
  Loader2,
  RefreshCw,
  BarChart2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { apiFetch } from "../../lib/api";
import { useProfessorAuth } from "../auth/ClerkAuthProvider";

export default function DashboardTab({ onNavigate, onStartAttendanceWithClass }) {
  const auth = useProfessorAuth();
  const [dashboardData, setDashboardData] = useState(null);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [analyticsData, classesData] = await Promise.all([
        apiFetch("/analytics/dashboard").catch(() => null),
        apiFetch("/classes").catch(() => []),
      ]);
      setDashboardData(analyticsData);
      setClasses(classesData || []);
    } catch (err) {
      console.error(err);
      setError("Failed to load dashboard data. Please verify the backend is active.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [auth.userId]);

  const kpis = dashboardData?.kpis || {
    total_students: 0,
    total_classes: 0,
    total_sessions_conducted: 0,
    overall_attendance_rate: 0.0,
    today_sessions_count: 0,
    today_present_count: 0,
  };

  const kpiCards = [
    {
      label: "Enrolled Students",
      value: kpis.total_students,
      subtext: "Across all courses",
      icon: Users,
      color: "from-blue-600 to-indigo-600",
      bgLight: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400",
    },
    {
      label: "Active Courses",
      value: classes.length || kpis.total_classes,
      subtext: "Managed sections",
      icon: GraduationCap,
      color: "from-purple-600 to-violet-600",
      bgLight: "bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400",
    },
    {
      label: "Present Today",
      value: kpis.today_present_count,
      subtext: `${kpis.today_sessions_count} session${kpis.today_sessions_count === 1 ? "" : "s"} today`,
      icon: CheckCircle2,
      color: "from-emerald-600 to-teal-600",
      bgLight: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Avg. Attendance Rate",
      value: `${kpis.overall_attendance_rate}%`,
      subtext: `${kpis.total_sessions_conducted} sessions conducted`,
      icon: TrendingUp,
      color: "from-amber-500 to-orange-600",
      bgLight: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400",
    },
  ];

  if (loading && !dashboardData) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm font-medium text-slate-500">Loading professor dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 p-6 sm:p-8 text-white shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
              <Calendar className="h-3.5 w-3.5" />
              <span>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" })}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {auth.name}!
            </h1>
            <p className="text-sm text-indigo-200 max-w-xl">
              VisionMark AI recognition engine is active. Start taking class attendance in seconds or manage your student rosters.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => onNavigate("attendance")}
              className="bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-600 hover:to-cyan-600 text-white font-semibold shadow-lg shadow-indigo-500/30 border-0"
            >
              <ScanFace className="mr-2 h-4 w-4" />
              Start Live Attendance
            </Button>
            <Button
              variant="outline"
              onClick={() => onNavigate("registration")}
              className="bg-white/10 hover:bg-white/20 text-white border-white/20 backdrop-blur-sm"
            >
              <UserPlus className="mr-2 h-4 w-4" />
              Enroll Student
            </Button>
          </div>
        </div>

        {/* Decorative background glow */}
        <div className="absolute -right-16 -bottom-16 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute right-1/3 -top-16 h-48 w-48 rounded-full bg-cyan-500/20 blur-2xl" />
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map(({ label, value, subtext, icon: Icon, bgLight }) => (
          <Card key={label} className="border-slate-200/80 dark:border-slate-800 transition-all hover:shadow-md">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {label}
                </span>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${bgLight}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                {value}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {subtext}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Dashboard Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 Cols: Today's Classes & Quick Session Launcher */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base font-bold">Today's Class Schedule & Quick Launch</CardTitle>
                <CardDescription>Select a class to initialize real-time face recognition attendance.</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onNavigate("classes")}
                className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold"
              >
                Manage Classes
                <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </CardHeader>

            <CardContent className="space-y-3">
              {classes.length > 0 ? (
                classes.map((cls) => (
                  <div
                    key={cls.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 transition-all hover:bg-slate-50 dark:border-slate-800/80 dark:bg-slate-900/40 dark:hover:bg-slate-900/80"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 font-bold text-xs">
                        {cls.course_code}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                            {cls.name}
                          </h4>
                          <Badge variant="secondary" className="text-[10px]">
                            {cls.section}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {cls.student_count} Students Enrolled • {cls.semester}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => onStartAttendanceWithClass(cls)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
                      >
                        <ScanFace className="mr-1.5 h-3.5 w-3.5" />
                        Start Attendance
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-10 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-800">
                  <GraduationCap className="h-10 w-10 text-slate-400 mb-2" />
                  <p className="font-semibold text-sm text-slate-700 dark:text-slate-300">No classes created yet</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                    Create your first course section to organize students and begin tracking attendance.
                  </p>
                  <Button
                    size="sm"
                    onClick={() => onNavigate("classes")}
                    className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    <PlusCircle className="mr-1.5 h-4 w-4" />
                    Create New Class
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Action Shortcuts */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onNavigate("registration")}
              className="flex flex-col items-center justify-center p-4 rounded-2xl border border-slate-200 bg-white hover:bg-indigo-50/50 hover:border-indigo-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-850 transition-all text-center group"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 group-hover:scale-110 transition-transform mb-2">
                <UserPlus className="h-5 w-5" />
              </div>
              <span className="font-semibold text-xs text-slate-800 dark:text-slate-200">Register Student</span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">Webcam or photo upload</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("classes")}
              className="flex flex-col items-center justify-center p-4 rounded-2xl border border-slate-200 bg-white hover:bg-purple-50/50 hover:border-purple-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-850 transition-all text-center group"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400 group-hover:scale-110 transition-transform mb-2">
                <PlusCircle className="h-5 w-5" />
              </div>
              <span className="font-semibold text-xs text-slate-800 dark:text-slate-200">Add Course / Section</span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">Manage course rosters</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="flex flex-col items-center justify-center p-4 rounded-2xl border border-slate-200 bg-white hover:bg-emerald-50/50 hover:border-emerald-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-850 transition-all text-center group col-span-2 sm:col-span-1"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 group-hover:scale-110 transition-transform mb-2">
                <BarChart2 className="h-5 w-5" />
              </div>
              <span className="font-semibold text-xs text-slate-800 dark:text-slate-200">View Analytics</span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">Reports & CSV exports</span>
            </button>
          </div>
        </div>

        {/* Right 1 Col: Recent Attendance Sessions Feed */}
        <div className="space-y-6">
          <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold">Recent Attendance Sessions</CardTitle>
              <CardDescription>Activity from recently conducted classes.</CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              {dashboardData?.recent_sessions?.length > 0 ? (
                dashboardData.recent_sessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200/70 p-3 dark:border-slate-800/80 dark:bg-slate-900/30"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-xs text-slate-900 dark:text-slate-100">
                          {sess.course_code}
                        </p>
                        <span className="text-[11px] text-slate-500 truncate max-w-[120px]">
                          • {sess.class_name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {sess.date} • {sess.start_time}
                      </p>
                    </div>

                    <div className="text-right">
                      <Badge
                        variant={sess.attendance_rate >= 75 ? "success" : sess.attendance_rate >= 50 ? "warning" : "danger"}
                        className="text-[10px]"
                      >
                        {sess.present_count} / {sess.expected_students} ({sess.attendance_rate}%)
                      </Badge>
                      <p className="text-[10px] text-slate-400 mt-0.5 capitalize">
                        {sess.status}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center text-slate-500 dark:text-slate-400">
                  <Clock className="h-8 w-8 text-slate-400 mb-2 opacity-50" />
                  <p className="text-xs font-medium">No recent sessions conducted yet.</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Start an attendance session to see live records here.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
