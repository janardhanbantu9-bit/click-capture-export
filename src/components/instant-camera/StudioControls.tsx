import { Camera, Film, FlipHorizontal, ImagePlus } from "lucide-react";
import { FILM_FILTERS, getFilterStyle, type FilmFilterId } from "@/lib/photo-processing";
import type { StripSize } from "./types";

type StudioControlsProps = {
  mode?: "single" | "strip";
  filter: FilmFilterId;
  onFilterChange: (filter: FilmFilterId) => void;
  onCapture: () => void;
  onSwitchCamera: () => void;
  onUpload: () => void;
  onEnterStrip?: () => void;
  onExitStrip?: () => void;
  canCapture: boolean;
  isProcessing: boolean;
  facingMode: "user" | "environment";
  stripSize?: StripSize;
  onStripSizeChange?: (size: StripSize) => void;
  stripTaken?: number;
};

export function StudioControls({
  mode = "single",
  filter,
  onFilterChange,
  onCapture,
  onSwitchCamera,
  onUpload,
  onEnterStrip,
  onExitStrip,
  canCapture,
  isProcessing,
  facingMode,
  stripSize = 3,
  onStripSizeChange,
  stripTaken = 0,
}: StudioControlsProps) {
  const stripMode = mode === "strip";
  const captureLabel = stripMode
    ? `Take photo ${Math.min(stripTaken + 1, stripSize)} of ${stripSize}`
    : "Take photo";

  return (
    <div className="booth-dock" role="region" aria-label="Camera controls">
      <div className="booth-dock__filters" role="group" aria-label="Film filters">
        {FILM_FILTERS.map((item) => (
          <button
            className={`filter-pill ${filter === item.id ? "filter-pill--selected" : ""}`}
            type="button"
            key={item.id}
            onClick={() => onFilterChange(item.id)}
            aria-pressed={filter === item.id}
          >
            <span
              className={`filter-pill__swatch filter-pill__swatch--${item.id}`}
              style={{ filter: getFilterStyle(item.id) }}
            />
            <span className="filter-pill__label">{item.label}</span>
          </button>
        ))}
      </div>

      <div className="booth-dock__primary">
        <button type="button" className="quiet-control" onClick={onSwitchCamera}>
          <FlipHorizontal size={15} strokeWidth={1.6} />
          <span>{facingMode === "user" ? "Rear camera" : "Self portrait"}</span>
        </button>

        <div className="shutter-block">
          <button
            type="button"
            className="shutter-button"
            aria-label={captureLabel}
            onClick={onCapture}
            disabled={!canCapture || isProcessing}
          >
            <span className="shutter-button__rim">
              <span className="shutter-button__face" />
            </span>
          </button>
          <p className="shutter-block__label">
            {isProcessing
              ? "PREPARING PRINT"
              : stripMode
                ? captureLabel.toUpperCase()
                : "PRESS SHUTTER"}
          </p>
        </div>

        <button type="button" className="quiet-control" onClick={onUpload}>
          <ImagePlus size={15} strokeWidth={1.6} />
          <span>Use an image</span>
        </button>
      </div>

      {stripMode && (
        <div className="strip-options">
          <div className="strip-size" role="group" aria-label="Number of strip photos">
            {([3, 4] as const).map((size) => (
              <button
                type="button"
                key={size}
                className={
                  stripSize === size
                    ? "strip-size__button strip-size__button--active"
                    : "strip-size__button"
                }
                aria-pressed={stripSize === size}
                onClick={() => onStripSizeChange?.(size)}
              >
                {size} frames
              </button>
            ))}
          </div>
          <div className="strip-counter" aria-live="polite">
            {Array.from({ length: stripSize }, (_, index) => (
              <span
                className={
                  index < stripTaken
                    ? "strip-counter__dot strip-counter__dot--filled"
                    : "strip-counter__dot"
                }
                key={index}
              />
            ))}
            <span>
              {String(stripTaken).padStart(2, "0")} / {String(stripSize).padStart(2, "0")}
            </span>
          </div>
        </div>
      )}

      {(onEnterStrip || onExitStrip) && (
        <>
          <div className="mode-divider" />
          {stripMode && onExitStrip ? (
            <button type="button" className="mode-link" onClick={onExitStrip}>
              <Camera size={15} strokeWidth={1.6} />
              <span>Back to single photo</span>
            </button>
          ) : (
            onEnterStrip && (
              <button type="button" className="mode-link" onClick={onEnterStrip}>
                <Film size={15} strokeWidth={1.6} />
                <span>Make a photo strip</span>
                <span aria-hidden="true">↗</span>
              </button>
            )
          )}
        </>
      )}
    </div>
  );
}
