import { useCallback, useEffect, useRef, useState } from "react";

type FacingMode = "user" | "environment";

function explainCameraError(error: unknown): string {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    return "Camera access was not allowed. You can try again or choose a photo instead.";
  }
  if (error instanceof DOMException && error.name === "NotFoundError") {
    return "No camera was found. You can still choose a photo from your device.";
  }
  return "The camera could not be opened. You can try again or choose a photo instead.";
}

export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<FacingMode>("environment");
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const start = useCallback(async (requestedFacing: FacingMode = facingMode): Promise<boolean> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot open a camera. You can still choose a photo from your device.");
      return false;
    }

    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: requestedFacing },
          width: { ideal: 1600 },
          height: { ideal: 1200 },
        },
      });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = nextStream;
      setStream(nextStream);
      setFacingMode(requestedFacing);
      setError(null);
      return true;
    } catch (cameraError) {
      setError(explainCameraError(cameraError));
      return false;
    }
  }, [facingMode]);

  const switchCamera = useCallback(async () => {
    const nextFacing = facingMode === "user" ? "environment" : "user";
    await start(nextFacing);
  }, [facingMode, start]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  return { stream, facingMode, error, start, stop, switchCamera };
}