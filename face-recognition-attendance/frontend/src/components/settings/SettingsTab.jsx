import React, { useState, useEffect } from "react";
import {
  Settings,
  Sliders,
  ShieldCheck,
  Save,
  CheckCircle2,
  Lock,
  Loader2,
  AlertCircle,
  Database,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Badge } from "../ui/Badge";
import { apiFetch } from "../../lib/api";
import { useProfessorAuth } from "../auth/ClerkAuthProvider";

export default function SettingsTab() {
  const auth = useProfessorAuth();
  const [profile, setProfile] = useState(null);
  const [matchThreshold, setMatchThreshold] = useState(0.50);
  const [duplicateThreshold, setDuplicateThreshold] = useState(0.42);
  const [minSamples, setMinSamples] = useState(3);
  const [requireQuality, setRequireQuality] = useState(true);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    apiFetch("/me")
      .then((res) => {
        setProfile(res);
        if (res.settings) {
          setMatchThreshold(res.settings.match_threshold || 0.50);
          setDuplicateThreshold(res.settings.duplicate_threshold || 0.42);
          setMinSamples(res.settings.min_samples || 3);
          setRequireQuality(res.settings.require_quality_check ?? true);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const handleSaveSettings = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      await apiFetch("/settings", {
        method: "PUT",
        body: JSON.stringify({
          match_threshold: Number(matchThreshold),
          duplicate_threshold: Number(duplicateThreshold),
          min_samples: Number(minSamples),
          require_quality_check: Boolean(requireQuality),
        }),
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      alert("Failed to update settings: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Faculty System Preferences & Privacy
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Configure recognition sensitivity, biometric data policies, and multi-tenant security.
        </p>
      </div>

      {/* Professor Profile Card */}
      <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold">Faculty Account & Tenant Isolation</CardTitle>
          <CardDescription className="text-xs">
            Your attendance data, course rosters, and face embeddings are isolated to your authenticated professor account.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-900/60 text-xs">
            <div>
              <span className="text-slate-400 font-semibold">Faculty Name:</span>
              <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{profile?.name || auth.name}</p>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">Faculty Email:</span>
              <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{profile?.email || auth.email}</p>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">Clerk Tenant ID:</span>
              <p className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 mt-0.5">{auth.userId}</p>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">Auth Status:</span>
              <p className="font-semibold text-emerald-600 mt-0.5">✓ Authenticated & Protected</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recognition Sensitivity Tuning */}
      <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold">AI Face Recognition & Matching Sensitivity</CardTitle>
          <CardDescription className="text-xs">
            Fine-tune the Euclidean vector distance thresholds used during registration and live scanning.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Match Threshold Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Live Attendance Match Distance Threshold
                </label>
                <p className="text-[11px] text-slate-400">
                  Lower is stricter (fewer false positives); higher accepts slight face variations.
                </p>
              </div>
              <Badge variant="secondary" className="font-mono text-xs">
                {matchThreshold} (Default: 0.50)
              </Badge>
            </div>

            <input
              type="range"
              min="0.30"
              max="0.65"
              step="0.01"
              value={matchThreshold}
              onChange={(e) => setMatchThreshold(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-medium">
              <span>0.30 (Ultra Strict)</span>
              <span>0.50 (Recommended)</span>
              <span>0.65 (Lenient)</span>
            </div>
          </div>

          {/* Duplicate Threshold Slider */}
          <div className="space-y-2 pt-3 border-t">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Duplicate Face Registration Detection Threshold
                </label>
                <p className="text-[11px] text-slate-400">
                  Distance below which the system flags a candidate as already registered.
                </p>
              </div>
              <Badge variant="secondary" className="font-mono text-xs">
                {duplicateThreshold} (Default: 0.42)
              </Badge>
            </div>

            <input
              type="range"
              min="0.25"
              max="0.55"
              step="0.01"
              value={duplicateThreshold}
              onChange={(e) => setDuplicateThreshold(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
          </div>

          {/* Minimum Samples & Quality Toggle */}
          <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Minimum Face Samples Required
              </label>
              <select
                value={minSamples}
                onChange={(e) => setMinSamples(parseInt(e.target.value, 10))}
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <option value={1}>1 Sample (Fastest)</option>
                <option value={3}>3 Samples (Standard)</option>
                <option value={5}>5 Samples (High Accuracy)</option>
              </select>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Strict Quality Validation</p>
                <p className="text-[10px] text-slate-400">Reject blurry / under-illuminated frames</p>
              </div>
              <input
                type="checkbox"
                checked={requireQuality}
                onChange={(e) => setRequireQuality(e.target.checked)}
                className="h-4 w-4 rounded text-indigo-600"
              />
            </div>
          </div>

          {saveSuccess && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Settings updated successfully!
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button
              disabled={isSaving}
              onClick={handleSaveSettings}
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold"
            >
              {isSaving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
              Save Preferences
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
