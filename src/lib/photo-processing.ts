export const FILM_FILTERS = [
  { id: "original", label: "Original", note: "Clean light", css: "none" },
  { id: "warm", label: "Golden", note: "Soft amber", css: "sepia(28%) saturate(1.13) contrast(1.04)" },
  { id: "silver", label: "Silver", note: "Quiet grain", css: "grayscale(100%) contrast(1.12)" },
  { id: "faded", label: "Faded", note: "Late summer", css: "sepia(18%) saturate(0.78) brightness(1.04) contrast(0.9)" },
] as const;

export type FilmFilterId = (typeof FILM_FILTERS)[number]["id"];

const FILTERS: Record<FilmFilterId, string> = {
  original: "none",
  warm: "sepia(28%) saturate(1.13) contrast(1.04)",
  silver: "grayscale(100%) contrast(1.12)",
  faded: "sepia(18%) saturate(0.78) brightness(1.04) contrast(0.9)",
};

export function getFilterStyle(filter: FilmFilterId): string {
  return FILTERS[filter];
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The photograph could not be prepared for export."));
    }, "image/jpeg", 0.94);
  });
}

function createPhotoCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function contextFor(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not open the photo workspace.");
  return context;
}

export async function captureVideoFrame(
  video: HTMLVideoElement,
  filter: FilmFilterId,
  mirrorX = false,
): Promise<Blob> {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) throw new Error("The camera is still finding its focus. Try again in a moment.");

  const canvas = createPhotoCanvas(width, height);
  const context = contextFor(canvas);
  context.filter = FILTERS[filter];
  if (mirrorX) {
    context.translate(width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(video, 0, 0, width, height);
  context.filter = "none";
  return canvasToJpeg(canvas);
}

export async function processImageFile(file: File, filter: FilmFilterId): Promise<Blob> {
  const image = await createImageBitmap(file);
  try {
    const canvas = createPhotoCanvas(image.width, image.height);
    const context = contextFor(canvas);
    context.filter = FILTERS[filter];
    context.drawImage(image, 0, 0, image.width, image.height);
    context.filter = "none";
    return await canvasToJpeg(canvas);
  } finally {
    image.close();
  }
}

function cssToken(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function drawCover(
  context: CanvasRenderingContext2D,
  image: ImageBitmap,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const scale = Math.max(width / image.width, height / image.height);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = (image.width - sourceWidth) / 2;
  const sourceY = (image.height - sourceHeight) / 2;
  context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
}

export async function composePhotoStrip(photos: Blob[], caption: string): Promise<Blob> {
  if (photos.length !== 3 && photos.length !== 4) {
    throw new Error("A photo strip needs either three or four frames.");
  }

  const images = await Promise.all(photos.map((photo) => createImageBitmap(photo)));
  try {
    const width = 1000;
    const margin = 48;
    const gap = 26;
    const photoWidth = width - margin * 2;
    const photoHeight = Math.round(photoWidth * 0.72);
    const footerHeight = 178;
    const height = margin * 2 + images.length * photoHeight + (images.length - 1) * gap + footerHeight;
    const canvas = createPhotoCanvas(width, height);
    const context = contextFor(canvas);
    context.fillStyle = cssToken("--film", "oklch(0.91 0.045 82)");
    context.fillRect(0, 0, width, height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    for (const [index, image] of images.entries()) {
      const top = margin + index * (photoHeight + gap);
      drawCover(context, image, margin, top, photoWidth, photoHeight);
    }

    const ink = cssToken("--ink", "oklch(0.2 0.025 20)");
    context.fillStyle = ink;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "500 19px 'DM Mono', monospace";
    context.fillText("AFTERGLOW  /  " + String(images.length).padStart(2, "0") + " EXPOSURES", width / 2, height - 108);
    context.font = "italic 36px 'Cormorant Garamond', Georgia, serif";
    const cleanCaption = caption.trim().slice(0, 34) || "a moment to keep";
    context.fillText(cleanCaption, width / 2, height - 58);

    return await canvasToJpeg(canvas);
  } finally {
    for (const image of images) image.close();
  }
}