import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  ScanFace,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Users,
  Activity,
  Plus,
  Play,
  Square,
  Sparkles,
  Loader2,
  Volume2,
  VolumeX,
  RotateCcw,
  Check,
  Search,
  FileCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Input } from "../ui/Input";
import { WS_BASE } from "../../lib/config";
import { apiFetch } from "../../lib/api";
import useWebcam from "../../hooks/useWebcam";
import { useProfessorAuth } from "../auth/ClerkAuthProvider";

export default function AttendanceTab({ selectedClassPreset, onClearPreset, onAttendanceMarked }) {
  const auth = useProfessorAuth();
  const { videoRef, status, startCamera, stopCamera, snapFrame, hasPermission } = useWebcam();
  const socketRef = useRef(null);

  // Class Selection / Session Creation State
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState(selectedClassPreset?.id || "");
  const [room, setRoom] = useState("Lecture Hall 402");
  const [activeSession, setActiveSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isStartingSession, setIsStartingSession] = useState(false);

  // Live Recognition State
  const [isScannerRunning, setIsScannerRunning] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState("idle");
  const [detections, setDetections] = useState([]);
  const [recognizedFeed, setRecognizedFeed] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [manualSearch, setManualSearch] = useState("");

  // Load classes and active session on mount
  useEffect(() => {
    const init = async () => {
      try {
        setLoading(true);
        const [classList, active] = await Promise.all([
          apiFetch("/classes"),
          apiFetch("/sessions/active").catch(() => null),
        ]);
        setClasses(classList || []);
        if (selectedClassPreset) {
          setSelectedClassId(selectedClassPreset.id);
        } else if (classList?.length > 0 && !selectedClassId) {
          setSelectedClassId(classList[0].id);
        }

        if (active) {
          setActiveSession(active);
          setRecognizedFeed(active.records || []);
        }
      } catch (err) {
        console.error("Init attendance error:", err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [selectedClassPreset]);

  // Start/Stop Camera when session state changes
  useEffect(() => {
    if (activeSession) {
      startCamera().catch(() => {});
    } else {
      stopCamera();
    }
  }, [activeSession, startCamera, stopCamera]);

  // WebSocket Connection Lifecycle
  useEffect(() => {
    if (!activeSession || !hasPermission || !isScannerRunning) {
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
      setConnectionStatus("idle");
      return;
    }

    const wsUrl = `${WS_BASE}/sessions/ws/${activeSession.id}?user_id=${encodeURIComponent(auth.userId)}`;
    const ws = new WebSocket(wsUrl);
    socketRef.current = ws;
    setConnectionStatus("connecting");

    ws.onopen = () => {
      setConnectionStatus("online");
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (Array.isArray(payload.faces)) {
          setDetections(payload.faces);
        }

        if (Array.isArray(payload.attendance_marked) && payload.attendance_marked.length > 0) {
          payload.attendance_marked.forEach((marked) => {
            setRecognizedFeed((prev) => {
              if (prev.some((r) => r.student_id === marked.student_id)) return prev;
              return [
                {
                  id: marked.student_id,
                  student_id: marked.student_id,
                  student_name: marked.person_name,
                  student_code: marked.student_code,
                  status: "present",
                  confidence: marked.confidence_score,
                  recognized_at: marked.timestamp,
                  is_manual: false,
                },
                ...prev,
              ];
            });

            // Play subtle chime if sound enabled
            if (soundEnabled) {
              try {
                const ctx = new (window.AudioContext || window.webkitAudioContext)();
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
                osc.frequency.setValueAtTime(880.0, ctx.currentTime + 0.08); // A5
                gain.gain.setValueAtTime(0.15, ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
                osc.start();
                osc.stop(ctx.currentTime + 0.25);
              } catch {}
            }
          });

          // Refresh parent analytics KPI counters
          onAttendanceMarked?.();
        }
      } catch (err) {
        console.warn("WS parse error:", err);
      }
    };

    ws.onerror = () => setConnectionStatus("error");
    ws.onclose = () => setConnectionStatus("offline");

    return () => {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    };
  }, [activeSession, hasPermission, isScannerRunning, auth.userId, soundEnabled, onAttendanceMarked]);

  // Frame Streaming Loop via WebSocket
  useEffect(() => {
    if (!activeSession || !hasPermission || !isScannerRunning || !videoRef.current || !socketRef.current) {
      return;
    }

    const interval = setInterval(() => {
      const socket = socketRef.current;
      const video = videoRef.current;

      if (!socket || socket.readyState !== WebSocket.OPEN || !video || video.readyState < 2) {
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
        })
      );
    }, 280);

    return () => clearInterval(interval);
  }, [activeSession, hasPermission, isScannerRunning, videoRef]);

  // Draw Face Bounding Boxes Overlay
  useEffect(() => {
    const video = videoRef.current;
    const canvas = document.getElementById("live-attendance-overlay");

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
      const left = Number(box.left || 0);
      const top = Number(box.top || 0);
      const right = Number(box.right || width);
      const bottom = Number(box.bottom || height);
      const w = Math.abs(right - left);
      const h = Math.abs(bottom - top);

      ctx.lineWidth = 3;
      ctx.strokeStyle = face.is_known ? "#22c55e" : "#ef4444";
      ctx.strokeRect(left, top, w, h);

      // Label background
      ctx.fillStyle = face.is_known ? "rgba(34, 197, 94, 0.9)" : "rgba(239, 68, 68, 0.9)";
      ctx.fillRect(left, Math.max(0, top - 24), w, 24);

      // Text label
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px sans-serif";
      const label = face.is_known
        ? `${face.name} (${face.confidence}%)`
        : "Unknown Face";
      ctx.fillText(label, left + 6, Math.max(16, top - 7));
    });
  }, [detections, videoRef]);

  // Start New Session Action
  const handleStartSession = async () => {
    if (!selectedClassId) {
      alert("Please select a course / section to start attendance for.");
      return;
    }

    setIsStartingSession(true);
    try {
      const session = await apiFetch("/sessions", {
        method: "POST",
        body: JSON.stringify({
          class_id: selectedClassId,
          room,
          date: new Date().toISOString().split("T")[0],
          start_time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        }),
      });
      setActiveSession(session);
      setRecognizedFeed(session.records || []);
    } catch (err) {
      alert("Failed to start session: " + err.message);
    } finally {
      setIsStartingSession(false);
    }
  };

  // Complete / Close Session Action
  const handleCompleteSession = async () => {
    if (!activeSession) return;
    if (!window.confirm("End this attendance session and finalize records?")) return;

    try {
      await apiFetch(`/sessions/${activeSession.id}/complete`, { method: "POST" });
      setActiveSession(null);
      setDetections([]);
      setRecognizedFeed([]);
      onAttendanceMarked?.();
      onClearPreset?.();
      alert("Attendance session completed and saved successfully.");
    } catch (err) {
      alert("Failed to close session: " + err.message);
    }
  };

  // Manual Status Override Action
  const handleManualOverride = async (studentId, newStatus) => {
    if (!activeSession) return;
    try {
      const updatedSess = await apiFetch(`/sessions/${activeSession.id}/manual-override`, {
        method: "POST",
        body: JSON.stringify({
          student_id: studentId,
          status: newStatus,
          reason: "Professor manual correction",
        }),
      });
      setActiveSession(updatedSess);
      setRecognizedFeed(updatedSess.records || []);
      onAttendanceMarked?.();
    } catch (err) {
      alert("Failed to update status: " + err.message);
    }
  };

  const presentCount = recognizedFeed.filter((r) => r.status === "present" || r.status === "late").length;
  const expectedCount = activeSession?.expected_students || 0;
  const attendanceRate = expectedCount > 0 ? ((presentCount / expectedCount) * 100).toFixed(1) : "0.0";

  // Pre-Session Launcher View
  if (!activeSession) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-md">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400 mb-2 shadow-inner">
              <ScanFace className="h-7 w-7" />
            </div>
            <CardTitle className="text-xl font-bold">Start Live Attendance Session</CardTitle>
            <CardDescription>
              Select your class section to initiate instant webcam face recognition.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5 pt-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Select Course / Section <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 shadow-sm"
              >
                <option value="">-- Choose Course Section --</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.course_code} • {cls.name} ({cls.section}) — {cls.student_count} Enrolled
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Lecture Hall / Room
                </label>
                <Input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="e.g. Hall 402"
                  className="rounded-xl text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Session Date & Time
                </label>
                <Input
                  disabled
                  value={`${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })} • ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
                  className="rounded-xl text-xs bg-slate-50 dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-indigo-50/70 p-4 dark:bg-indigo-950/40 text-xs text-indigo-900 dark:text-indigo-200 space-y-1.5">
              <div className="flex items-center gap-2 font-bold">
                <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>Class-Filtered Realtime Recognition:</span>
              </div>
              <p className="text-[11px] text-indigo-800 dark:text-indigo-300">
                Camera frames are compared exclusively against the registered face vectors of the selected class, ensuring sub-millisecond recognition speeds and zero cross-class false positives.
              </p>
            </div>

            <Button
              disabled={!selectedClassId || isStartingSession}
              onClick={handleStartSession}
              className="w-full bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-700 hover:to-cyan-700 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-600/25 py-5"
            >
              {isStartingSession ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Play className="mr-2 h-4 w-4 fill-current" />
              )}
              Initialize & Start Live Camera Scanner
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Active Session Live Camera & Split View
  return (
    <div className="space-y-6">
      {/* Session Topbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-bold text-xs">
            LIVE
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                {activeSession.course_code} • {activeSession.class_name}
              </h3>
              <Badge variant="secondary" className="text-[10px]">
                {activeSession.section}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Room: {activeSession.room || "Hall"} • Started: {activeSession.start_time}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="text-xs"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-slate-400" />}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsScannerRunning(!isScannerRunning)}
            className="text-xs"
          >
            {isScannerRunning ? "Pause Camera" : "Resume Camera"}
          </Button>

          <Button
            size="sm"
            onClick={handleCompleteSession}
            className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm"
          >
            <Square className="mr-1.5 h-3.5 w-3.5 fill-current" />
            End Session
          </Button>
        </div>
      </div>

      {/* Main Split: Camera Feed (Left) & Live Feed & Stats (Right) */}
      <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        {/* Left: High-Def Video with Bounding Box Canvas */}
        <div className="space-y-3">
          <Card className="border-slate-200/80 dark:border-slate-800 shadow-md overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Live Video Scanner
              </span>
              <div className="flex items-center gap-2">
                <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <Badge variant={connectionStatus === "online" ? "success" : "secondary"} className="text-[9px]">
                  {connectionStatus.toUpperCase()}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-3">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-950 border border-slate-800">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-cover -scale-x-100"
                />
                <canvas
                  id="live-attendance-overlay"
                  className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100"
                />

                {!hasPermission && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 p-4 text-center text-white text-xs">
                    <Camera className="h-8 w-8 text-cyan-400 mb-2 animate-pulse" />
                    <p className="font-semibold">Starting camera...</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Live Session Statistics & Real-time Check-ins */}
        <div className="space-y-4">
          {/* Live Counter Card */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-100/80 p-3 dark:bg-slate-900 text-center text-xs">
            <div className="rounded-xl bg-white p-2.5 dark:bg-slate-950 shadow-sm">
              <p className="text-[10px] text-slate-400 font-semibold uppercase">Present</p>
              <p className="text-2xl font-black text-emerald-600 mt-0.5">{presentCount}</p>
            </div>
            <div className="rounded-xl bg-white p-2.5 dark:bg-slate-950 shadow-sm">
              <p className="text-[10px] text-slate-400 font-semibold uppercase">Expected</p>
              <p className="text-2xl font-black text-slate-800 dark:text-slate-200 mt-0.5">{expectedCount}</p>
            </div>
            <div className="rounded-xl bg-white p-2.5 dark:bg-slate-950 shadow-sm">
              <p className="text-[10px] text-slate-400 font-semibold uppercase">Rate</p>
              <p className="text-2xl font-black text-indigo-600 mt-0.5">{attendanceRate}%</p>
            </div>
          </div>

          {/* Real-time Recognition Activity Feed */}
          <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Recognized Students ({recognizedFeed.length})
              </CardTitle>
            </CardHeader>

            <CardContent className="p-3">
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {recognizedFeed.length > 0 ? (
                  recognizedFeed.map((rec, i) => (
                    <div
                      key={rec.student_id || i}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-bold text-xs">
                          ✓
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 dark:text-slate-200">{rec.student_name}</p>
                          <p className="text-[10px] text-slate-400">
                            {rec.student_code ? `ID: ${rec.student_code} • ` : ""}
                            {new Date(rec.recognized_at || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <Badge variant="success" className="text-[9px]">
                          {rec.confidence ? `${rec.confidence}%` : "Verified"}
                        </Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400 text-xs">
                    <Activity className="h-6 w-6 text-slate-300 mb-1.5 animate-pulse" />
                    <span>Awaiting student faces in camera feed...</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
