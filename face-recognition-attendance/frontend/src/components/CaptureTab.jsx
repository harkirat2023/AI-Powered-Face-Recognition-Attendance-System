import { useEffect, useMemo, useState } from "react";
import { Camera, CheckCircle2, Image as ImageIcon, Loader2, UploadCloud } from "lucide-react";
import useWebcam from "../hooks/useWebcam";
import { API_BASE } from "../lib/config";
import { Button } from "./ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/Card";
import { Input } from "./ui/Input";
import { Badge } from "./ui/Badge";

function dataUrlToBlob(dataUrl) {
  const [header, body] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)[1];
  const byteString = atob(body);
  const bytes = new Uint8Array(byteString.length);

  for (let i = 0; i < byteString.length; i += 1) {
    bytes[i] = byteString.charCodeAt(i);
  }

  return new Blob([bytes], { type: mime });
}

export default function CaptureTab({ refreshAnalytics }) {
  const { videoRef, status, startCamera, stopCamera, snapFrame } = useWebcam();
  const [personName, setPersonName] = useState("");
  const [captures, setCaptures] = useState([]);
  const [uploads, setUploads] = useState([]);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState("Ready to register a new student.");

  useEffect(() => {
    startCamera().catch(() => {});
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const totalImages = useMemo(() => captures.length + uploads.length, [captures.length, uploads.length]);

  const handleCapture = () => {
    const snapshot = snapFrame();
    if (!snapshot) {
      setMessage("Camera feed is not ready yet. Try again in a moment.");
      return;
    }

    const next = [...captures, snapshot];
    setCaptures(next);
    setMessage(`Captured ${next.length} sample${next.length === 1 ? "" : "s"}.`);
  };

  const handleFiles = (event) => {
    const fileList = Array.from(event.target.files || []);
    if (!fileList.length) {
      return;
    }

    setUploads((current) => [...current, ...fileList]);
    setMessage(`${fileList.length} image file(s) added to the training batch.`);
    event.target.value = "";
  };

  const handleRegister = async () => {
    if (!personName.trim()) {
      setMessage("Please add a student name before creating the enrollment set.");
      return;
    }

    setIsBusy(true);
    setMessage("Saving the student profile and training the recognition model...");

    try {
      const name = personName.trim();
      const registerRes = await fetch(`${API_BASE}/students/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      if (!registerRes.ok && registerRes.status !== 404) {
        throw new Error("Student registration failed.");
      }

      const formData = new FormData();
      formData.append("person_name", name);

      captures.forEach((snapshot, index) => {
        const blob = dataUrlToBlob(snapshot);
        formData.append("captured_images", blob, `capture_${index + 1}.jpg`);
      });

      uploads.forEach((file) => {
        formData.append("dataset_files", file, file.name);
      });

      if (captures.length || uploads.length) {
        const encodeRes = await fetch(`${API_BASE}/ml/encode`, {
          method: "POST",
          body: formData,
        });

        if (!encodeRes.ok && encodeRes.status !== 404) {
          throw new Error("Encoding step failed.");
        }
      }

      const trainRes = await fetch(`${API_BASE}/ml/train`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model_type: "knn" }),
      });

      if (!trainRes.ok && trainRes.status !== 404) {
        throw new Error("Model training failed.");
      }

      setPersonName("");
      setCaptures([]);
      setUploads([]);
      setMessage(`Enrollment complete for ${name}. The model has been refreshed.`);
      await refreshAnalytics();
    } catch (error) {
      console.error(error);
      setMessage("Training failed. Please verify the backend service is running.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <Card className="overflow-hidden border border-slate-200 dark:border-slate-800">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>Face enrollment</CardTitle>
            <CardDescription>Collect training samples and retrain the recognition model.</CardDescription>
          </div>
          <Badge variant={status === "live" ? "success" : "secondary"}>{status.toUpperCase()}</Badge>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
            <video ref={videoRef} autoPlay muted playsInline className="h-[360px] w-full object-cover" />
            {!status || status === "idle" ? (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 text-sm text-slate-100">
                Webcam is starting up…
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={handleCapture} disabled={isBusy}>
              <Camera className="mr-2 h-4 w-4" />
              Capture photo
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 dark:hover:bg-slate-800">
              <UploadCloud className="h-4 w-4" />
              Upload images
              <input type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
            </label>
            <Button type="button" variant="secondary" onClick={handleRegister} disabled={isBusy || !personName.trim()}>
              {isBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
              Train model
            </Button>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Person name</label>
            <Input
              value={personName}
              onChange={(event) => setPersonName(event.target.value)}
              placeholder="Enter full name..."
            />
          </div>

          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            {message}
          </div>
        </CardContent>
      </Card>

      <Card className="border border-slate-200 dark:border-slate-800">
        <CardHeader>
          <CardTitle>Dataset summary</CardTitle>
          <CardDescription>{totalImages} images queued for recognition.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {captures.length > 0 ? (
              captures.map((snapshot, index) => (
                <div key={`capture-${index}`} className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950">
                  <img src={snapshot} alt={`Capture ${index + 1}`} className="h-24 w-full object-cover" />
                </div>
              ))
            ) : (
              <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
                <ImageIcon className="mr-2 h-4 w-4" />
                No captured frames yet
              </div>
            )}
          </div>

          {uploads.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Uploaded files</p>
              <ul className="space-y-1 text-sm text-slate-600 dark:text-slate-400">
                {uploads.slice(0, 8).map((file, index) => (
                  <li key={`${file.name}-${index}`} className="truncate">
                    • {file.name}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
