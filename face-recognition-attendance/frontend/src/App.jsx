import { useEffect, useState } from "react";
import { BarChart3, Camera, CheckCircle2, UserRoundCheck } from "lucide-react";
import Navigation from "./components/Navigation";
import CaptureTab from "./components/CaptureTab";
import AttendanceTab from "./components/AttendanceTab";
import AnalyticsTab from "./components/AnalyticsTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/Tabs";
import { Card, CardContent } from "./components/ui/Card";
import { API_BASE } from "./lib/config";

const defaultSummary = {
  total_registered: 0,
  present_today: 0,
  absent_today: 0,
};

export default function App() {
  const [activeTab, setActiveTab] = useState("capture");
  const [theme, setTheme] = useState(() => localStorage.getItem("attendance-theme") || "dark");
  const [summary, setSummary] = useState(defaultSummary);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [lastSync, setLastSync] = useState(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("attendance-theme", theme);
  }, [theme]);

  const refreshAnalytics = async () => {
    try {
      const [summaryRes, historyRes] = await Promise.all([
        fetch(`${API_BASE}/analytics/summary`),
        fetch(`${API_BASE}/analytics/history?limit=25`),
      ]);

      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        setSummary(summaryData);
      }

      if (historyRes.ok) {
        const historyData = await historyRes.json();
        setAttendanceHistory(historyData.records || historyData || []);
      }

      setLastSync(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    } catch (error) {
      console.error("Unable to refresh analytics:", error);
    }
  };

  useEffect(() => {
    refreshAnalytics();
  }, []);

  const statsCards = [
    {
      label: "Total Registered",
      value: summary.total_registered ?? 0,
      icon: UserRoundCheck,
      accent: "from-indigo-500 to-violet-500",
    },
    {
      label: "Present Today",
      value: summary.present_today ?? 0,
      icon: CheckCircle2,
      accent: "from-emerald-500 to-teal-500",
    },
    {
      label: "Absent Today",
      value: summary.absent_today ?? 0,
      icon: Camera,
      accent: "from-amber-500 to-orange-500",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Navigation
        activeTab={activeTab}
        onTabChange={setActiveTab}
        theme={theme}
        onToggleTheme={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-5 grid gap-4 md:grid-cols-3">
          {statsCards.map(({ label, value, icon: Icon, accent }) => (
            <Card key={label} className="overflow-hidden border-0 bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-950">
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
                </div>
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${accent} text-white shadow-lg`}>
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="mb-5 flex w-full justify-start rounded-xl p-1 md:w-auto">
            <TabsTrigger value="capture">Registration</TabsTrigger>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="capture">
            <CaptureTab refreshAnalytics={refreshAnalytics} />
          </TabsContent>

          <TabsContent value="attendance">
            <AttendanceTab onAttendanceMarked={refreshAnalytics} />
          </TabsContent>

          <TabsContent value="analytics">
            <AnalyticsTab
              summary={summary}
              attendanceHistory={attendanceHistory}
              lastSync={lastSync}
              onRefresh={refreshAnalytics}
            />
          </TabsContent>
        </Tabs>

        <div className="mt-8 flex items-center justify-between rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            <span>Realtime monitoring</span>
          </div>
          <div>{lastSync ? `Last synced: ${lastSync}` : "Awaiting data"}</div>
        </div>
      </main>
    </div>
  );
}
