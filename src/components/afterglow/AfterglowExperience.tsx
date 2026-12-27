import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Download,
  FlipHorizontal,
  ImagePlus,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { captureVideoFrame, processImageFile } from "@/lib/photo-processing";
import { exportAfterglowPrint, filterCss } from "@/lib/afterglow-export";
import { useCamera } from "@/components/instant-camera/use-camera";
import { MagneticButton } from "./MagneticButton";
import type {
  AfterglowFilterId,
  AfterglowPhoto,
  BorderId,
  CaptureCount,
  Decoration,
  ExportFormat,
  StripSide,
  TemplateLayout,
} from "./types";

export const DEFAULT_CAPTURE_COUNT: CaptureCount = 4;
const EJECTION_MS = 1900;
const DEVELOPMENT_MS = 12000;

const FILTERS: { id: AfterglowFilterId; label: string; note: string }[] = [
  { id: "original", label: "Natural", note: "No filter" },
  { id: "golden-hour", label: "Golden Hour", note: "Warm sunlit glow" },
  { id: "rich-contrast", label: "Rich Contrast", note: "Deep, defined tones" },
  { id: "warm-film", label: "Warm Film", note: "Soft amber warmth" },
  { id: "studio-glow", label: "Studio Glow", note: "Bright, gentle finish" },
  { id: "noir-deep", label: "Noir Deep", note: "Rich monochrome" },
  { id: "sunkissed", label: "Sunkissed", note: "Golden skin tones" },
  { id: "velvet", label: "Velvet", note: "Muted, rich color" },
  { id: "matte-warm", label: "Matte Warm", note: "Soft warm finish" },
];

const BORDER_OPTIONS: { id: BorderId; label: string; color: string }[] = [
  { id: "cranberry", label: "Cranberry", color: "#a93450" },
  { id: "evergreen", label: "Evergreen", color: "#29463a" },
  { id: "classic", label: "Classic", color: "#f7eee3" },
  { id: "black", label: "Ink", color: "#24191c" },
];

const POSES = [
  { title: "A little hello", note: "Settle in. The light is kind." },
  { title: "Find your light", note: "Take a breath and meet the lens." },
  { title: "Caught smiling", note: "Let the moment happen." },
  { title: "A little closer", note: "Find the light. Keep it easy." },
  { title: "Make a wish", note: "One for the memory." },
  { title: "Eyes on the light", note: "Hold that lovely thought." },
  { title: "A little mischief", note: "Give the camera a secret." },
  { title: "One for the road", note: "That's your final frame." },
];

const TEMPLATES: {
  id: string;
  name: string;
  note: string;
  border: BorderId;
  badge: string;
  count: CaptureCount;
  layout: TemplateLayout;
}[] = [
  { id: "classic-four", name: "Classic Strip", note: "Four frames in a timeless vertical print.", border: "classic", badge: "THE SIGNATURE", count: 4, layout: "vertical" },
  { id: "noir-four", name: "Rollbooth Noir", note: "A tall contact strip with a bold ink footer.", border: "black", badge: "AFTER HOURS", count: 4, layout: "noir" },
  { id: "four-outs", name: "Four Outs", note: "A two-by-two contact sheet.", border: "classic", badge: "CONTACT SHEET", count: 4, layout: "grid" },
  { id: "cranberry-tape", name: "Cranberry Tape", note: "Four frames with keepsake side rails.", border: "cranberry", badge: "AFTERGLOW EDITION", count: 4, layout: "tape" },
  { id: "three-classic", name: "Three Moments", note: "A shorter three-frame keepsake strip.", border: "classic", badge: "THE LITTLE ROLL", count: 3, layout: "vertical" },
  { id: "red-light-triptych", name: "Red Light", note: "Three cinematic frames in a darkroom print.", border: "cranberry", badge: "DARKROOM STUDY", count: 3, layout: "triptych" },
  { id: "single-portrait", name: "Portrait Print", note: "One photograph, framed like an instant.", border: "classic", badge: "ONE GOOD MOMENT", count: 1, layout: "single" },
  { id: "single-noir", name: "Noir Portrait", note: "A single portrait on dark photographic paper.", border: "black", badge: "AFTER HOURS", count: 1, layout: "single" },
];

const STICKERS = [
  { label: "Heart", symbol: "♡" },
  { label: "Spark", symbol: "✦" },
  { label: "Star", symbol: "★" },
  { label: "Flower", symbol: "✿" },
  { label: "Moon", symbol: "☾" },
  { label: "Music", symbol: "♫" },
  { label: "Daisy", symbol: "❀" },
  { label: "Shine", symbol: "✧" },
  { label: "Little heart", symbol: "♥" },
];

const DECORATION_COLORS = [
  { label: "Ivory", value: "#fff5e8" },
  { label: "Cranberry", value: "#b33d57" },
  { label: "Plum", value: "#59243a" },
  { label: "Ink", value: "#24191c" },
];



function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function stopTimer(timer: number | null) {
  if (timer !== null) window.clearTimeout(timer);
}

function revokePhotos(photos: AfterglowPhoto[]) {
  photos.forEach((photo) => {
    if (photo.src.startsWith("blob:")) URL.revokeObjectURL(photo.src);
  });
}

function createPhoto(blob: Blob, filter: AfterglowFilterId): AfterglowPhoto {
  return { id: makeId(), blob, src: URL.createObjectURL(blob), filter };
}

function borderColor(border: BorderId): string {
  return BORDER_OPTIONS.find((item) => item.id === border)?.color ?? "#f7eee3";
}

