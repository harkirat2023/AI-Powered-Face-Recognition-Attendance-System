import React, { useState, useEffect, useRef } from "react";
import {
  Camera,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  Trash2,
  RotateCcw,
  Loader2,
  ChevronRight,
  ChevronLeft,
  UserCheck,
  ShieldAlert,
  GraduationCap,
} from "lucide-react";
import confetti from "canvas-confetti";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Badge } from "../ui/Badge";
import { apiFetch } from "../../lib/api";
import useWebcam from "../../hooks/useWebcam";

export default function RegistrationWizard({ onComplete, onNavigate }) {
  const { videoRef, status, startCamera, stopCamera, snapFrame, hasPermission } = useWebcam();

  // Wizard Step (1: Info, 2: Capture, 3: Validate, 4: Complete)
  const [step, setStep] = useState(1);

  // Form state
  const [name, setName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("Computer Science");
  const [selectedClasses, setSelectedClasses] = useState([]);
  const [availableClasses, setAvailableClasses] = useState([]);

  // Samples state (list of { id, dataUrl, isValid, message, sharpness, warnings, isDuplicate })
  const [samples, setSamples] = useState([]);
  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [submitError, setSubmitError] = useState(null);

  // Load classes for assignment
  useEffect(() => {
    apiFetch("/classes")
      .then((data) => setAvailableClasses(data || []))
      .catch((err) => console.error(err));
  }, []);

  // Manage camera on Step 2
  useEffect(() => {
    if (step === 2) {
      startCamera().catch(() => {});
    } else {
      stopCamera();
    }
  }, [step, startCamera, stopCamera]);

  const handleSnap = () => {
    const frame = snapFrame("image/jpeg", 0.9);
    if (!frame) return;

    if (samples.length >= 10) {
      alert("Maximum 10 samples reached.");
      return;
    }

    const newSample = {
      id: Date.now() + Math.random(),
      dataUrl: frame,
      isValid: null,
      message: "Pending validation",
      sharpness: 0,
      warnings: [],
    };
    setSamples((prev) => [...prev, newSample]);
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        setSamples((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            dataUrl: event.target.result,
            isValid: null,
            message: "Pending validation",
            sharpness: 0,
            warnings: [],
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const removeSample = (id) => {
    setSamples((prev) => prev.filter((s) => s.id !== id));
  };

  // Run validation & duplicate detection
  const runValidation = async () => {
    if (samples.length < 1) {
      alert("Please capture or upload at least 1 face sample (3-5 recommended).");
      return;
    }

    setIsValidating(true);
    setDuplicateWarning(null);
    setSubmitError(null);

    try {
      const validatedList = await Promise.all(
        samples.map(async (s) => {
          try {
            const val = await apiFetch("/students/validate-image", {
              method: "POST",
              body: JSON.stringify({ image: s.dataUrl }),
            });
            return {
              ...s,
              isValid: val.is_valid,
              message: val.message,
              sharpness: val.sharpness_score,
              warnings: val.warnings || [],
            };
          } catch (e) {
            return {
              ...s,
              isValid: false,
              message: e.message || "Validation failed",
              sharpness: 0,
              warnings: [],
            };
          }
        })
      );

      setSamples(validatedList);

      // Check for duplicate faces
      const validImages = validatedList.filter((s) => s.isValid).map((s) => s.dataUrl);
      if (validImages.length > 0) {
        const dupCheck = await apiFetch("/students/check-duplicate", {
          method: "POST",
          body: JSON.stringify({ images: validImages }),
        });

        if (dupCheck.has_duplicate && dupCheck.match) {
          setDuplicateWarning(dupCheck.match);
        }
      }

      setStep(3);
    } catch (err) {
      console.error(err);
      alert("Error validating face samples: " + err.message);
    } finally {
      setIsValidating(false);
    }
  };

  // Final Registration & Vector Profile Creation
  const handleFinalRegister = async () => {
    if (duplicateWarning) {
      alert("Cannot register: Face belongs to an existing registered student.");
      return;
    }

    const validImages = samples.filter((s) => s.isValid).map((s) => s.dataUrl);
    if (validImages.length < 1) {
      alert("At least 1 valid face sample is required.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await apiFetch("/students/register", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          student_id: studentId.trim(),
          email: email.trim(),
          department: department.trim(),
          class_ids: selectedClasses,
          images: validImages,
        }),
      });

      // Confetti celebration
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {}

      setStep(4);
    } catch (err) {
      console.error(err);
      setSubmitError(err.message || "Registration failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetWizard = () => {
    setName("");
    setStudentId("");
    setEmail("");
    setSelectedClasses([]);
    setSamples([]);
    setDuplicateWarning(null);
    setSubmitError(null);
    setStep(1);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Step Indicator */}
      <div className="grid grid-cols-4 gap-2 rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900 shadow-sm">
        {[
          { num: 1, title: "Student Info" },
          { num: 2, title: "Face Samples" },
          { num: 3, title: "Validation" },
          { num: 4, title: "Complete" },
        ].map(({ num, title }) => (
          <div
            key={num}
            className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
              step === num
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                : step > num
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "text-slate-400 dark:text-slate-500"
            }`}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                step === num
                  ? "bg-white text-indigo-600"
                  : step > num
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
              }`}
            >
              {step > num ? "✓" : num}
            </span>
            <span className="hidden sm:inline">{title}</span>
          </div>
        ))}
      </div>

      {/* Step 1: Personal Info */}
      {step === 1 && (
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-md">
          <CardHeader>
            <CardTitle className="text-lg">Step 1 — Student Details</CardTitle>
            <CardDescription>Enter the personal information and course assignments for the new student.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="rounded-xl"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Student ID / Roll Number
                </label>
                <Input
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="e.g. CS-2026-042"
                  className="rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Address
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. rahul.s@university.edu"
                  className="rounded-xl"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Department
                </label>
                <Input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Computer Science & Engineering"
                  className="rounded-xl"
                />
              </div>
            </div>

            {/* Course Section Assignment */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>Assign to Course Sections</span>
                <span className="text-[11px] text-slate-400 font-normal">Optional</span>
              </label>

              {availableClasses.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {availableClasses.map((cls) => {
                    const isSelected = selectedClasses.includes(cls.id);
                    return (
                      <div
                        key={cls.id}
                        onClick={() => {
                          setSelectedClasses((prev) =>
                            isSelected ? prev.filter((id) => id !== cls.id) : [...prev, cls.id]
                          );
                        }}
                        className={`flex cursor-pointer items-center justify-between p-3 rounded-xl border text-xs transition-all ${
                          isSelected
                            ? "border-indigo-600 bg-indigo-50/70 font-semibold text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200"
                            : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-850"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <GraduationCap className="h-4 w-4 text-indigo-500" />
                          <span>{cls.course_code} • {cls.name}</span>
                        </div>
                        <Badge variant={isSelected ? "default" : "secondary"} className="text-[10px]">
                          {cls.section}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">No courses created yet. You can assign classes later.</p>
              )}
            </div>

            <div className="flex justify-end pt-4">
              <Button
                type="button"
                disabled={!name.trim()}
                onClick={() => setStep(2)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
              >
                Proceed to Face Capture
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Capture Face Samples */}
      {step === 2 && (
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-lg">Step 2 — Capture Face Samples for {name}</CardTitle>
              <CardDescription>
                Provide 3–5 face photos (5 recommended) with neutral and slight angle variations.
              </CardDescription>
            </div>
            <Badge variant={samples.length >= 3 ? "success" : "secondary"}>
              {samples.length} / 5 Recommended
            </Badge>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              {/* Left: Camera Feed with Guide Oval */}
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 aspect-[4/3] flex items-center justify-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-full w-full object-cover -scale-x-100"
                  />

                  {/* Face Positioning Oval Guide */}
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-56 w-44 rounded-[50%] border-2 border-dashed border-cyan-400/70 shadow-[0_0_20px_rgba(34,211,238,0.2)]" />
                  </div>

                  {!hasPermission && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 p-4 text-center text-white text-xs">
                      <Camera className="h-8 w-8 text-cyan-400 mb-2 animate-pulse" />
                      <p className="font-semibold">Starting camera...</p>
                      <p className="text-slate-400 mt-1">Please allow camera permissions in your browser.</p>
                    </div>
                  )}
                </div>

                {/* Capture & Upload Buttons */}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={handleSnap}
                    disabled={!hasPermission}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-md shadow-indigo-600/25"
                  >
                    <Camera className="mr-2 h-4 w-4" />
                    Capture Photo ({samples.length})
                  </Button>

                  <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
                    <UploadCloud className="h-4 w-4 text-indigo-500" />
                    Upload Files
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Right: Captured Samples Preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Face Samples ({samples.length})
                  </span>
                  {samples.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSamples([])}
                      className="text-xs text-rose-500 hover:underline"
                    >
                      Clear All
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 max-h-[300px] overflow-y-auto p-1">
                  {samples.map((s, idx) => (
                    <div
                      key={s.id}
                      className="group relative aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950"
                    >
                      <img src={s.dataUrl} alt={`Sample ${idx + 1}`} className="h-full w-full object-cover" />
                      <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => removeSample(s.id)}
                          className="rounded-full bg-rose-600 p-1.5 text-white hover:bg-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="absolute bottom-1 left-1 rounded bg-slate-900/70 px-1 py-0.5 text-[9px] text-white">
                        #{idx + 1}
                      </span>
                    </div>
                  ))}

                  {Array.from({ length: Math.max(0, 5 - samples.length) }).map((_, i) => (
                    <div
                      key={`empty-${i}`}
                      className="aspect-square rounded-xl border border-dashed border-slate-300 dark:border-slate-800 flex flex-col items-center justify-center text-[10px] text-slate-400"
                    >
                      <span>Slot {samples.length + i + 1}</span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">Tips for Best Recognition:</p>
                  <ul className="list-disc list-inside mt-1 space-y-0.5 text-[11px]">
                    <li>Ensure good front-facing illumination</li>
                    <li>Include a slight left & right turn sample</li>
                    <li>Avoid heavy backlighting or motion blur</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button variant="outline" onClick={() => setStep(1)} className="rounded-xl text-xs">
                <ChevronLeft className="mr-1 h-4 w-4" />
                Back to Details
              </Button>
              <Button
                disabled={samples.length < 1 || isValidating}
                onClick={runValidation}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold"
              >
                {isValidating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Validating & Checking Duplicates...
                  </>
                ) : (
                  <>
                    Validate Samples
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Validation & Duplicate Check */}
      {step === 3 && (
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-md">
          <CardHeader>
            <CardTitle className="text-lg">Step 3 — Quality Validation & Duplicate Check</CardTitle>
            <CardDescription>
              Verify that face samples are sharp, valid, and unique before building the recognition profile.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Duplicate Warning Alert */}
            {duplicateWarning ? (
              <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 dark:border-rose-900/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200">
                <ShieldAlert className="h-6 w-6 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-bold text-sm">Duplicate Registration Detected</h4>
                  <p className="text-xs">
                    This face matches an already registered student:{" "}
                    <strong>{duplicateWarning.existing_student_name}</strong>{" "}
                    {duplicateWarning.existing_student_code && `(ID: ${duplicateWarning.existing_student_code})`}.
                  </p>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300 mt-1">
                    Similarity Match: {duplicateWarning.similarity}% (Confidence). To prevent identity fraud, duplicate registrations are blocked.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 text-xs">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>
                  <strong>Unique Identity Verified:</strong> No duplicate face found across the student database.
                </span>
              </div>
            )}

            {/* Validation Breakdown Cards */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Sample Validation Breakdown
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                {samples.map((s, idx) => (
                  <div
                    key={s.id}
                    className={`flex items-start gap-3 p-3 rounded-xl border text-xs ${
                      s.isValid
                        ? "border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/50"
                        : "border-rose-200 bg-rose-50/50 dark:border-rose-900/40 dark:bg-rose-950/20"
                    }`}
                  >
                    <img src={s.dataUrl} alt="" className="h-14 w-14 rounded-lg object-cover border" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 dark:text-slate-200">Sample #{idx + 1}</span>
                        <Badge variant={s.isValid ? "success" : "danger"} className="text-[9px]">
                          {s.isValid ? "Valid" : "Invalid"}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {s.message}
                      </p>
                      {s.warnings?.length > 0 && (
                        <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
                          ⚠️ {s.warnings[0]}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {submitError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
                {submitError}
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button variant="outline" onClick={() => setStep(2)} className="rounded-xl text-xs">
                <ChevronLeft className="mr-1 h-4 w-4" />
                Retake Samples
              </Button>
              <Button
                disabled={Boolean(duplicateWarning) || samples.filter((s) => s.isValid).length < 1 || isSubmitting}
                onClick={handleFinalRegister}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/30"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating Face Profile & Embeddings...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-1.5 h-4 w-4" />
                    Register Student & Build Profile
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Success & Confirmation */}
      {step === 4 && (
        <Card className="border-slate-200/80 dark:border-slate-800 text-center py-10 shadow-lg">
          <CardContent className="space-y-4 max-w-md mx-auto">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300 shadow-lg shadow-emerald-500/20">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Student Enrolled Successfully!
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <strong>{name}</strong> is now registered with {samples.filter((s) => s.isValid).length} vector embeddings.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Student ID:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{studentId || "N/A"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Department:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{department}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Recognition Status:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">Active & Ready</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                onClick={() => onNavigate("attendance")}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold"
              >
                <Camera className="mr-1.5 h-4 w-4" />
                Start Attendance Now
              </Button>
              <Button
                variant="outline"
                onClick={resetWizard}
                className="flex-1 rounded-xl text-xs"
              >
                <UserCheck className="mr-1.5 h-4 w-4" />
                Enroll Another Student
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
