import React, { useState, useEffect } from "react";
import {
  BarChart3,
  Download,
  Printer,
  Calendar,
  Filter,
  TrendingUp,
  Users,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { apiFetch } from "../../lib/api";
import { API_BASE } from "../../lib/config";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "../ui/Table";

const STATUS_COLORS = {
  present: "#10b981", // Emerald
  late: "#f59e0b",    // Amber
  absent: "#ef4444",  // Rose
};

export default function AnalyticsTab() {
  const [data, setData] = useState(null);
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("all");
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [showPrintReport, setShowPrintReport] = useState(false);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const [dashData, classList] = await Promise.all([
        apiFetch("/analytics/dashboard"),
        apiFetch("/classes"),
      ]);
      setData(dashData);
      setClasses(classList || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const blob = await apiFetch(`/analytics/export${selectedClassId !== "all" ? `?class_id=${selectedClassId}` : ""}`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `VisionMark_Attendance_Report_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to export CSV: " + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  const kpis = data?.kpis || {
    total_students: 0,
    total_classes: 0,
    total_sessions_conducted: 0,
    overall_attendance_rate: 0,
    today_sessions_count: 0,
    today_present_count: 0,
  };

  const statusPieData = [
    { name: "Present", value: data?.status_distribution?.present || 0, color: STATUS_COLORS.present },
    { name: "Late", value: data?.status_distribution?.late || 0, color: STATUS_COLORS.late },
    { name: "Absent", value: data?.status_distribution?.absent || 0, color: STATUS_COLORS.absent },
  ].filter((d) => d.value > 0);

  const trendChartData = (data?.trends || []).map((t) => ({
    date: t.date.slice(5), // MM-DD
    attendance: t.attendance_percentage,
    present: t.present,
    expected: t.total_expected,
  }));

  const classBarData = (data?.class_stats || []).map((c) => ({
    name: c.course_code,
    fullName: c.class_name,
    rate: c.avg_attendance_rate,
    enrolled: c.enrolled_count,
  }));

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Attendance Intelligence & Analytics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Comprehensive attendance tracking, time-series trends, and institution reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadAnalytics}
            className="text-xs rounded-xl"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowPrintReport(true)}
            className="text-xs rounded-xl"
          >
            <Printer className="mr-1.5 h-3.5 w-3.5" />
            Print Report
          </Button>

          <Button
            size="sm"
            disabled={isExporting}
            onClick={handleExportCSV}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm"
          >
            {isExporting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1.5 h-3.5 w-3.5" />}
            Export CSV
          </Button>
        </div>
      </div>

      {/* Top 4 KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200/80 dark:border-slate-800">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Enrolled Students
            </span>
            <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">
              {kpis.total_students}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 dark:border-slate-800">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Sessions Conducted
            </span>
            <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">
              {kpis.total_sessions_conducted}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 dark:border-slate-800">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Overall Attendance
            </span>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {kpis.overall_attendance_rate}%
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 dark:border-slate-800">
          <CardContent className="p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Courses
            </span>
            <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
              {classes.length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 14-Day Attendance Trend Line Chart */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">14-Day Attendance Rate Trend (%)</CardTitle>
            <CardDescription className="text-xs">Daily percentage of students marked present over the last 2 weeks.</CardDescription>
          </CardHeader>
          <CardContent className="h-64 pt-2">
            {trendChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#88888820" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, fontSize: 12, backgroundColor: "#0f172a", color: "#fff" }}
                    formatter={(value) => [`${value}%`, "Attendance Rate"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="attendance"
                    stroke="#6366f1"
                    strokeWidth={3}
                    dot={{ r: 4, fill: "#6366f1" }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No trend data available yet.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Class-wise Performance Bar Chart */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">Course Attendance Rate Comparison</CardTitle>
            <CardDescription className="text-xs">Average attendance percentage by course code.</CardDescription>
          </CardHeader>
          <CardContent className="h-64 pt-2">
            {classBarData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classBarData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#88888820" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, fontSize: 12, backgroundColor: "#0f172a", color: "#fff" }}
                    formatter={(value) => [`${value}%`, "Avg. Rate"]}
                  />
                  <Bar dataKey="rate" fill="#10b981" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No course data yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Student Attendance Insights (Top Attendance & Low Attendance Warnings) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Attending Students */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Highest Attendance Students
            </CardTitle>
            <CardDescription className="text-xs">Consistent students with top attendance rates.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Student</TableHead>
                  <TableHead className="text-xs">ID</TableHead>
                  <TableHead className="text-xs">Attended</TableHead>
                  <TableHead className="text-xs text-right">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.top_attending_students?.length > 0 ? (
                  data.top_attending_students.map((st) => (
                    <TableRow key={st.id} className="text-xs">
                      <TableCell className="font-semibold">{st.name}</TableCell>
                      <TableCell className="text-slate-500">{st.student_id || "—"}</TableCell>
                      <TableCell>{st.total_present} / {st.total_classes_held}</TableCell>
                      <TableCell className="text-right font-bold text-emerald-600">
                        {st.attendance_rate}%
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-6 text-xs text-slate-400">
                      No records yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Low Attendance Alert (<75%) */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4" />
              Low Attendance Warning Roster
            </CardTitle>
            <CardDescription className="text-xs">Students requiring attention or intervention.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Student</TableHead>
                  <TableHead className="text-xs">ID</TableHead>
                  <TableHead className="text-xs">Attended</TableHead>
                  <TableHead className="text-xs text-right">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.low_attending_students?.length > 0 ? (
                  data.low_attending_students.map((st) => (
                    <TableRow key={st.id} className="text-xs">
                      <TableCell className="font-semibold">{st.name}</TableCell>
                      <TableCell className="text-slate-500">{st.student_id || "—"}</TableCell>
                      <TableCell>{st.total_present} / {st.total_classes_held}</TableCell>
                      <TableCell className="text-right font-bold text-rose-600">
                        {st.attendance_rate}%
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-6 text-xs text-slate-400">
                      All active students satisfy attendance criteria.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Printable Report Modal */}
      {showPrintReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-6">
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Institutional Attendance Summary Report
                </h3>
                <p className="text-xs text-slate-500">
                  Generated on {new Date().toLocaleDateString()} • VisionMark AI Attendance
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => window.print()} className="bg-indigo-600 text-white text-xs">
                  Print / Save as PDF
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowPrintReport(false)} className="text-xs">
                  Close
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
              <div><strong>Total Students:</strong> {kpis.total_students}</div>
              <div><strong>Total Sessions:</strong> {kpis.total_sessions_conducted}</div>
              <div><strong>Institutional Rate:</strong> {kpis.overall_attendance_rate}%</div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Course Summary</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Code</TableHead>
                    <TableHead className="text-xs">Course Name</TableHead>
                    <TableHead className="text-xs">Section</TableHead>
                    <TableHead className="text-xs">Enrolled</TableHead>
                    <TableHead className="text-xs text-right">Avg Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.class_stats?.map((c) => (
                    <TableRow key={c.class_id} className="text-xs">
                      <TableCell className="font-semibold">{c.course_code}</TableCell>
                      <TableCell>{c.class_name}</TableCell>
                      <TableCell>{c.section}</TableCell>
                      <TableCell>{c.enrolled_count}</TableCell>
                      <TableCell className="text-right font-bold">{c.avg_attendance_rate}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