function LandingBooth() {
  return (
    <section className="booth-col" aria-label="Afterglow Camera physical photobooth illustration">
      <div className="photobooth">
        <header className="booth-marquee-housing">
          <div className="booth-marquee-face">
            <span className="marquee-wordmark">After<span>glow</span></span>
            <span className="marquee-sub">Photo Booth · No. 01</span>
          </div>
        </header>
        <div className="booth-chassis">
          <div className="booth-interior">
            <div className="booth-ceiling-light" aria-hidden="true" />
            <div className="curtain-rod" aria-hidden="true" />
            <div className="velvet-curtain" aria-hidden="true">
              <svg className="curtain-emblem" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8Z" fill="#f6ede3" fillOpacity=".88" />
              </svg>
            </div>
            <div className="booth-stool" aria-hidden="true">
              <div className="stool-cushion" /><div className="stool-rim" /><div className="stool-stem" /><div className="stool-base" />
            </div>
            <div className="booth-floor" aria-hidden="true" />
          </div>
          <div className="booth-panel">
            <span className="panel-rivet rivet-tl" aria-hidden="true" /><span className="panel-rivet rivet-tr" aria-hidden="true" />
            <span className="panel-rivet rivet-bl" aria-hidden="true" /><span className="panel-rivet rivet-br" aria-hidden="true" />
            <div className="camera-module">
              <div className="camera-aperture-bar" aria-hidden="true">
                <div className="flash-window" /><div className="camera-lens-assembly"><div className="camera-lens" /><div className="tally-led" /></div>
              </div>
              <div className="sample-photo-slot">
                <div className="sample-photo-art">
                  <svg viewBox="0 0 160 120" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                    <defs>
                      <linearGradient id="agStudioBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#eadfd8" /><stop offset="55%" stopColor="#cbb7b2" /><stop offset="100%" stopColor="#9e8583" /></linearGradient>
                      <radialGradient id="agFlashGlow" cx="50%" cy="32%" r="60%"><stop offset="0%" stopColor="#fffaf3" stopOpacity=".62" /><stop offset="100%" stopColor="#4e182a" stopOpacity=".24" /></radialGradient>
                    </defs>
                    <rect width="160" height="120" fill="url(#agStudioBg)" />
                    <g opacity=".16" fill="#4a1829"><rect x="8" width="14" height="120" /><rect x="34" width="10" height="120" /><rect x="112" width="12" height="120" /><rect x="136" width="16" height="120" /></g>
                    <ellipse cx="80" cy="118" rx="44" ry="34" fill="#2c121b" /><ellipse cx="80" cy="116" rx="34" ry="26" fill="#3c1925" />
                    <path d="M56 58C54 34 65 23 80 23S106 34 104 58C105 70 100 81 95 84H65C60 81 55 70 56 58Z" fill="#1e0b12" />
                    <ellipse cx="80" cy="57" rx="16.5" ry="20.5" fill="#d9beb5" />
                    <g stroke="#2a111a" strokeWidth="1.6" fill="none"><rect x="66.5" y="53" width="11" height="8" rx="3" /><rect x="82.5" y="53" width="11" height="8" rx="3" /><path d="M77.5 56.5H82.5" /></g>
                    <path d="M75 67Q80 71 85 67" stroke="#6b273b" strokeWidth="1.4" fill="none" strokeLinecap="round" />
                    <path d="M134 22L135.8 27.2L141 29L135.8 30.8L134 36L132.2 30.8L127 29L132.2 27.2Z" fill="#fffaf3" opacity=".9" />
                    <rect width="160" height="120" fill="url(#agFlashGlow)" />
                  </svg>
                </div>
                <div className="sample-photo-caption"><span>Afterglow</span><span className="sample-photo-date">Print 01</span></div>
              </div>
            </div>
            <div className="printer-unit">
              <span className="printer-label">Prints</span>
              <div className="printer-bezel"><div className="printer-recess"><div className="printer-slot-slit" aria-hidden="true" /><div className="emerging-strip" aria-hidden="true"><div className="strip-frame" /><div className="strip-frame" /><div className="strip-frame" /><div className="strip-footer">Afterglow</div></div></div></div>
            </div>
          </div>
        </div>
        <div className="booth-base" aria-hidden="true" /><div className="booth-floor-shadow" aria-hidden="true" />
      </div>
    </section>
  );
}

function StripArtwork({
  photos,
  border,
  caption,
  filter,
  layout,
  templateId,
}: {
  photos: AfterglowPhoto[];
  border: BorderId;
  caption: string;
  filter: AfterglowFilterId | "capture";
  layout: TemplateLayout;
  templateId: string;
}) {
  return (
    <div
      className={`agx-strip-paper agx-strip-paper--${border} agx-strip-paper--layout-${layout} agx-strip-paper--template-${templateId}`}
      style={{ "--agx-paper": borderColor(border) } as CSSProperties}
    >
      <div className={`agx-strip-frames agx-strip-frames--${layout}`}>
        {photos.map((photo, index) => (
          <div className="agx-strip-frame" key={photo.id}>
            <img src={photo.src} alt={`Photobooth frame ${index + 1}`} style={{ filter: filterCss(filter === "capture" ? photo.filter : filter) }} />
            <span className="agx-frame-number">{String(index + 1).padStart(2, "0")}</span>
          </div>
        ))}
      </div>
      <div className="agx-strip-footer"><span>AFTERGLOW</span><span>{caption.trim() || "a moment to keep"}</span></div>
    </div>
  );
}

