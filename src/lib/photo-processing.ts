export const FILM_FILTERS = [
  { id: "original", label: "Original", note: "Clean light", css: "none" },
  {
    id: "warm",
    label: "Golden",
    note: "Soft amber",
    css: "sepia(28%) saturate(1.13) contrast(1.04)",
  },
  { id: "silver", label: "Silver", note: "Quiet grain", css: "grayscale(100%) contrast(1.12)" },
  {
    id: "faded",
    label: "Faded",
    note: "Late summer",
    css: "sepia(18%) saturate(0.78) brightness(1.04) contrast(0.9)",
  },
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

export async function exportPhotoAsPng(photo: Blob): Promise<Blob> {
  if (photo.type === "image/png") {
    return photo;
  }

  const image = await createImageBitmap(photo);
  try {
    const canvas = createPhotoCanvas(image.width, image.height);
    const context = contextFor(canvas);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, image.width, image.height);
    return await canvasToPng(canvas);
  } finally {
    image.close();
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: "image/jpeg" | "image/png",
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("The photograph could not be prepared for export."));
      },
      type,
      quality,
    );
  });
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return canvasToBlob(canvas, "image/jpeg", 0.94);
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return canvasToBlob(canvas, "image/png");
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

function applyFallbackPixelFilter(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  filter: FilmFilterId,
): void {
  if (filter === "original") return;
  const imageData = context.getImageData(0, 0, width, height);
  const data = imageData.data;

  const clamp = (value: number) => Math.max(0, Math.min(255, value));

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] ?? 0;
    let g = data[i + 1] ?? 0;
    let b = data[i + 2] ?? 0;

    if (filter === "silver") {
      const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const contrasted = (gray - 128) * 1.12 + 128;
      r = contrasted;
      g = contrasted;
      b = contrasted;
    } else if (filter === "warm") {
      const sr = r * 0.393 + g * 0.769 + b * 0.189;
      const sg = r * 0.349 + g * 0.686 + b * 0.168;
      const sb = r * 0.272 + g * 0.534 + b * 0.131;
      r = r * 0.72 + sr * 0.28;
      g = g * 0.72 + sg * 0.28;
      b = b * 0.72 + sb * 0.28;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = (lum + (r - lum) * 1.13 - 128) * 1.04 + 128;
      g = (lum + (g - lum) * 1.13 - 128) * 1.04 + 128;
      b = (lum + (b - lum) * 1.13 - 128) * 1.04 + 128;
    } else if (filter === "faded") {
      const sr = r * 0.393 + g * 0.769 + b * 0.189;
      const sg = r * 0.349 + g * 0.686 + b * 0.168;
      const sb = r * 0.272 + g * 0.534 + b * 0.131;
      r = r * 0.82 + sr * 0.18;
      g = g * 0.82 + sg * 0.18;
      b = b * 0.82 + sb * 0.18;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = ((lum + (r - lum) * 0.78) * 1.04 - 128) * 0.9 + 128;
      g = ((lum + (g - lum) * 0.78) * 1.04 - 128) * 0.9 + 128;
      b = ((lum + (b - lum) * 0.78) * 1.04 - 128) * 0.9 + 128;
    }

    data[i] = clamp(r);
    data[i + 1] = clamp(g);
    data[i + 2] = clamp(b);
  }

  context.putImageData(imageData, 0, 0);
}

function drawWithFilmFilter(
  context: CanvasRenderingContext2D,
  source: CanvasImageSource,
  width: number,
  height: number,
  filter: FilmFilterId,
  mirrorX = false,
): void {
  const supportsCanvasFilter = typeof context.filter === "string";
  if (supportsCanvasFilter) {
    context.filter = FILTERS[filter];
  }

  if (mirrorX) {
    context.save();
    context.translate(width, 0);
    context.scale(-1, 1);
    context.drawImage(source, 0, 0, width, height);
    context.restore();
  } else {
    context.drawImage(source, 0, 0, width, height);
  }

  if (supportsCanvasFilter) {
    context.filter = "none";
  } else {
    applyFallbackPixelFilter(context, width, height, filter);
  }
}

export async function captureVideoFrame(
  video: HTMLVideoElement,
  filter: FilmFilterId,
  mirrorX = false,
): Promise<Blob> {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height)
    throw new Error("The camera is still finding its focus. Try again in a moment.");

  const canvas = createPhotoCanvas(width, height);
  const context = contextFor(canvas);
  drawWithFilmFilter(context, video, width, height, filter, mirrorX);
  return canvasToJpeg(canvas);
}

export async function processImageFile(file: File, filter: FilmFilterId): Promise<Blob> {
  const image = await createImageBitmap(file);
  try {
    const canvas = createPhotoCanvas(image.width, image.height);
    const context = contextFor(canvas);
    drawWithFilmFilter(context, image, image.width, image.height, filter);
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
    const height =
      margin * 2 + images.length * photoHeight + (images.length - 1) * gap + footerHeight;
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
    context.fillText(
      "AFTERGLOW  /  " + String(images.length).padStart(2, "0") + " EXPOSURES",
      width / 2,
      height - 108,
    );
    context.font = "italic 36px 'Cormorant Garamond', Georgia, serif";
    const cleanCaption = caption.trim().slice(0, 34) || "a moment to keep";
    context.fillText(cleanCaption, width / 2, height - 58);

    return await canvasToPng(canvas);
  } finally {
    for (const image of images) image.close();
  }
}
