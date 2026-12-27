export type AfterglowFilterId = "original" | "golden-hour" | "rich-contrast" | "warm-film" | "studio-glow" | "noir-deep" | "sunkissed" | "velvet" | "matte-warm";
export type BorderId = "cranberry" | "evergreen" | "classic" | "black";
export type ExportFormat = "photo-strip" | "story";
export type CaptureCount = 1 | 3 | 4;
export type TemplateLayout = "vertical" | "grid" | "single" | "noir" | "tape" | "triptych";
export type StripSide = "left" | "right";
export type DecorationKind = "sticker" | "text";

export type AfterglowPhoto = {
  id: string;
  blob: Blob;
  src: string;
  filter: AfterglowFilterId;
};

export type Decoration = {
  id: string;
  kind: DecorationKind;
  content: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  color: string;
  font: "serif" | "italic" | "sans" | "script" | "mono";
  side: StripSide;
};
