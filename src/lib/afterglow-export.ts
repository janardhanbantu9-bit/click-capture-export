import type {
  AfterglowFilterId,
  AfterglowPhoto,
  BorderId,
  Decoration,
  ExportFormat,
  TemplateLayout,
} from "@/components/afterglow/types";

const FILTER_CSS: Record<AfterglowFilterId, string> = {
  original: "none",
  "golden-hour": "brightness(1.03) contrast(1.12) saturate(1.25) sepia(0.12) hue-rotate(-5deg)",
  "rich-contrast": "brightness(1.0) contrast(1.25) saturate(1.1)",
  "warm-film": "brightness(1.02) contrast(1.1) saturate(1.15) sepia(0.18) hue-rotate(-8deg)",
  "studio-glow": "brightness(1.06) contrast(1.08) saturate(1.2)",
  "noir-deep": "brightness(1.08) contrast(1.3) grayscale(1)",
  sunkissed: "brightness(1.04) contrast(1.15) saturate(1.3) sepia(0.08)",
  velvet: "brightness(0.98) contrast(1.22) saturate(1.18) hue-rotate(-3deg)",
  "matte-warm": "brightness(1.0) contrast(1.05) saturate(1.1) sepia(0.15) hue-rotate(-6deg)",
};

const BORDER_COLORS: Record<BorderId, string> = {
  cranberry: "#a93450",
  evergreen: "#29463a",
  classic: "#f7eee3",
  black: "#24191c",
};

const DISPLAY_FONT = '"Niven", "Instrument Serif", Georgia, serif';
const SANS_FONT = '"DM Sans", Arial, sans-serif';
const MONO_FONT = '"JetBrains Mono", monospace';

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: ImageBitmap,
  x: number,
  y: number,
  width: number,
  height: number,
  filter: string,
) {
  const scale = Math.max(width / image.width, height / image.height);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = (image.width - sourceWidth) / 2;
  const sourceY = (image.height - sourceHeight) / 2;
  ctx.save();
  ctx.filter = filter;
  ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
  ctx.restore();
}

function fontFamily(font: Decoration["font"], scale: number): string {
  switch (font) {
    case "italic":
    case "script":
      return `italic ${Math.round(50 * scale)}px ${DISPLAY_FONT}`;
    case "sans":
      return `600 ${Math.round(42 * scale)}px ${SANS_FONT}`;
    case "mono":
      return `500 ${Math.round(34 * scale)}px ${MONO_FONT}`;
    default:
      return `${Math.round(48 * scale)}px ${DISPLAY_FONT}`;
  }
}

function drawDecorations(
  ctx: CanvasRenderingContext2D,
  decorations: Decoration[],
  side: "left" | "right",
  x: number,
  y: number,
  width: number,
  height: number,
) {
  for (const item of decorations.filter((decoration) => decoration.side === side)) {
    const centerX = x + item.x * width;
    const centerY = y + item.y * height;
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate((item.rotation * Math.PI) / 180);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = item.color;
    ctx.shadowColor = "rgba(48, 13, 28, 0.22)";
    ctx.shadowBlur = 7;

    if (item.kind === "sticker") {
      ctx.font = `${Math.round(62 * item.scale)}px ${SANS_FONT}`;
      ctx.fillText(item.content, 0, 0);
    } else {
      ctx.font = fontFamily(item.font, item.scale);
      ctx.fillText(item.content.slice(0, 36), 0, 0, width * 0.68);
    }
    ctx.restore();
  }
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("PNG export failed."))),
      "image/png",
    );
  });
}

type StripLayout = {
  side: "left" | "right";
  x: number;
  y: number;
  width: number;
  frameGap: number;
  padding: number;
  footerHeight: number;
};

