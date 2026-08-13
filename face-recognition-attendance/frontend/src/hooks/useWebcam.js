import { useCallback, useEffect, useRef, useState } from "react";

export default function useWebcam({ facingMode = "user", desiredFps = 30 } = {}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [status, setStatus] = useState("idle");
  const [hasPermission, setHasPermission] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setHasPermission(false);
    setStatus("stopped");
  }, []);

  const startCamera = useCallback(async () => {
    try {
      setStatus("requesting");

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Webcam access is not supported in this browser.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: desiredFps },
        },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setHasPermission(true);
      setStatus("live");
      return stream;
    } catch (error) {
      console.error("Unable to start webcam:", error);
      setHasPermission(false);
      setStatus("error");
      throw error;
    }
  }, [desiredFps, facingMode]);

  const snapFrame = useCallback((mimeType = "image/jpeg", quality = 0.9) => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      return null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(mimeType, quality);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return {
    videoRef,
    stream: streamRef.current,
    hasPermission,
    status,
    startCamera,
    stopCamera,
    snapFrame,
  };
}
