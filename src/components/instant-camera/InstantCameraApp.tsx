import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  type CSSProperties,
  type ChangeEvent,
} from "react";
import { ArrowRight, ImagePlus } from "lucide-react";
import {
  captureVideoFrame,
  exportPhotoAsPng,
  processImageFile,
  type FilmFilterId,
} from "@/lib/photo-processing";
import { CameraIllustration } from "./CameraIllustration";
import { CameraViewport } from "./CameraViewport";
import { DevelopmentScene } from "./DevelopmentScene";
import { ResultScene } from "./ResultScene";
import { StudioControls } from "./StudioControls";
import type { CapturedPhoto } from "./types";
import { useCamera } from "./use-camera";

export type AppView = "intro" | "camera" | "ejecting" | "develop" | "result";

const DEFAULT_CAPTION = "a moment to keep";
export const FLASH_DURATION_MS = 220;
export const RECOIL_DURATION_MS = 260;
export const EJECTION_DURATION_MS = 2400;
export const DEVELOP_DURATION_MS = 12000;

// Tiny silent-safe RIFF/WAV header for native <audio> elements (no external network dependency).
const SHUTTER_AUDIO_SRC =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

type CameraState = {
  view: AppView;
  filter: FilmFilterId;
  activePhoto: CapturedPhoto | null;
  exposureCount: number;
  caption: string;
  developingStarted: boolean;
  flashing: boolean;
  recoiling: boolean;
  isProcessing: boolean;
  isExporting: boolean;
  actionError: string | null;
};

type CameraAction =
  | { type: "GO_INTRO" }
  | { type: "OPEN_CAMERA" }
  | { type: "SET_FILTER"; filter: FilmFilterId }
  | { type: "START_PROCESSING" }
  | { type: "STOP_PROCESSING" }
  | { type: "TRIGGER_SHUTTER_FX" }
  | { type: "CLEAR_FLASH" }
  | { type: "CLEAR_RECOIL" }
  | { type: "CAPTURE_SUCCESS"; photo: CapturedPhoto }
  | { type: "CAPTURE_ERROR"; message: string }
  | { type: "EJECTION_COMPLETE" }
  | { type: "START_DEVELOP" }
  | { type: "DEVELOP_COMPLETE" }
  | { type: "START_EXPORT" }
  | { type: "FINISH_EXPORT" }
  | { type: "EXPORT_ERROR"; message: string }
  | { type: "RETAKE" };

const INITIAL_STATE: CameraState = {
  view: "intro",
  filter: "original",
  activePhoto: null,
  exposureCount: 1,
  caption: DEFAULT_CAPTION,
  developingStarted: false,
  flashing: false,
  recoiling: false,
  isProcessing: false,
  isExporting: false,
  actionError: null,
};

function revokePhotoUrl(photo: CapturedPhoto | null) {
  if (photo?.src.startsWith("blob:")) {
    URL.revokeObjectURL(photo.src);
  }
}