function drawStrip(
  ctx: CanvasRenderingContext2D,
  images: ImageBitmap[],
  layout: StripLayout,
  options: {
    border: BorderId;
    filter: AfterglowFilterId;
    caption: string;
    decorations: Decoration[];
    layout: TemplateLayout;
  },
) {
  if (!images.length) return;

  const isGrid = options.layout === "grid";
  const frameWidth = isGrid ? (layout.width - layout.frameGap) / 2 : layout.width;
  const frameHeight = isGrid
    ? frameWidth * 0.78
    : options.layout === "single"
      ? layout.width * 1.16
      : options.layout === "triptych"
        ? layout.width / 1.78
        : layout.width / 1.23;
  const rows = isGrid ? Math.ceil(images.length / 2) : images.length;
  const photoHeight = rows * frameHeight + Math.max(0, rows - 1) * layout.frameGap;
  const paperWidth = layout.width + layout.padding * 2;
  const paperHeight = photoHeight + layout.padding * 2 + layout.footerHeight;
  const paperX = layout.x - layout.padding;
  const paperY = layout.y - layout.padding;

  ctx.save();
  ctx.shadowColor = "rgba(53, 15, 31, 0.36)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 15;
  ctx.fillStyle = BORDER_COLORS[options.border];
  roundedRect(ctx, paperX, paperY, paperWidth, paperHeight, 3);
  ctx.fill();
  ctx.restore();

  images.forEach((image, index) => {
    const column = isGrid ? index % 2 : 0;
    const row = isGrid ? Math.floor(index / 2) : index;
    const frameX = layout.x + column * (frameWidth + layout.frameGap);
    const frameY = layout.y + row * (frameHeight + layout.frameGap);
    drawCover(ctx, image, frameX, frameY, frameWidth, frameHeight, FILTER_CSS[options.filter]);
  });

  if (options.layout === "tape") {
    const tapeInk = options.border === "cranberry" ? "#fff3ec" : "#6b3347";
    ctx.save();
    ctx.fillStyle = tapeInk;
    ctx.font = `500 ${Math.max(8, layout.padding * 0.48)}px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.translate(paperX + layout.padding * 0.48, paperY + paperHeight / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("AFTERGLOW", 0, 0);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = tapeInk;
    ctx.font = `500 ${Math.max(8, layout.padding * 0.48)}px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.translate(paperX + paperWidth - layout.padding * 0.48, paperY + paperHeight / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillText("AFTERGLOW", 0, 0);
    ctx.restore();
  }

  const ink = options.border === "classic" ? "#56323c" : "#fff7ef";
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `500 ${Math.max(10, layout.width * 0.043)}px ${MONO_FONT}`;
  ctx.fillText(
    `AFTERGLOW / ${String(images.length).padStart(2, "0")} FRAMES`,
    layout.x + layout.width / 2,
    layout.y + photoHeight + layout.padding + layout.footerHeight * 0.36,
  );
  ctx.font = `italic ${Math.max(18, layout.width * 0.09)}px ${DISPLAY_FONT}`;
  ctx.fillText(
    (options.caption.trim() || "a moment to keep").slice(0, 34),
    layout.x + layout.width / 2,
    layout.y + photoHeight + layout.padding + layout.footerHeight * 0.72,
    layout.width - 20,
  );

  // Coordinates are normalized against the complete paper board, including its border and footer.
  drawDecorations(
    ctx,
    options.decorations,
    layout.side,
    paperX,
    paperY,
    paperWidth,
    paperHeight,
  );
}

export async function exportAfterglowPrint(
  photos: AfterglowPhoto[],
  options: {
    format: ExportFormat;
    border: BorderId;
    filter: AfterglowFilterId;
    caption: string;
    decorations: Decoration[];
    layout: TemplateLayout;
  },
): Promise<Blob> {
  if (!photos.length) throw new Error("There are no photographs to export yet.");

  const images = await Promise.all(photos.map((photo) => createImageBitmap(photo.blob)));
  try {
    const leftImages = images.slice(0, 4);
    const rightImages = images.slice(0, 4);
    const hasRightStrip = rightImages.length > 0;
    const isStory = options.format === "story";
    const canvas = document.createElement("canvas");
    canvas.width = isStory ? 1080 : 1200;
    canvas.height = isStory ? 1920 : 1700;

    const stripCount = hasRightStrip ? 2 : 1;
    const stripWidth = isStory ? 340 : 420;
    const frameGap = isStory ? 10 : 13;
    const padding = isStory ? 18 : 24;
    const footerHeight = isStory ? 92 : 112;
    const gridFrameWidth = (stripWidth - frameGap) / 2;
    const frameHeight = options.layout === "grid"
      ? gridFrameWidth * 0.78
      : options.layout === "single"
        ? stripWidth * 1.16
        : options.layout === "triptych"
          ? stripWidth / 1.78
          : stripWidth / 1.23;
    const rows = options.layout === "grid" ? Math.ceil(leftImages.length / 2) : leftImages.length;
    const photoHeight = rows * frameHeight + Math.max(0, rows - 1) * frameGap;
    const paperHeight = photoHeight + padding * 2 + footerHeight;
    const paperWidth = stripWidth + padding * 2;
    const stripGap = isStory ? 70 : 56;
    const totalWidth = stripCount * paperWidth + (stripCount - 1) * stripGap;
    const firstX = (canvas.width - totalWidth) / 2;
    const topY = Math.max(isStory ? 330 : 120, (canvas.height - paperHeight) / 2);

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser could not open the print workspace.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#f7eee3";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (isStory) {
      ctx.fillStyle = "#5b2438";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `italic 48px ${DISPLAY_FONT}`;
      ctx.fillText("A little evidence of now", canvas.width / 2, 170);
      ctx.font = `500 17px ${MONO_FONT}`;
      ctx.fillText("AFTERGLOW PHOTO STUDIO", canvas.width / 2, 220);
    }

    drawStrip(
      ctx,
      leftImages,
      {
        side: "left",
        x: firstX + padding,
        y: topY + padding,
        width: stripWidth,
        frameGap,
        padding,
        footerHeight,
      },
      options,
    );

    if (hasRightStrip) {
      drawStrip(
        ctx,
        rightImages,
        {
          side: "right",
          x: firstX + paperWidth + stripGap + padding,
          y: topY + padding,
          width: stripWidth,
          frameGap,
          padding,
          footerHeight,
        },
        options,
      );
    }

    if (isStory) {
      ctx.fillStyle = "#5b2438";
      ctx.font = `500 17px ${MONO_FONT}`;
      ctx.textAlign = "center";
      ctx.fillText("A KEEPSAKE TO KEEP CLOSE", canvas.width / 2, canvas.height - 150);
    }

    return await canvasToPng(canvas);
  } finally {
    images.forEach((image) => image.close());
  }
}

export function filterCss(filter: AfterglowFilterId): string {
  return FILTER_CSS[filter];
}
