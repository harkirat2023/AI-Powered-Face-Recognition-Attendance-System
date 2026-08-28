import React, { useState, useEffect } from "react";
import {
  Users,
  Search,
  Plus,
  Trash2,
  Image as ImageIcon,
  Camera,
  GraduationCap,
  Sparkles,
  Loader2,
  Calendar,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Badge } from "../ui/Badge";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "../ui/Table";
import { apiFetch } from "../../lib/api";
import useWebcam from "../../hooks/useWebcam";

export default function StudentsTab({ onNavigateToRegister }) {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedClassFilter, setSelectedClassFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  // Student Detail Modal state
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentDetail, setStudentDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Add Samples Modal state
  const [showAddSamples, setShowAddSamples] = useState(false);
  const [newSamples, setNewSamples] = useState([]);
  const [isAddingSamples, setIsAddingSamples] = useState(false);
  const { videoRef, status, startCamera, stopCamera, snapFrame } = useWebcam();

  const loadData = async () => {
    try {
      setLoading(true);
      const [stList, clList] = await Promise.all([
        apiFetch(`/students${search ? `?search=${encodeURIComponent(search)}` : ""}${selectedClassFilter !== "all" ? `&class_id=${selectedClassFilter}` : ""}`),
        apiFetch("/classes"),
      ]);
      setStudents(stList || []);
      setClasses(clList || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, selectedClassFilter]);

  const viewStudent = async (st) => {
    setSelectedStudent(st);
    setLoadingDetail(true);
    try {
      const detail = await apiFetch(`/students/${st.id}`);
      setStudentDetail(detail);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleDeleteStudent = async (studentId, studentName) => {
    if (!window.confirm(`Are you sure you want to delete ${studentName}? This will remove all face embeddings and attendance logs for this student.`)) {
      return;
    }

    try {
      await apiFetch(`/students/${studentId}`, { method: "DELETE" });
      setSelectedStudent(null);
      setStudentDetail(null);
      loadData();
    } catch (err) {
      alert("Failed to delete student: " + err.message);
    }
  };

  // Open add samples dialog
  const openAddSamplesModal = () => {
    setNewSamples([]);
    setShowAddSamples(true);
    startCamera().catch(() => {});
  };

  const handleCaptureNewSample = () => {
    const frame = snapFrame("image/jpeg", 0.9);
    if (!frame) return;
    setNewSamples((prev) => [...prev, frame]);
  };

  const handleUploadNewSamples = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        setNewSamples((prev) => [...prev, event.target.result]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const handleSaveExtraSamples = async () => {
    if (!selectedStudent || newSamples.length === 0) return;
    setIsAddingSamples(true);
    try {
      await apiFetch(`/students/${selectedStudent.id}/samples`, {
        method: "POST",
        body: JSON.stringify({ images: newSamples }),
      });
      setShowAddSamples(false);
      stopCamera();
      viewStudent(selectedStudent);
      loadData();
      alert("Face samples added and embeddings updated successfully!");
    } catch (err) {
      alert("Failed to add samples: " + err.message);
    } finally {
      setIsAddingSamples(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Enrolled Students Roster
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage registered students, view face profile samples, and track historical attendance.
          </p>
        </div>

        <Button
          onClick={onNavigateToRegister}
          className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Enroll New Student
        </Button>
      </div>

      {/* Filter Bar */}
      <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
        <CardContent className="p-3.5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student name or roll number..."
              className="pl-9 rounded-xl text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Filter Class:</span>
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 shadow-sm"
            >
              <option value="all">All Courses</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.course_code} - {cls.name} ({cls.section})
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Students Table */}
      <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70 dark:bg-slate-900/60">
                <TableHead className="text-xs font-bold">Student</TableHead>
                <TableHead className="text-xs font-bold">ID / Roll No</TableHead>
                <TableHead className="text-xs font-bold">Department</TableHead>
                <TableHead className="text-xs font-bold">Enrolled Classes</TableHead>
                <TableHead className="text-xs font-bold">Face Samples</TableHead>
                <TableHead className="text-xs font-bold">Attendance %</TableHead>
                <TableHead className="text-xs font-bold text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-xs text-slate-500">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-indigo-600 mb-2" />
                    Loading students...
                  </TableCell>
                </TableRow>
              ) : students.length > 0 ? (
                students.map((st) => (
                  <TableRow key={st.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                    <TableCell className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                      <div className="flex items-center gap-2.5">
                        {st.avatar_url ? (
                          <img src={st.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover border" />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 font-bold text-xs">
                            {st.name.charAt(0)}
                          </div>
                        )}
                        <div>
                          <p>{st.name}</p>
                          <p className="text-[10px] text-slate-400 font-normal">{st.email || "No email"}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                      {st.student_id || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                      {st.department || "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {st.class_names?.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {st.class_names.slice(0, 2).map((c, i) => (
                            <Badge key={i} variant="secondary" className="text-[9px]">
                              {c}
                            </Badge>
                          ))}
                          {st.class_names.length > 2 && (
                            <Badge variant="secondary" className="text-[9px]">
                              +{st.class_names.length - 2}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="success" className="text-[10px]">
                        ✓ {st.sample_count} Embeddings
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-semibold">
                      <span className={st.attendance_rate >= 75 ? "text-emerald-600" : st.attendance_rate >= 50 ? "text-amber-600" : "text-rose-600"}>
                        {st.attendance_rate}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => viewStudent(st)}
                          className="h-8 px-2.5 text-xs text-indigo-600 dark:text-indigo-400 font-medium"
                        >
                          View Profile
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteStudent(st.id, st.name)}
                          className="h-8 px-2 text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-xs text-slate-500">
                    <Users className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                    No students found matching current filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Student Profile Details Dialog Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 max-h-[90vh] overflow-y-auto space-y-6">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-500 to-cyan-500 text-white font-bold text-lg shadow-md">
                  {selectedStudent.name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {selectedStudent.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    ID: {selectedStudent.student_id || "N/A"} • {selectedStudent.department || "Dept"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="py-12 text-center text-xs text-slate-500">
                <Loader2 className="h-6 w-6 animate-spin mx-auto text-indigo-600 mb-2" />
                Loading profile & vector samples...
              </div>
            ) : studentDetail ? (
              <div className="space-y-5">
                {/* Metrics */}
                <div className="grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60 text-center">
                  <div>
                    <p className="text-xs text-slate-400">Attendance Rate</p>
                    <p className="text-xl font-bold text-emerald-600 mt-1">
                      {studentDetail.attendance_rate}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Classes Attended</p>
                    <p className="text-xl font-bold text-slate-800 dark:text-slate-200 mt-1">
                      {studentDetail.total_present} / {studentDetail.total_classes_held}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Face Embeddings</p>
                    <p className="text-xl font-bold text-indigo-600 mt-1">
                      {studentDetail.sample_count} Samples
                    </p>
                  </div>
                </div>

                {/* Face Samples Gallery */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Face Recognition Samples ({studentDetail.samples?.length || 0})
                    </h4>
                    <Button
                      size="sm"
                      onClick={openAddSamplesModal}
                      className="h-7 text-[11px] bg-indigo-600 text-white"
                    >
                      <Camera className="mr-1 h-3 w-3" />
                      Add More Samples
                    </Button>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {studentDetail.samples?.map((s, idx) => (
                      <div key={s.id || idx} className="rounded-xl overflow-hidden border aspect-square bg-slate-100 dark:bg-slate-950">
                        {s.thumbnail_url ? (
                          <img src={s.thumbnail_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-[10px] text-slate-400">
                            Vector #{idx + 1}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Session Logs */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Recent Attendance Logs
                  </h4>
                  <div className="max-h-40 overflow-y-auto rounded-xl border divide-y text-xs">
                    {studentDetail.recent_attendance?.length > 0 ? (
                      studentDetail.recent_attendance.map((att, i) => (
                        <div key={i} className="flex items-center justify-between p-2.5">
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-slate-200">{att.class_name}</p>
                            <p className="text-[10px] text-slate-400">{att.date}</p>
                          </div>
                          <Badge variant={att.status === "present" ? "success" : "danger"} className="text-[10px] capitalize">
                            {att.status} ({att.confidence}%)
                          </Badge>
                        </div>
                      ))
                    ) : (
                      <p className="p-4 text-center text-slate-400 text-xs">No session records yet.</p>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Add Samples Modal */}
      {showAddSamples && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                Add Face Samples for {selectedStudent?.name}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowAddSamples(false);
                  stopCamera();
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <div className="relative overflow-hidden rounded-2xl border bg-slate-950 aspect-[4/3]">
              <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover -scale-x-100" />
            </div>

            <div className="flex gap-2">
              <Button onClick={handleCaptureNewSample} className="flex-1 bg-indigo-600 text-white text-xs">
                <Camera className="mr-1.5 h-4 w-4" />
                Capture Photo ({newSamples.length})
              </Button>
              <label className="cursor-pointer inline-flex items-center justify-center rounded-xl border px-3 text-xs font-semibold">
                Upload
                <input type="file" accept="image/*" multiple onChange={handleUploadNewSamples} className="hidden" />
              </label>
            </div>

            {newSamples.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5">
                {newSamples.map((img, i) => (
                  <img key={i} src={img} alt="" className="h-16 w-full rounded-lg object-cover border" />
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowAddSamples(false);
                  stopCamera();
                }}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                disabled={newSamples.length === 0 || isAddingSamples}
                onClick={handleSaveExtraSamples}
                className="bg-indigo-600 text-white text-xs"
              >
                {isAddingSamples ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save & Update Embeddings"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
