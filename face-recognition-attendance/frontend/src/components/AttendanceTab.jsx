import { useEffect, useRef, useState } from "react";
import { Activity, ShieldAlert } from "lucide-react";
import useWebcam from "../hooks/useWebcam";
import { WS_BASE } from "../lib/config";
import { Button } from "./ui/Button";
import { Badge } from "./ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/Card";

const API_URL = `${WS_BASE}/recognize`;

export default function AttendanceTab({ onAttendanceMarked }) {
  const { videoRef, status, startCamera, stopCamera, hasPermission } = useWebcam();
  const socketRef = useRef(null);
  const [isLive, setIsLive] = useState(true);
  const [detections, setDetections] = useState([]);
  const [recentEvents, setRecentEvents] = useState([]);
  const [connectionState, setConnectionState] = useState("connecting");

  useEffect(() => {
    startCamera().catch(() => {});
    return () => {
      stopCamera();
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [startCamera, stopCamera]);

  useEffect(() => {
    if (!hasPermission || !isLive) {
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
      setConnectionState("idle");
      return undefined;
    }

    const socket = new WebSocket(API_URL);
    socketRef.current = socket;
    setConnectionState("connecting");

    socket.onopen = () => {
      setConnectionState("online");
    };

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);

        if (Array.isArray(payload.faces)) {
          setDetections(payload.faces);
        }

        if (Array.isArray(payload.attendance_marked) && payload.attendance_marked.length) {
          const nextEntries = payload.attendance_marked.map((entry) => ({
            name: entry.person_name || entry.name || "Unknown",
            timestamp: new Date(entry.timestamp || Date.now()).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            confidence: Number(entry.confidence_score || 0).toFixed(2),
          }));

          setRecentEvents((current) => [...nextEntries, ...current].slice(0, 8));
          onAttendanceMarked?.();
        }
      } catch (error) {
        console.warn("Invalid WS payload:", error);
      }
    };

    socket.onerror = () => {
      setConnectionState("error");
    };

    socket.onclose = () => {
      setConnectionState("offline");
    };

    return () => {
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close();
      }
    };
  }, [hasPermission, isLive, onAttendanceMarked]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = document.getElementById("attendance-overlay");

    if (!video || !canvas || !detections.length) {
      if (canvas) {
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const ctx = canvas.getContext("2d");
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;

    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);

    detections.forEach((face) => {
      const box = face.box || {};
      const left = Number(box.left || 0) * width;
      const top = Number(box.top || 0) * height;
      const right = Number(box.right || width) * width;
      const bottom = Number(box.bottom || height) * height;
      const x = Math.min(left, right);
      const y = Math.min(top, bottom);
      const w = Math.abs(right - left);
      const h = Math.abs(bottom - top);

      ctx.lineWidth = 3;
      ctx.strokeStyle = face.is_known ? "#22c55e" : "#ef4444";
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = face.is_known ? "#22c55e" : "#ef4444";
      ctx.font = "600 16px sans-serif";
      ctx.fillText(face.name || "Unknown", x, Math.max(20, y - 8));
    });
  }, [detections, videoRef]);

  useEffect(() => {
    if (!hasPermission || !isLive || !videoRef.current || !socketRef.current) {
      return undefined;
    }

    const interval = setInterval(() => {
      const socket = socketRef.current;
      const video = videoRef.current;

      if (!socket || socket.readyState !== WebSocket.OPEN || !video) {
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      socket.send(
        JSON.stringify({
          type: "frame",
          image: canvas.toDataURL("image/jpeg", 0.7),
        }),
      );
    }, 260);

    return () => clearInterval(interval);
  }, [hasPermission, isLive, videoRef]);

  return (
    <div className="grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
      <Card className="overflow-hidden border border-slate-200 dark:border-slate-800">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle>Live recognition</CardTitle>
            <CardDescription>Real-time attendance scanning with confidence tracking.</CardDescription>
          </div>
          <Badge variant={connectionState === "online" ? "success" : connectionState === "error" ? "danger" : "secondary"}>
            {connectionState}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
            <video ref={videoRef} autoPlay muted playsInline className="h-[420px] w-full object-cover" />
            <canvas id="attendance-overlay" className="pointer-events-none absolute inset-0 h-full w-full" />
            {!hasPermission && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-sm text-slate-100">
                Camera permission is required for live recognition.
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => setIsLive((current) => !current)}>
              {isLive ? "Pause scanner" : "Resume scanner"}
            </Button>
            <Badge variant={status === "live" ? "success" : "secondary"}>{status.toUpperCase()}</Badge>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-slate-200 dark:border-slate-800">
        <CardHeader>
          <CardTitle>Recent attendance</CardTitle>
          <CardDescription>Live activity feed from verified matches.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {recentEvents.length ? (
            recentEvents.map((event, index) => (
              <div key={`${event.name}-${index}`} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                    {event.name?.charAt(0)?.toUpperCase() || "U"}
                  </div>
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{event.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{event.timestamp}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-300">
                    <Activity className="h-3.5 w-3.5" />
                    {event.confidence}%
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="flex min-h-[160px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
              <ShieldAlert className="mb-2 h-5 w-5 text-amber-500" />
              Awaiting attendance match signals.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
