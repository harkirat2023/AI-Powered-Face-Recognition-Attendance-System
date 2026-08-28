import React, { useState, useEffect } from "react";
import {
  GraduationCap,
  Plus,
  Users,
  ScanFace,
  Trash2,
  Edit2,
  Calendar,
  Clock,
  Loader2,
  CheckCircle2,
  XCircle,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Badge } from "../ui/Badge";
import { apiFetch } from "../../lib/api";

export default function ClassesTab({ onStartAttendanceWithClass, onNavigateToRegister }) {
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [name, setName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [section, setSection] = useState("Section A");
  const [semester, setSemester] = useState("Fall 2026");
  const [academicYear, setAcademicYear] = useState("2026-2027");
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [classList, studentList] = await Promise.all([
        apiFetch("/classes"),
        apiFetch("/students"),
      ]);
      setClasses(classList || []);
      setStudents(studentList || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingClass(null);
    setName("");
    setCourseCode("");
    setSection("Section A");
    setSemester("Fall 2026");
    setAcademicYear("2026-2027");
    setSelectedStudentIds([]);
    setShowModal(true);
  };

  const openEditModal = (cls) => {
    setEditingClass(cls);
    setName(cls.name);
    setCourseCode(cls.course_code);
    setSection(cls.section);
    setSemester(cls.semester);
    setAcademicYear(cls.academic_year);
    // Find enrolled students
    const enrolledIds = students.filter((s) => s.class_ids?.includes(cls.id)).map((s) => s.id);
    setSelectedStudentIds(enrolledIds);
    setShowModal(true);
  };

  const handleSaveClass = async (e) => {
    e.preventDefault();
    if (!name.trim() || !courseCode.trim()) return;

    setIsSaving(true);
    try {
      if (editingClass) {
        await apiFetch(`/classes/${editingClass.id}`, {
          method: "PUT",
          body: JSON.stringify({
            name: name.trim(),
            course_code: courseCode.trim(),
            section: section.trim(),
            semester: semester.trim(),
            academic_year: academicYear.trim(),
            student_ids: selectedStudentIds,
          }),
        });
      } else {
        await apiFetch("/classes", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            course_code: courseCode.trim(),
            section: section.trim(),
            semester: semester.trim(),
            academic_year: academicYear.trim(),
            student_ids: selectedStudentIds,
          }),
        });
      }
      setShowModal(false);
      loadData();
    } catch (err) {
      alert("Failed to save class: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClass = async (classId, className) => {
    if (!window.confirm(`Are you sure you want to delete ${className}?`)) return;
    try {
      await apiFetch(`/classes/${classId}`, { method: "DELETE" });
      loadData();
    } catch (err) {
      alert("Failed to delete class: " + err.message);
    }
  };

  const toggleStudentSelection = (stId) => {
    setSelectedStudentIds((prev) =>
      prev.includes(stId) ? prev.filter((id) => id !== stId) : [...prev, stId]
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Course & Class Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Organize course sections, assign student rosters, and initialize dedicated attendance sessions.
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Create New Class
        </Button>
      </div>

      {/* Classes Grid */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : classes.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls) => (
            <Card
              key={cls.id}
              className="border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between hover:shadow-md transition-all"
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 font-bold text-xs">
                    {cls.course_code}
                  </div>
                  <Badge variant="secondary" className="text-[10px]">
                    {cls.section}
                  </Badge>
                </div>
                <CardTitle className="text-base font-bold mt-2 truncate">
                  {cls.name}
                </CardTitle>
                <CardDescription className="text-xs">
                  {cls.semester} • {cls.academic_year}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4 pt-0">
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60 text-xs">
                  <div>
                    <span className="text-slate-400 text-[11px]">Enrolled</span>
                    <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      {cls.student_count} Students
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px]">Avg. Attendance</span>
                    <p className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {cls.avg_attendance_rate}%
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <Button
                    size="sm"
                    onClick={() => onStartAttendanceWithClass(cls)}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
                  >
                    <ScanFace className="mr-1.5 h-3.5 w-3.5" />
                    Start Attendance
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => openEditModal(cls)}
                    className="h-8 w-8 text-slate-600 hover:text-slate-900"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => handleDeleteClass(cls.id, cls.name)}
                    className="h-8 w-8 text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-dashed border-slate-300 dark:border-slate-800 text-center py-16">
          <CardContent className="space-y-3 max-w-sm mx-auto">
            <GraduationCap className="h-12 w-12 text-slate-400 mx-auto" />
            <h3 className="font-bold text-base text-slate-800 dark:text-slate-200">No classes created yet</h3>
            <p className="text-xs text-slate-500">
              Create a course section to assign students and conduct automated face recognition attendance sessions.
            </p>
            <Button
              onClick={openCreateModal}
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold mt-2"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Create First Class
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Create / Edit Class Dialog Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingClass ? "Edit Course Section" : "Create New Class / Section"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Course Name <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Database Management Systems"
                    className="rounded-xl text-xs"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Course Code <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    placeholder="e.g. CS301"
                    className="rounded-xl text-xs"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Section
                  </label>
                  <Input
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    placeholder="e.g. Section A"
                    className="rounded-xl text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Semester
                  </label>
                  <Input
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="e.g. Fall 2026"
                    className="rounded-xl text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Academic Year
                  </label>
                  <Input
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="e.g. 2026-2027"
                    className="rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Student Roster Selection */}
              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Assign Registered Students ({selectedStudentIds.length} selected)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedStudentIds.length === students.length) {
                        setSelectedStudentIds([]);
                      } else {
                        setSelectedStudentIds(students.map((s) => s.id));
                      }
                    }}
                    className="text-[11px] text-indigo-600 hover:underline"
                  >
                    {selectedStudentIds.length === students.length ? "Deselect All" : "Select All"}
                  </button>
                </div>

                {students.length > 0 ? (
                  <div className="max-h-40 overflow-y-auto rounded-xl border p-2 space-y-1 text-xs">
                    {students.map((st) => {
                      const isChecked = selectedStudentIds.includes(st.id);
                      return (
                        <div
                          key={st.id}
                          onClick={() => toggleStudentSelection(st.id)}
                          className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all ${
                            isChecked
                              ? "bg-indigo-50 text-indigo-900 font-semibold dark:bg-indigo-950 dark:text-indigo-200"
                              : "hover:bg-slate-50 dark:hover:bg-slate-800"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}}
                              className="rounded text-indigo-600"
                            />
                            <span>{st.name}</span>
                          </div>
                          <span className="text-[10px] text-slate-400">{st.student_id || "No ID"}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No registered students yet.</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Class"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