function cameraReducer(state: CameraState, action: CameraAction): CameraState {
  switch (action.type) {
    case "GO_INTRO":
      return { ...state, view: "intro", actionError: null };
    case "OPEN_CAMERA":
      return { ...state, view: "camera", actionError: null };
    case "SET_FILTER":
      return { ...state, filter: action.filter };
    case "START_PROCESSING":
      return { ...state, isProcessing: true, actionError: null };
    case "STOP_PROCESSING":
      return { ...state, isProcessing: false };
    case "TRIGGER_SHUTTER_FX":
      return { ...state, flashing: true, recoiling: true, actionError: null };
    case "CLEAR_FLASH":
      return { ...state, flashing: false };
    case "CLEAR_RECOIL":
      return { ...state, recoiling: false };
    case "CAPTURE_SUCCESS":
      return {
        ...state,
        view: "ejecting",
        activePhoto: action.photo,
        exposureCount: state.exposureCount + 1,
        developingStarted: false,
        isProcessing: false,
        actionError: null,
      };
    case "CAPTURE_ERROR":
      return {
        ...state,
        isProcessing: false,
        actionError: action.message,
      };
    case "EJECTION_COMPLETE":
      if (state.view !== "ejecting") return state;
      return { ...state, view: "develop", developingStarted: false };
    case "START_DEVELOP":
      if (state.view !== "develop") return state;
      return { ...state, developingStarted: true };
    case "DEVELOP_COMPLETE":
      if (state.view !== "develop") return state;
      return { ...state, view: "result" };
    case "START_EXPORT":
      return { ...state, isExporting: true, actionError: null };
    case "FINISH_EXPORT":
      return { ...state, isExporting: false };
    case "EXPORT_ERROR":
      return { ...state, isExporting: false, actionError: action.message };
    case "RETAKE":
      return {
        ...state,
        view: "camera",
        activePhoto: null,
        developingStarted: false,
        isProcessing: false,
        isExporting: false,
        actionError: null,
      };
    default:
      return state;
  }
}

