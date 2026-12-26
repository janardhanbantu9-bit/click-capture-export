import type { FilmFilterId } from "@/lib/photo-processing";

export type CapturedPhoto = {
  blob: Blob;
  src: string;
  filter: FilmFilterId;
};

export type StripSize = 3 | 4;