export function AfterglowExperience() {
  const [screen, setScreen] = useState<"landing" | "templates" | "camera" | "develop" | "review" | "editor" | "final">("landing");
  const [howOpen, setHowOpen] = useState(false);
  const [captureCount, setCaptureCount] = useState<CaptureCount>(DEFAULT_CAPTURE_COUNT);
  const [selectedTemplate, setSelectedTemplate] = useState("classic-four");
  const [photos, setPhotos] = useState<AfterglowPhoto[]>([]);
  const [frameIndex, setFrameIndex] = useState(0);
  const [retakeIndex, setRetakeIndex] = useState<number | null>(null);
  const [activeFilter, setActiveFilter] = useState<AfterglowFilterId>("original");
  const [editorFilter, setEditorFilter] = useState<AfterglowFilterId>("original");
  const [border, setBorder] = useState<BorderId>("classic");
  const [caption, setCaption] = useState("somewhere, just before dusk");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isEjecting, setIsEjecting] = useState(false);
  const [developStarted, setDevelopStarted] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("photo-strip");
  const [activeStrip, setActiveStrip] = useState<StripSide>("left");
  const [decorations, setDecorations] = useState<Decoration[]>([]);
  const [selectedDecoration, setSelectedDecoration] = useState<string | null>(null);
  const [customText, setCustomText] = useState("The good days");
  const [decorationColor, setDecorationColor] = useState("#fff5e8");
  const [textFont, setTextFont] = useState<Decoration["font"]>("italic");
  const [history, setHistory] = useState<Decoration[][]>([]);
  const [future, setFuture] = useState<Decoration[][]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const { stream, facingMode, error: cameraError, start, stop, switchCamera } = useCamera();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const photosRef = useRef<AfterglowPhoto[]>([]);
  photosRef.current = photos;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const ejectTimerRef = useRef<number | null>(null);
  const developTimerRef = useRef<number | null>(null);
  const captureBusyRef = useRef(false);
  const printRefs = useRef<Record<StripSide, HTMLDivElement | null>>({ left: null, right: null });
  const dragRef = useRef<{
    id: string;
    side: StripSide;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    before: Decoration[];
  } | null>(null);

  const availableTemplates = useMemo(
    () => TEMPLATES.filter((item) => item.count === captureCount),
    [captureCount],
  );
  const templateIndex = Math.max(0, availableTemplates.findIndex((item) => item.id === selectedTemplate));
  const template = availableTemplates[templateIndex] ?? availableTemplates[0]!;
  const currentPose = POSES[Math.min(frameIndex, POSES.length - 1)]!;
  const poseNumber = retakeIndex === null ? frameIndex + 1 : retakeIndex + 1;
  const selectedItem = decorations.find((item) => item.id === selectedDecoration) ?? null;
  const carouselPointerRef = useRef<{ x: number; pointerId: number } | null>(null);
  const suppressCarouselClickRef = useRef(false);

  const changeCaptureCount = useCallback((count: CaptureCount) => {
    const firstTemplate = TEMPLATES.find((item) => item.count === count);
    if (!firstTemplate) return;
    setCaptureCount(count);
    setSelectedTemplate(firstTemplate.id);
    setBorder(firstTemplate.border);
  }, []);

  const moveTemplateCarousel = useCallback((direction: number) => {
    if (!availableTemplates.length) return;
    const nextIndex = (templateIndex + direction + availableTemplates.length) % availableTemplates.length;
    const nextTemplate = availableTemplates[nextIndex]!;
    setSelectedTemplate(nextTemplate.id);
    setBorder(nextTemplate.border);
  }, [availableTemplates, templateIndex]);

  const selectTemplate = useCallback((id: string) => {
    if (suppressCarouselClickRef.current) {
      suppressCarouselClickRef.current = false;
      return;
    }
    const nextTemplate = availableTemplates.find((item) => item.id === id);
    if (!nextTemplate) return;
    setSelectedTemplate(nextTemplate.id);
    setBorder(nextTemplate.border);
  }, [availableTemplates]);

  const handleCarouselPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    // Do not capture the pointer on the carousel wrapper: that can retarget the
    // subsequent click away from the card button. A normal pointer sequence is
    // sufficient for the short horizontal swipe gesture used here.
    carouselPointerRef.current = { x: event.clientX, pointerId: event.pointerId };
  }, []);

  const handleCarouselPointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const start = carouselPointerRef.current;
    carouselPointerRef.current = null;
    if (!start || start.pointerId !== event.pointerId) return;
    const delta = event.clientX - start.x;
    if (Math.abs(delta) > 44) {
      suppressCarouselClickRef.current = true;
      moveTemplateCarousel(delta < 0 ? 1 : -1);
      // A click follows a completed pointer sequence on some browsers. Let
      // that click consume the suppression flag, but never leave it stale.
      window.setTimeout(() => { suppressCarouselClickRef.current = false; }, 0);
    }
  }, [moveTemplateCarousel]);

  useEffect(() => {
    if (screen !== "camera" || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = stream;
    if (stream) void video.play().catch(() => undefined);
    return () => {
      if (video.srcObject) video.srcObject = null;
    };
  }, [screen, stream]);

  useEffect(() => {
    if (screen === "camera" || !stream) return;
    stop();
  }, [screen, stream, stop]);

  useEffect(() => {
    if (!howOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHowOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [howOpen]);

  useEffect(() => {
    if (screen !== "develop" || !developStarted) return;
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 250 : DEVELOPMENT_MS;
    developTimerRef.current = window.setTimeout(() => {
      setDevelopStarted(false);
      setScreen("review");
    }, duration);
    return () => stopTimer(developTimerRef.current);
  }, [screen, developStarted]);

  useEffect(() => () => {
    stopTimer(countdownTimerRef.current);
    stopTimer(ejectTimerRef.current);
    stopTimer(developTimerRef.current);
    stop();
    revokePhotos(photosRef.current);
  }, [stop]);

  const clearTimers = useCallback(() => {
    stopTimer(countdownTimerRef.current);
    stopTimer(ejectTimerRef.current);
    stopTimer(developTimerRef.current);
    countdownTimerRef.current = null;
    ejectTimerRef.current = null;
    developTimerRef.current = null;
  }, []);

  const beginSession = useCallback(async () => {
    clearTimers();
    revokePhotos(photos);
    setPhotos([]);
    setFrameIndex(0);
    setRetakeIndex(null);
    setActiveFilter("original");
    setCountdown(null);
    setIsCapturing(false);
    setNotice(null);
    setScreen("camera");
    setBorder(template?.border ?? "classic");
    await start("user");
  }, [captureCount, clearTimers, photos, start, template]);

  const triggerUpload = useCallback(() => fileInputRef.current?.click(), []);

  const handleFiles = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, captureCount);
    event.target.value = "";
    if (!files.length) return;
    clearTimers();
    setNotice(null);
    setIsCapturing(true);
    try {
      const loaded = await Promise.all(files.map(async (file) => createPhoto(await processImageFile(file, "original"), "original")));
      revokePhotos(photos);
      setPhotos(loaded);
      setFrameIndex(Math.min(Math.max(loaded.length - 1, 0), captureCount - 1));
      setRetakeIndex(null);
      setEditorFilter("original");
      setScreen("review");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Those photographs could not be opened.");
    } finally {
      setIsCapturing(false);
    }
  }, [captureCount, clearTimers, photos]);

  const commitFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!video || captureBusyRef.current || !stream) return;
    captureBusyRef.current = true;
    setIsCapturing(true);
    try {
      // Capture original pixels; filters stay editable and are applied identically in preview/export.
      const blob = await captureVideoFrame(video, "original", facingMode === "user");
      const photo = createPhoto(blob, activeFilter);
      if (retakeIndex !== null) {
        const next = [...photos];
        const old = next[retakeIndex];
        if (old?.src.startsWith("blob:")) URL.revokeObjectURL(old.src);
        next[retakeIndex] = photo;
        setPhotos(next);
        setRetakeIndex(null);
        setScreen("review");
      } else {
        const next = [...photos, photo];
        setPhotos(next);
        if (next.length >= captureCount) {
          stop();
          setIsEjecting(true);
          setDevelopStarted(false);
          setScreen("develop");
          ejectTimerRef.current = window.setTimeout(() => setIsEjecting(false), EJECTION_MS);
        } else {
          setFrameIndex(next.length);
          setNotice(null);
        }
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The photograph could not be captured.");
    } finally {
      captureBusyRef.current = false;
      setIsCapturing(false);
    }
  }, [activeFilter, captureCount, facingMode, photos, retakeIndex, stop, stream]);

  const startCountdown = useCallback(() => {
    if (!stream || !videoRef.current || countdown !== null || isCapturing) return;
    let remaining = 3;
    setCountdown(3);
    const tick = () => {
      remaining -= 1;
      if (remaining <= 0) {
        setCountdown(null);
        void commitFrame();
        countdownTimerRef.current = null;
      } else {
        setCountdown(remaining);
        countdownTimerRef.current = window.setTimeout(tick, 900);
      }
    };
    countdownTimerRef.current = window.setTimeout(tick, 900);
  }, [commitFrame, countdown, isCapturing, stream]);

  const cancelCountdown = useCallback(() => {
    stopTimer(countdownTimerRef.current);
    countdownTimerRef.current = null;
    setCountdown(null);
  }, []);

  const retakeFrame = useCallback(async (index: number) => {
    setRetakeIndex(index);
    setFrameIndex(index);
    setNotice(null);
    setScreen("camera");
    await start("user");
  }, [start]);

  const startDeveloping = useCallback(() => {
    setDevelopStarted(true);
  }, []);

  const skipDevelopment = useCallback(() => {
    stopTimer(developTimerRef.current);
    developTimerRef.current = null;
    setDevelopStarted(false);
    setIsEjecting(false);
    setScreen("review");
  }, []);

  const updateDecorations = useCallback((next: Decoration[]) => {
    setHistory((current) => [...current.slice(-19), decorations]);
    setFuture([]);
    setDecorations(next);
  }, [decorations]);

  const addSticker = useCallback((symbol: string) => {
    const item: Decoration = {
      id: makeId(), kind: "sticker", content: symbol, x: 0.48, y: 0.38,
      scale: 1, rotation: 0, color: decorationColor, font: "sans", side: activeStrip,
    };
    updateDecorations([...decorations, item]);
    setSelectedDecoration(item.id);
  }, [activeStrip, decorationColor, decorations, updateDecorations]);

  const addText = useCallback(() => {
    const value = customText.trim();
    if (!value) return;
    const item: Decoration = {
      id: makeId(), kind: "text", content: value.slice(0, 36), x: 0.5, y: 0.68,
      scale: 1, rotation: 0, color: decorationColor, font: textFont, side: activeStrip,
    };
    updateDecorations([...decorations, item]);
    setSelectedDecoration(item.id);
  }, [activeStrip, customText, decorationColor, decorations, textFont, updateDecorations]);

  const removeSelected = useCallback(() => {
    if (!selectedDecoration) return;
    updateDecorations(decorations.filter((item) => item.id !== selectedDecoration));
    setSelectedDecoration(null);
  }, [decorations, selectedDecoration, updateDecorations]);

  const clearDecorations = useCallback(() => {
    if (!decorations.length) return;
    updateDecorations([]);
    setSelectedDecoration(null);
  }, [decorations, updateDecorations]);

  const undo = useCallback(() => {
    if (!history.length) return;
    const previous = history[history.length - 1]!;
    setFuture((current) => [...current, decorations]);
    setDecorations(previous);
    setHistory((current) => current.slice(0, -1));
    setSelectedDecoration(null);
  }, [decorations, history]);

  const redo = useCallback(() => {
    if (!future.length) return;
    const next = future[future.length - 1]!;
    setHistory((current) => [...current, decorations]);
    setDecorations(next);
    setFuture((current) => current.slice(0, -1));
    setSelectedDecoration(null);
  }, [decorations, future]);

  const changeSelected = useCallback((patch: Partial<Decoration>) => {
    if (!selectedDecoration) return;
    updateDecorations(decorations.map((item) => item.id === selectedDecoration ? { ...item, ...patch } : item));
  }, [decorations, selectedDecoration, updateDecorations]);

  const beginDecorationDrag = useCallback((event: ReactPointerEvent<HTMLButtonElement>, item: Decoration, side: StripSide) => {
    event.preventDefault();
    event.stopPropagation();
    const board = printRefs.current[side];
    if (!board) return;
    const rect = board.getBoundingClientRect();
    board.setPointerCapture(event.pointerId);
    dragRef.current = {
      id: item.id, side, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY,
      originX: item.x, originY: item.y, before: decorations,
    };
    setSelectedDecoration(item.id);
    setActiveStrip(side);
    // Normalized coordinate deltas are calculated in the board's coordinate space.
    dragRef.current.startX = rect.width ? (event.clientX - rect.left) / rect.width : item.x;
    dragRef.current.startY = rect.height ? (event.clientY - rect.top) / rect.height : item.y;
  }, [decorations]);

  const moveDecoration = useCallback((event: ReactPointerEvent<HTMLDivElement>, side: StripSide) => {
    const drag = dragRef.current;
    if (!drag || drag.side !== side || drag.pointerId !== event.pointerId) return;
    const board = printRefs.current[side];
    if (!board) return;
    const rect = board.getBoundingClientRect();
    const pointerX = (event.clientX - rect.left) / rect.width;
    const pointerY = (event.clientY - rect.top) / rect.height;
    const x = Math.max(0.04, Math.min(0.96, drag.originX + pointerX - drag.startX));
    const y = Math.max(0.04, Math.min(0.96, drag.originY + pointerY - drag.startY));
    setDecorations((current) => current.map((item) => item.id === drag.id ? { ...item, x, y } : item));
  }, []);

  const endDecorationDrag = useCallback((event: ReactPointerEvent<HTMLDivElement>, side: StripSide) => {
    const drag = dragRef.current;
    if (!drag || drag.side !== side || drag.pointerId !== event.pointerId) return;
    const changed = decorations.some((item) => item.id === drag.id && (Math.abs(item.x - drag.originX) > 0.001 || Math.abs(item.y - drag.originY) > 0.001));
    if (changed) {
      setHistory((current) => [...current.slice(-19), drag.before]);
      setFuture([]);
    }
    dragRef.current = null;
  }, [decorations]);

  const downloadPrint = useCallback(async () => {
    if (!photos.length || isExporting) return;
    setIsExporting(true);
    setNotice(null);
    try {
      const blob = await exportAfterglowPrint(photos, {
        format: exportFormat,
        border,
        filter: editorFilter,
        caption,
        decorations,
        layout: template.layout,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = exportFormat === "story" ? "afterglow-story.png" : "afterglow-photo-strip.png";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The print could not be exported.");
    } finally {
      setIsExporting(false);
    }
  }, [border, caption, decorations, editorFilter, exportFormat, isExporting, photos, template.layout]);

  const startOver = useCallback(() => {
    clearTimers();
    stop();
    revokePhotos(photos);
    setPhotos([]);
    setFrameIndex(0);
    setRetakeIndex(null);
    setCountdown(null);
    setDevelopStarted(false);
    setIsEjecting(false);
    setDecorations([]);
    setSelectedDecoration(null);
    setHistory([]);
    setFuture([]);
    setNotice(null);
    setScreen("landing");
  }, [clearTimers, photos, stop]);

  const goToEditor = useCallback(() => {
    setEditorFilter(photos[0]?.filter ?? "original");
    setDecorations([]);
    setHistory([]);
    setFuture([]);
    setScreen("editor");
  }, [photos]);

  // The booth produces two identical keepsake copies of the selected session.
  const photosForSide = (_side: StripSide) => photos;

  const renderPrintBoard = (side: StripSide, interactive: boolean, previewFilter: AfterglowFilterId | "capture" = "capture") => (
    <div
      className={`agx-print-board ${activeStrip === side && interactive ? "is-active" : ""}`}
      ref={(element) => { printRefs.current[side] = element; }}
      onPointerMove={interactive ? (event) => moveDecoration(event, side) : undefined}
      onPointerUp={interactive ? (event) => endDecorationDrag(event, side) : undefined}
      onPointerCancel={interactive ? (event) => endDecorationDrag(event, side) : undefined}
      onClick={interactive ? () => setActiveStrip(side) : undefined}
      aria-label={`${side} photo strip`}
    >
      <StripArtwork
        photos={photosForSide(side)}
        border={border}
        caption={caption}
        filter={previewFilter}
        layout={template.layout}
        templateId={template.id}
      />
      {decorations.filter((item) => item.side === side).map((item) => (
        <button
          key={item.id}
          type="button"
          className={`agx-decoration agx-decoration--${item.kind} ${selectedDecoration === item.id && interactive ? "is-selected" : ""}`}
          style={{ left: `${item.x * 100}%`, top: `${item.y * 100}%`, color: item.color, transform: `translate(-50%, -50%) rotate(${item.rotation}deg) scale(${item.scale})`, "--agx-decoration-font": item.font === "mono" ? "var(--font-mono)" : item.font === "sans" ? "var(--font-sans)" : "var(--font-display)" } as CSSProperties}
          onPointerDown={interactive ? (event) => beginDecorationDrag(event, item, side) : undefined}
          onClick={interactive ? (event) => { event.stopPropagation(); setSelectedDecoration(item.id); setActiveStrip(side); } : undefined}
          onFocus={interactive ? () => { setSelectedDecoration(item.id); setActiveStrip(side); } : undefined}
          onKeyDown={interactive ? (event) => {
            const step = event.shiftKey ? 0.02 : 0.006;
            if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              event.stopPropagation();
              const patch: Partial<Decoration> = {};
              if (event.key === "ArrowLeft") patch.x = Math.max(0.04, item.x - step);
              if (event.key === "ArrowRight") patch.x = Math.min(0.96, item.x + step);
              if (event.key === "ArrowUp") patch.y = Math.max(0.04, item.y - step);
              if (event.key === "ArrowDown") patch.y = Math.min(0.96, item.y + step);
              updateDecorations(decorations.map((decoration) => decoration.id === item.id ? { ...decoration, ...patch } : decoration));
            }
          } : undefined}
          aria-label={`${item.kind === "text" ? "Text" : "Sticker"}: ${item.content}`}
          aria-pressed={selectedDecoration === item.id && interactive}
          disabled={!interactive}
          tabIndex={interactive ? 0 : -1}
        >
          {item.content}
        </button>
      ))}
    </div>
  );

  return (
    <main className="agx-root">
      <input ref={fileInputRef} className="agx-visually-hidden" type="file" accept="image/*" multiple onChange={handleFiles} aria-label={`Choose up to ${captureCount} photographs`} />
      {notice && <div className="agx-notice" role="status">{notice}<button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message"><X size={14} /></button></div>}

      {screen === "landing" && (
        <>
          <section className="landing-stage" aria-label="Afterglow Camera landing">
            <section className="editorial-col">
              <p className="eyebrow">welcome to Afterglow Camera <span className="eyebrow-mark" aria-hidden="true">♡</span></p>
              <h1 className="hero-title"><span className="line-primary">Your Online</span><span className="line-accent">Photo Booth</span></h1>
              <p className="lead-copy">Strike a pose, catch the flash, and walk away with a strip worth keeping.</p>
              <p className="body-copy">Step behind the velvet curtain for a single portrait, a three-frame roll, or a four-frame strip. Your moments become two little keepsakes, ready to decorate and download privately.</p>
              <div className="action-row">
                <MagneticButton type="button" className="cta-primary" onClick={() => setScreen("templates")}>
                  <Camera size={20} strokeWidth={1.8} /><span>Step into the booth</span><span className="cta-arrow" aria-hidden="true">→</span>
                </MagneticButton>
                <button type="button" className="secondary-link" onClick={() => setHowOpen(true)}>Wait, how does it work?</button>
              </div>
              <button type="button" className="landing-upload-link" onClick={triggerUpload}><ImagePlus size={15} /> Bring a photograph instead</button>
              <p className="landing-privacy"><span aria-hidden="true" /> Nothing leaves your device.</p>
            </section>
            <LandingBooth />
          </section>
          {howOpen && (
            <div className="modal-backdrop is-open" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setHowOpen(false); }}>
              <section className="editorial-modal" role="dialog" aria-modal="true" aria-labelledby="agx-how-title">
                <div className="modal-header"><div><p className="modal-eyebrow">Inside the booth</p><h2 className="modal-title" id="agx-how-title">Ready when you are</h2></div><button type="button" className="modal-close" onClick={() => setHowOpen(false)} aria-label="Close"><X size={18} /></button></div>
                <ol className="steps-list"><li><span className="step-num">01</span><div className="step-text"><strong>Step behind the curtain</strong><span>Choose a print style, frame yourself and follow the pose prompts.</span></div></li><li><span className="step-num">02</span><div className="step-text"><strong>Fresh from the printer slot</strong><span>Review both keepsake prints and retake any shot you like.</span></div></li><li><span className="step-num">03</span><div className="step-text"><strong>Make it yours</strong><span>Choose a border, place keepsake stickers and save a crisp PNG.</span></div></li></ol>
                <p className="modal-note">Every photograph is processed locally in your browser — no account, no uploads.</p>
              </section>
            </div>
          )}
        </>
      )}

      {screen === "templates" && (
        <section className="agx-screen agx-template-screen" aria-labelledby="agx-template-title">
          <header className="agx-screen-header"><button type="button" className="agx-text-link" onClick={() => setScreen("landing")}><ArrowLeft size={15} /> Leave booth</button><span className="agx-meta">AFTERGLOW / PHOTO STRIPS</span></header>
          <div className="agx-template-heading"><p className="agx-overline">THE PRINT MENU</p><h1 id="agx-template-title">Pick your <em>booth.</em></h1><p>First choose how many moments to capture, then choose the layout that feels like you. Two little prints come out at the end.</p></div>
          <section className="agx-capture-count" aria-label="Choose how many photographs to take">
            <div className="agx-capture-count__copy">
              <span className="agx-overline">FIRST, THE MOMENTS</span>
              <strong>How many do you want to keep?</strong>
            </div>
            <div className="agx-capture-count__options" role="group" aria-label="Number of photographs">
              {([
                { count: 1, title: "Single", note: "one portrait" },
                { count: 3, title: "3 frames", note: "a little triptych" },
                { count: 4, title: "4 frames", note: "a classic strip" },
              ] as const).map((option) => (
                <button
                  type="button"
                  key={option.count}
                  className={captureCount === option.count ? "is-active" : ""}
                  aria-pressed={captureCount === option.count}
                  onClick={() => changeCaptureCount(option.count)}
                >
                  <span>{option.title}</span>
                  <small>{option.note}</small>
                </button>
              ))}
            </div>
          </section>

          <div className="agx-layout-picker">
            <div className="agx-layout-picker__topline">
              <span className="agx-overline">PRINT COMPOSITION</span>
              <span className="agx-meta">{availableTemplates.length} LAYOUTS · {captureCount} EXPOSURE{captureCount > 1 ? "S" : ""}</span>
            </div>
            <div
              className="agx-template-carousel"
              onPointerDown={handleCarouselPointerDown}
              onPointerUp={handleCarouselPointerUp}
              onPointerCancel={() => { carouselPointerRef.current = null; }}
              aria-label="Rotating print layout selector"
            >
              <button type="button" className="agx-carousel-arrow agx-carousel-arrow--prev" onClick={() => moveTemplateCarousel(-1)} aria-label="Previous layout"><ArrowLeft size={18} /></button>
              <div className="agx-template-carousel__stage">
                {availableTemplates.map((item, index) => {
                  let offset = index - templateIndex;
                  const half = Math.floor(availableTemplates.length / 2);
                  if (offset > half) offset -= availableTemplates.length;
                  if (offset < -half) offset += availableTemplates.length;
                  const distance = Math.abs(offset);
                  if (distance > 2) return null;
                  const style = {
                    "--agx-card-x": `${offset * 198}px`,
                    "--agx-card-x-mobile": `${offset * 145}px`,
                    "--agx-card-y": `${distance * 13}px`,
                    "--agx-card-rotate-y": `${offset * -17}deg`,
                    "--agx-card-rotate-z": `${offset * -4}deg`,
                    "--agx-card-scale": distance === 0 ? "1" : distance === 1 ? ".86" : ".72",
                    "--agx-card-opacity": distance === 0 ? "1" : distance === 1 ? ".78" : ".48",
                    "--agx-card-depth": String(20 - distance),
                  } as CSSProperties;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`agx-template-card ${distance === 0 ? "is-selected" : "is-neighbor"}`}
                      style={style}
                      onClick={() => selectTemplate(item.id)}
                      aria-pressed={selectedTemplate === item.id}
                      aria-label={`${item.name}, ${item.count} photographs`}
                    >
                      <div className={`agx-template-art agx-template-art--${item.id}`}>
                        <span className="agx-template-number">{String(index + 1).padStart(2, "0")}</span>
                        <div className={`agx-mini-strip agx-mini-strip--${item.layout}`}>
                          {Array.from({ length: item.count }, (_, frame) => <i key={frame} />)}
                        </div>
                        <span className="agx-template-art__format">{item.layout === "grid" ? "CONTACT GRID" : item.layout === "single" ? "PORTRAIT" : item.layout === "noir" ? "NOIR STRIP" : item.layout === "tape" ? "TAPE STRIP" : item.layout === "triptych" ? "TRIPTYCH" : "VERTICAL STRIP"}</span>
                      </div>
                      <div className="agx-template-card-copy">
                        <span className="agx-overline">{item.badge}</span>
                        <strong>{item.name}</strong>
                        <small>{item.note}</small>
                      </div>
                      <span className="agx-template-check">{distance === 0 ? <Check size={16} /> : <ArrowRight size={16} />}</span>
                    </button>
                  );
                })}
              </div>
              <button type="button" className="agx-carousel-arrow agx-carousel-arrow--next" onClick={() => moveTemplateCarousel(1)} aria-label="Next layout"><ArrowRight size={18} /></button>
            </div>
            <div className="agx-carousel-pagination" aria-live="polite">
              <span className="agx-meta">LAYOUT {String(templateIndex + 1).padStart(2, "0")} / {String(availableTemplates.length).padStart(2, "0")}</span>
              <span className="agx-carousel-pagination__dots">{availableTemplates.map((item, index) => <button key={item.id} type="button" className={index === templateIndex ? "is-active" : ""} onClick={() => selectTemplate(item.id)} aria-label={`Show ${item.name}`} />)}</span>
              <span className="agx-meta">SWIPE OR TURN THE CARDS</span>
            </div>
          </div>
          <div className="agx-template-footer">
            <span className="agx-meta">{captureCount} EXPOSURE{captureCount > 1 ? "S" : ""} · TWO PRINT COPIES · LOCAL PROCESSING</span>
            <MagneticButton type="button" className="agx-primary-button" onClick={() => void beginSession()}>Use this layout <ArrowRight size={16} /></MagneticButton>
          </div>
        </section>
      )}

      {screen === "camera" && (
        <section className="agx-screen agx-camera-screen" aria-labelledby="agx-pose-title">
          <header className="agx-screen-header"><button type="button" className="agx-text-link" onClick={() => { cancelCountdown(); stop(); setScreen("templates"); }}><ArrowLeft size={15} /> Leave booth</button><span className="agx-meta">POSE {String(poseNumber).padStart(2, "0")} OF {String(captureCount).padStart(2, "0")}</span></header>
          <div className="agx-camera-heading"><p className="agx-overline">AFTERGLOW PHOTO BOOTH</p><h1 id="agx-pose-title">{currentPose.title}</h1><p>{currentPose.note}</p></div>
          <div className="agx-camera-layout">
            <div className={`agx-camera-housing ${countdown !== null ? "is-counting" : ""}`}>
              <div className="agx-camera-housing-top"><span className="agx-camera-lens-dot" /><span className="agx-camera-led" /><span className="agx-meta">LIVE VIEW / 4:3</span></div>
              <div className="agx-live-frame">
                {stream ? <video ref={videoRef} autoPlay muted playsInline className={`agx-live-video ${facingMode === "user" ? "agx-live-video--selfie" : ""}`} style={{ filter: filterCss(activeFilter) }} aria-label="Live camera preview" /> : (
                  <div className="agx-camera-empty"><div className="agx-empty-lens"><Camera size={28} /></div><p>{cameraError ?? "The booth is ready when you are."}</p><button type="button" className="agx-small-button" onClick={() => void start()}>Try camera again</button><button type="button" className="agx-small-text" onClick={triggerUpload}>Use a photograph instead</button></div>
                )}
                <div className="agx-viewfinder-guides" aria-hidden="true"><span /><span /><span /><span /></div>
                {countdown !== null && <div className="agx-countdown" aria-live="assertive"><span>{countdown}</span></div>}
                {isCapturing && <div className="agx-capture-flash" aria-hidden="true" />}
                <span className="agx-live-badge"><i /> LIVE</span>
              </div>
              <div className="agx-camera-housing-bottom"><span>LOOK HERE, JUST A MOMENT</span><span>NO. {String(poseNumber).padStart(2, "0")}</span></div>
            </div>

            <aside className="agx-camera-console" aria-label="Camera controls">
              <div className="agx-camera-console__heading">
                <span className="agx-overline">FILTER LOOKS</span>
                <span className="agx-meta">01-09</span>
              </div>
              <div className="agx-filter-rail" role="group" aria-label="Choose film filter">
                <div className="agx-filter-rail__scroll">
                  {FILTERS.map((item) => (
                    <button key={item.id} type="button" className={`agx-filter-choice ${activeFilter === item.id ? "is-active" : ""}`} onClick={() => setActiveFilter(item.id)} aria-pressed={activeFilter === item.id}>
                      <span className={`agx-filter-swatch agx-filter-swatch--${item.id}`} />
                      <span className="agx-filter-choice__copy"><strong>{item.label}</strong><small>{item.note}</small></span>
                      {activeFilter === item.id && <Check size={14} />}
                    </button>
                  ))}
                </div>
              </div>
              <div className="agx-camera-console__shutter">
                <button type="button" className="agx-shutter agx-shutter--compact" onClick={startCountdown} disabled={!stream || countdown !== null || isCapturing} aria-label="Take the photograph"><span /></button>
                <span className="agx-overline">{countdown !== null ? "HOLD THAT THOUGHT" : isCapturing ? "KEEPING THIS MOMENT" : "TAKE THE SHOT"}</span>
              </div>
              <div className="agx-camera-console__utilities">
                <button type="button" className="agx-tool-button" onClick={() => void switchCamera()}><FlipHorizontal size={17} /><span>{facingMode === "user" ? "Rear camera" : "Selfie camera"}</span></button>
                <button type="button" className="agx-tool-button" onClick={triggerUpload}><ImagePlus size={17} /><span>Upload</span></button>
              </div>
            </aside>
          </div>
          <div className="agx-frame-progress" aria-label={`${photos.length} of ${captureCount} photographs captured`}>
            <span className="agx-meta">YOUR {captureCount === 1 ? "PORTRAIT" : `${captureCount} MOMENTS`}</span>
            <div className="agx-progress-frames">{Array.from({ length: captureCount }, (_, index) => <span key={index} className={index < photos.length ? "is-filled" : index === frameIndex ? "is-current" : ""}>{index < photos.length ? <Check size={13} /> : `0${index + 1}`}</span>)}</div>
            <span className="agx-meta">{String(photos.length).padStart(2, "0")} / {String(captureCount).padStart(2, "0")}</span>
          </div>
        </section>
      )}

      {screen === "develop" && (
        <section className="agx-screen agx-develop-screen" aria-labelledby="agx-develop-title">
          <header className="agx-screen-header"><span className="agx-meta">AFTERGLOW / PRINT ROOM</span><span className="agx-meta">EXPOSURE {String(captureCount).padStart(2, "0")} / {String(captureCount).padStart(2, "0")}</span></header>
          <div className="agx-develop-heading"><p className="agx-overline">FRESH FROM THE BOOTH</p><h1 id="agx-develop-title">A little story, <em>coming through.</em></h1><p>The paper is warm. Give it a moment.</p></div>
          <div className={`agx-eject-stage ${isEjecting ? "is-ejecting" : "is-settled"}`}>
            <div className="agx-printer-slot"><span /><span /><span /></div>
            <div className={`agx-ejected-pair ${developStarted ? "is-developing" : ""}`}>
              <div className="agx-ejected-print"><StripArtwork photos={photosForSide("left")} border={border} caption={caption} filter="capture" layout={template.layout} templateId={template.id} /></div>
              <div className="agx-ejected-print"><StripArtwork photos={photosForSide("right")} border={border} caption={caption} filter="capture" layout={template.layout} templateId={template.id} /></div>
            </div>
          </div>
          {!developStarted ? <div className="agx-develop-actions"><button type="button" className="agx-primary-button" onClick={startDeveloping}>Tap to develop <Sparkles size={16} /></button><button type="button" className="agx-text-link" onClick={skipDevelopment}>Skip development <ArrowRight size={15} /></button></div> : <div className="agx-develop-progress"><div><span>DEVELOPING</span><span>LET THE LIGHT FIND ITS WAY</span></div><i /><button type="button" className="agx-text-link" onClick={skipDevelopment}>Skip development <ArrowRight size={15} /></button></div>}
        </section>
      )}

      {screen === "review" && (
        <section className="agx-screen agx-review-screen" aria-labelledby="agx-review-title">
          <header className="agx-screen-header"><button type="button" className="agx-text-link" onClick={() => setScreen("templates")}><ArrowLeft size={15} /> Back to booth</button><span className="agx-meta">YOUR CONTACT SHEET / {String(captureCount).padStart(2, "0")}</span></header>
          <div className="agx-review-heading"><p className="agx-overline">FRESH FROM THE BOOTH</p><h1 id="agx-review-title">Keep the <em>good ones.</em></h1><p>Take another look. You can retake any frame before decorating your strip.</p></div>
          <div className="agx-review-layout"><div className="agx-review-print">{renderPrintBoard("left", false)}{renderPrintBoard("right", false)}</div><aside className="agx-review-panel"><span className="agx-overline">YOUR {captureCount} FRAME{captureCount > 1 ? "S" : ""}</span><div className="agx-review-frames">{photos.map((photo, index) => <div className="agx-review-frame" key={photo.id}><img src={photo.src} alt={`Frame ${index + 1}`} style={{ filter: filterCss(photo.filter) }} /><div><span className="agx-meta">FRAME 0{index + 1}</span><button type="button" className="agx-small-text" onClick={() => void retakeFrame(index)}>Retake</button></div></div>)}</div><div className="agx-review-actions"><MagneticButton type="button" className="agx-primary-button" onClick={goToEditor}>Make it yours <ArrowRight size={16} /></MagneticButton><button type="button" className="agx-text-link" onClick={() => { revokePhotos(photos); setPhotos([]); setRetakeIndex(null); setFrameIndex(0); setCountdown(null); setScreen("camera"); void start("user"); }}><RotateCcw size={14} /> Retake all</button></div></aside></div>
        </section>
      )}

      {screen === "editor" && (
        <section className="agx-screen agx-editor-screen" aria-labelledby="agx-editor-title">
          <header className="agx-screen-header"><button type="button" className="agx-text-link" onClick={() => setScreen("review")}><ArrowLeft size={15} /> Back to your frames</button><span className="agx-meta">PHOTO STRIPS / STUDIO 01</span></header>
          <div className="agx-editor-layout">
            <section className="agx-editor-preview" aria-label="Photo strip preview">
              <div className="agx-preview-heading"><span className="agx-overline">FRESH FROM THE BOOTH</span><h2>Your little <em>keepsake.</em></h2></div>
              <div className="agx-double-prints">{renderPrintBoard("left", true, editorFilter)}{renderPrintBoard("right", true, editorFilter)}</div>
              <div className="agx-strip-switcher"><span className="agx-meta">DECORATING</span><button type="button" className={activeStrip === "left" ? "is-active" : ""} onClick={() => setActiveStrip("left")}>Left strip</button><button type="button" className={activeStrip === "right" ? "is-active" : ""} onClick={() => setActiveStrip("right")}>Right strip</button></div>
              <div className="agx-border-colors"><span className="agx-overline">CHANGE STRIP COLOR</span>{BORDER_OPTIONS.map((item) => <button key={item.id} type="button" className={border === item.id ? "is-active" : ""} onClick={() => setBorder(item.id)} aria-label={`${item.label} border`}><i style={{ background: item.color }} /><span>{item.label}</span></button>)}</div>
            </section>
            <aside className="agx-editor-panel">
              <div className="agx-panel-heading"><span className="agx-overline">PHOTO STRIPS</span><h1 id="agx-editor-title">Make it <em>yours.</em></h1></div>
              <section className="agx-editor-section"><label className="agx-field-label">Border</label><div className="agx-choice-row">{BORDER_OPTIONS.slice(0, 3).map((item) => <button key={item.id} type="button" className={border === item.id ? "is-active" : ""} onClick={() => setBorder(item.id)}>{item.label}</button>)}</div></section>
              <section className="agx-editor-section"><label className="agx-field-label">Photo color</label><div className="agx-choice-row">{FILTERS.map((item) => <button key={item.id} type="button" className={editorFilter === item.id ? "is-active" : ""} onClick={() => setEditorFilter(item.id)}>{item.label}</button>)}</div></section>
              <section className="agx-editor-section"><label className="agx-field-label" htmlFor="agx-caption">Strip caption</label><input id="agx-caption" className="agx-text-input" value={caption} maxLength={34} onChange={(event) => setCaption(event.target.value)} /></section>
              <section className="agx-editor-section"><span className="agx-field-label">Decorate your strips</span><p className="agx-helper">Choose a strip, add a sticker or text, then drag it into place.</p><div className="agx-sticker-grid">{STICKERS.map((item) => <button type="button" key={item.label} onClick={() => addSticker(item.symbol)} aria-label={`Add ${item.label}`} title={item.label}>{item.symbol}</button>)}</div></section>
              <section className="agx-editor-section"><label className="agx-field-label" htmlFor="agx-custom-text">Custom text</label><div className="agx-add-text"><input id="agx-custom-text" className="agx-text-input" value={customText} maxLength={36} onChange={(event) => setCustomText(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") addText(); }} /><button type="button" className="agx-small-button" onClick={addText}>Add text</button></div><label className="agx-field-label" htmlFor="agx-font-style">Text style</label><select id="agx-font-style" className="agx-select" value={textFont} onChange={(event) => setTextFont(event.target.value as Decoration["font"])}><option value="italic">Italic serif</option><option value="serif">Editorial serif</option><option value="sans">Clean sans</option><option value="script">Handwritten</option><option value="mono">Monospace</option></select></section>
              <section className="agx-editor-section"><span className="agx-field-label">Decoration color</span><div className="agx-color-swatches">{DECORATION_COLORS.map((item) => <button key={item.value} type="button" className={decorationColor === item.value ? "is-active" : ""} onClick={() => { setDecorationColor(item.value); if (selectedDecoration) changeSelected({ color: item.value }); }} aria-label={item.label}><i style={{ background: item.value }} /></button>)}</div><label className="agx-field-label" htmlFor="agx-size">Decoration size</label><input id="agx-size" className="agx-range" type="range" min="0.55" max="1.8" step="0.05" value={selectedItem?.scale ?? 1} onChange={(event) => changeSelected({ scale: Number(event.target.value) })} disabled={!selectedItem} /><label className="agx-field-label" htmlFor="agx-rotation">Rotation</label><input id="agx-rotation" className="agx-range" type="range" min="-45" max="45" step="1" value={selectedItem?.rotation ?? 0} onChange={(event) => changeSelected({ rotation: Number(event.target.value) })} disabled={!selectedItem} /><div className="agx-edit-actions"><button type="button" onClick={removeSelected} disabled={!selectedDecoration}>Remove selected</button><button type="button" onClick={undo} disabled={!history.length}><Undo2 size={14} /> Undo</button><button type="button" onClick={redo} disabled={!future.length}>Redo</button><button type="button" onClick={clearDecorations} disabled={!decorations.length}><Trash2 size={14} /> Clear decorations</button></div><p className="agx-helper">Select a decoration to move it. Use the arrow keys for fine positioning.</p></section>
              <section className="agx-editor-section agx-export-section"><span className="agx-field-label">Download format</span><div className="agx-choice-row"><button type="button" className={exportFormat === "photo-strip" ? "is-active" : ""} onClick={() => setExportFormat("photo-strip")}>Photo strip</button><button type="button" className={exportFormat === "story" ? "is-active" : ""} onClick={() => setExportFormat("story")}>9:16 Story</button></div><MagneticButton type="button" className="agx-primary-button agx-download-button" onClick={downloadPrint} disabled={isExporting}>{isExporting ? "Preparing PNG…" : "Download PNG"} <Download size={16} /></MagneticButton><button type="button" className="agx-text-link" onClick={() => setScreen("final")}>Finish & present <ArrowRight size={14} /></button></section>
            </aside>
          </div>
        </section>
      )}

      {screen === "final" && (
        <section className="agx-screen agx-final-screen" aria-labelledby="agx-final-title">
          <header className="agx-screen-header"><button type="button" className="agx-text-link" onClick={() => setScreen("editor")}><ArrowLeft size={15} /> Edit again</button><span className="agx-meta">AFTERGLOW / FINAL PRINT</span></header>
          <div className="agx-final-heading"><p className="agx-overline">YOUR MOMENT, MADE YOURS</p><h1 id="agx-final-title">A little evidence <em>of now.</em></h1><p>Keep it close. Send it to someone. Print it later.</p></div>
          <div className="agx-final-print">{renderPrintBoard("left", false, editorFilter)}{renderPrintBoard("right", false, editorFilter)}</div>
          <div className="agx-final-actions"><div className="agx-choice-row"><button type="button" className={exportFormat === "photo-strip" ? "is-active" : ""} onClick={() => setExportFormat("photo-strip")}>Photo strip</button><button type="button" className={exportFormat === "story" ? "is-active" : ""} onClick={() => setExportFormat("story")}>9:16 Story</button></div><MagneticButton type="button" className="agx-primary-button" onClick={downloadPrint} disabled={isExporting}>{isExporting ? "Preparing PNG…" : "Download PNG"} <Download size={16} /></MagneticButton><button type="button" className="agx-text-link" onClick={startOver}>Start over <RotateCcw size={14} /></button></div>
        </section>
      )}
    </main>
  );
}