function formatExposureNumber(count: number): string {
  return String(count).padStart(2, "0");
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function InstantCameraApp() {
  const [state, dispatch] = useReducer(cameraReducer, INITIAL_STATE);
  const { stream, facingMode, error: cameraError, start, stop, switchCamera } = useCamera();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const shutterAudioRef = useRef<HTMLAudioElement | null>(null);
  const activePhotoRef = useRef<CapturedPhoto | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const recoilTimerRef = useRef<number | null>(null);
  const captureTokenRef = useRef(0);

  activePhotoRef.current = state.activePhoto;

  // Bind MediaStream to the live viewfinder video element when camera view is active.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (state.view !== "camera") {
      if (video.srcObject) video.srcObject = null;
      return;
    }

    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }

    if (stream && typeof video.play === "function") {
      void video.play().catch(() => {
        // Muted + playsInline handles mobile autoplay; ignore abort errors on quick transitions.
      });
    }
  }, [stream, state.view]);

  // Ejection -> Develop transition timer (independent of animationend).
  useEffect(() => {
    if (state.view !== "ejecting") return;
    const duration = prefersReducedMotion() ? 250 : EJECTION_DURATION_MS;
    const timer = window.setTimeout(() => {
      dispatch({ type: "EJECTION_COMPLETE" });
    }, duration);
    return () => window.clearTimeout(timer);
  }, [state.view]);

  // Progressive 12s development timer (independent of animationend).
  useEffect(() => {
    if (state.view !== "develop" || !state.developingStarted) return;
    const duration = prefersReducedMotion() ? 450 : DEVELOP_DURATION_MS;
    const timer = window.setTimeout(() => {
      dispatch({ type: "DEVELOP_COMPLETE" });
    }, duration);
    return () => window.clearTimeout(timer);
  }, [state.view, state.developingStarted]);

  // Cleanup timers and object URLs on unmount.
  useEffect(() => {
    return () => {
      captureTokenRef.current += 1;
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      if (recoilTimerRef.current !== null) window.clearTimeout(recoilTimerRef.current);
      revokePhotoUrl(activePhotoRef.current);
    };
  }, []);

  const triggerShutterEffects = useCallback(() => {
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    if (recoilTimerRef.current !== null) window.clearTimeout(recoilTimerRef.current);

    dispatch({ type: "TRIGGER_SHUTTER_FX" });

    if (shutterAudioRef.current) {
      shutterAudioRef.current.currentTime = 0;
      void shutterAudioRef.current.play().catch(() => {
        // Audio playback may be blocked if no user gesture or muted by OS.
      });
    }

    flashTimerRef.current = window.setTimeout(() => {
      dispatch({ type: "CLEAR_FLASH" });
      flashTimerRef.current = null;
    }, FLASH_DURATION_MS);

    recoilTimerRef.current = window.setTimeout(() => {
      dispatch({ type: "CLEAR_RECOIL" });
      recoilTimerRef.current = null;
    }, RECOIL_DURATION_MS);
  }, []);

  const commitCapturedBlob = useCallback(
    (blob: Blob) => {
      const nextPhoto: CapturedPhoto = {
        blob,
        src: URL.createObjectURL(blob),
        filter: state.filter,
      };
      revokePhotoUrl(activePhotoRef.current);
      // Stop camera tracks when leaving camera view for ejection/development.
      stop();
      dispatch({ type: "CAPTURE_SUCCESS", photo: nextPhoto });
    },
    [state.filter, stop],
  );

  const handleOpenCamera = useCallback(async () => {
    dispatch({ type: "OPEN_CAMERA" });
    if (!stream) {
      await start();
    }
  }, [start, stream]);

  const handleCapture = useCallback(async () => {
    const video = videoRef.current;
    if (!video || state.isProcessing || state.view !== "camera") return;

    const token = ++captureTokenRef.current;
    dispatch({ type: "START_PROCESSING" });
    triggerShutterEffects();

    try {
      const blob = await captureVideoFrame(video, state.filter, facingMode === "user");
      if (token !== captureTokenRef.current) return;
      commitCapturedBlob(blob);
    } catch (error) {
      if (token !== captureTokenRef.current) return;
      dispatch({
        type: "CAPTURE_ERROR",
        message: error instanceof Error ? error.message : "Could not capture the photograph.",
      });
    }
  }, [
    commitCapturedBlob,
    facingMode,
    state.filter,
    state.isProcessing,
    state.view,
    triggerShutterEffects,
  ]);

  const handleUploadTrigger = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;

      const token = ++captureTokenRef.current;
      dispatch({ type: "START_PROCESSING" });
      try {
        const blob = await processImageFile(file, state.filter);
        if (token !== captureTokenRef.current) return;
        commitCapturedBlob(blob);
      } catch (error) {
        if (token !== captureTokenRef.current) return;
        dispatch({
          type: "CAPTURE_ERROR",
          message: error instanceof Error ? error.message : "Could not load that image file.",
        });
      }
    },
    [commitCapturedBlob, state.filter],
  );

  const handleRetake = useCallback(async () => {
    captureTokenRef.current += 1;
    revokePhotoUrl(activePhotoRef.current);
    dispatch({ type: "RETAKE" });
    await start();
  }, [start]);

  const handleDownloadPng = useCallback(async () => {
    if (!state.activePhoto || state.isExporting) return;

    dispatch({ type: "START_EXPORT" });
    try {
      const pngBlob = await exportPhotoAsPng(state.activePhoto.blob);
      const photoNumber = formatExposureNumber(Math.max(1, state.exposureCount - 1));
      const downloadUrl = URL.createObjectURL(pngBlob);

      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `afterglow-photo-${photoNumber}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      dispatch({ type: "FINISH_EXPORT" });
    } catch (error) {
      dispatch({
        type: "EXPORT_ERROR",
        message: error instanceof Error ? error.message : "Could not export the PNG photograph.",
      });
    }
  }, [state.activePhoto, state.exposureCount, state.isExporting]);

  const photoNumber = formatExposureNumber(Math.max(1, state.exposureCount - 1));
  const statusError = state.actionError ?? cameraError;
  const appStyle = {
    "--develop-duration": `${DEVELOP_DURATION_MS}ms`,
  } as CSSProperties;

  return (
    <main className="instant-app" style={appStyle}>
      <audio ref={shutterAudioRef} src={SHUTTER_AUDIO_SRC} preload="auto" aria-hidden="true" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={handleFileChange}
        aria-label="Choose a photo from your device"
      />

      {state.flashing && <div className="shutter-flash" aria-hidden="true" />}

      {state.view === "intro" && (
        <section className="intro-scene" aria-labelledby="intro-title">
          <div className="intro-copy">
            <p className="eyebrow">WELCOME TO AFTERGLOW</p>
            <h1 id="intro-title">
              Your Instant
              <br />
              Photobooth.
            </h1>
            <p className="intro-copy__lead">
              Step inside, catch the flash, and watch an analog print emerge from the slot—processed
              entirely on your device with no account or cloud upload.
            </p>
            <div className="intro-actions">
              <button
                type="button"
                className="primary-action"
                onClick={() => void handleOpenCamera()}
              >
                Step into the booth <ArrowRight size={16} strokeWidth={1.8} />
              </button>
              <button type="button" className="text-action" onClick={handleUploadTrigger}>
                <ImagePlus size={15} strokeWidth={1.7} /> Choose a photo instead
              </button>
            </div>
            <p className="intro-copy__meta">
              <span>LIVE CAMERA</span>
              <span aria-hidden="true">·</span>
              <span>FILM STOCKS</span>
              <span aria-hidden="true">·</span>
              <span>PNG PRINT</span>
            </p>
          </div>
          <CameraIllustration />
        </section>
      )}

      {state.view === "camera" && (
        <section
          className={`studio-scene ${state.recoiling ? "studio-scene--recoil" : ""}`}
          aria-label="Instant camera studio"
        >
          <header className="studio-header">
            <button
              type="button"
              className="studio-brand"
              onClick={() => {
                captureTokenRef.current += 1;
                stop();
                dispatch({ type: "GO_INTRO" });
              }}
            >
              <span className="studio-brand__mark" aria-hidden="true" />
              <span>AFTERGLOW</span>
            </button>
            <span className="studio-header__meta">BOOTH LIVE · 4:3</span>
          </header>

          <div className="booth-studio">
            <div className="booth-studio__viewport">
              <CameraViewport
                videoRef={videoRef}
                stream={stream}
                facingMode={facingMode}
                filter={state.filter}
                cameraError={cameraError}
                onRequestCamera={() => void start()}
              />

              {statusError && (
                <p className="studio-error" role="status">
                  {statusError}
                </p>
              )}
            </div>

            <StudioControls
              filter={state.filter}
              onFilterChange={(filter) => dispatch({ type: "SET_FILTER", filter })}
              onCapture={() => void handleCapture()}
              onSwitchCamera={() => void switchCamera()}
              onUpload={handleUploadTrigger}
              canCapture={Boolean(stream) && !state.isProcessing}
              isProcessing={state.isProcessing}
              facingMode={facingMode}
            />
          </div>
        </section>
      )}

      {state.view === "ejecting" && state.activePhoto && (
        <section className="ejecting-scene" aria-label="Printing photograph" aria-live="polite">
          <p className="eyebrow">EXPOSURE NO. {photoNumber}</p>
          <h1 className="ejecting-scene__title">Printing your photograph…</h1>
          <CameraIllustration
            capturedSrc={state.activePhoto.src}
            ejecting
            number={photoNumber}
            caption={state.caption}
            ejectDurationMs={EJECTION_DURATION_MS}
          />
        </section>
      )}

      {state.view === "develop" && state.activePhoto && (
        <DevelopmentScene
          photo={state.activePhoto}
          isStrip={false}
          number={photoNumber}
          caption={state.caption}
          started={state.developingStarted}
          onStart={() => dispatch({ type: "START_DEVELOP" })}
          onSkip={() => dispatch({ type: "DEVELOP_COMPLETE" })}
          onComplete={() => dispatch({ type: "DEVELOP_COMPLETE" })}
        />
      )}

      {state.view === "result" && state.activePhoto && (
        <>
          <ResultScene
            photo={state.activePhoto}
            isStrip={false}
            number={photoNumber}
            caption={state.caption}
            isExporting={state.isExporting}
            onRetake={() => void handleRetake()}
            onDownload={() => void handleDownloadPng()}
            onBackToCamera={() => void handleRetake()}
          />
          {state.actionError && (
            <p className="studio-error result-error" role="status">
              {state.actionError}
            </p>
          )}
        </>
      )}
    </main>
  );
}
