import { Download, RefreshCcw, TableProperties } from "lucide-react";
import { API_BASE } from "../lib/config";
import { Button } from "./ui/Button";
import { Badge } from "./ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/Card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/Table";

function formatTimestamp(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString([], {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return value;
  }
}

export default function AnalyticsTab({ summary, attendanceHistory, lastSync, onRefresh }) {
  const exportCsv = async () => {
    try {
      const response = await fetch(`${API_BASE}/analytics/export`);
      if (!response.ok) {
        throw new Error("Export request failed");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "attendance-export.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("CSV export failed:", error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Analytics dashboard</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{lastSync ? `Last refresh: ${lastSync}` : "Waiting for data"}</p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onRefresh}>
            <RefreshCcw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button type="button" onClick={exportCsv}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border border-slate-200 dark:border-slate-800">
          <CardHeader>
            <CardTitle>Registered</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{summary.total_registered ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="border border-slate-200 dark:border-slate-800">
          <CardHeader>
            <CardTitle>Present</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">{summary.present_today ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="border border-slate-200 dark:border-slate-800">
          <CardHeader>
            <CardTitle>Absent</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-amber-600 dark:text-amber-400">{summary.absent_today ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border border-slate-200 dark:border-slate-800">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>Attendance history</CardTitle>
            <CardDescription>Recent check-ins tracked by the recognition engine.</CardDescription>
          </div>
          <TableProperties className="h-5 w-5 text-slate-500 dark:text-slate-400" />
        </CardHeader>
        <CardContent className="p-0">
          <div className="max-h-[420px] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Confidence</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendanceHistory.length ? (
                  attendanceHistory.map((entry, index) => (
                    <TableRow key={`${entry.person_name || entry.name}-${entry.timestamp || index}`}>
                      <TableCell className="font-medium">{entry.person_name || entry.name || "Unknown"}</TableCell>
                      <TableCell>{formatTimestamp(entry.timestamp)}</TableCell>
                      <TableCell>{Number(entry.confidence_score || 0).toFixed(2)}%</TableCell>
                      <TableCell>
                        <Badge variant={entry.status === "present" ? "success" : entry.status === "late" ? "warning" : "secondary"}>
                          {entry.status || "present"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      No attendance logs captured yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
