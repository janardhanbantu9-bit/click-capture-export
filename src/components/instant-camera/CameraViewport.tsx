import type { RefObject } from "react";
import { getFilterStyle, type FilmFilterId } from "@/lib/photo-processing";

type CameraViewportProps = {
  videoRef: RefObject<HTMLVideoElement | null>;
  stream: MediaStream | null;
  facingMode: "user" | "environment";
  filter: FilmFilterId;
  cameraError: string | null;
  onRequestCamera: () => void;
};

export function CameraViewport({
  videoRef,
  stream,
  facingMode,
  filter,
  cameraError,
  onRequestCamera,
}: CameraViewportProps) {
  const isLive = Boolean(stream);

  return (
    <div className={`viewfinder ${isLive ? "viewfinder--live" : "viewfinder--waiting"}`}>
      <video
        ref={videoRef}
        className={`viewfinder__video ${facingMode === "user" ? "viewfinder__video--selfie" : ""}`}
        autoPlay
        muted
        playsInline
        aria-label="Live camera preview"
        style={{ filter: getFilterStyle(filter) }}
      />
      {isLive ? (
        <>
          <span className="viewfinder__corner viewfinder__corner--tl" />
          <span className="viewfinder__corner viewfinder__corner--tr" />
          <span className="viewfinder__corner viewfinder__corner--bl" />
          <span className="viewfinder__corner viewfinder__corner--br" />
          <div className="viewfinder__live-label">
            <span /> LIVE VIEW
          </div>
        </>
      ) : (
        <div className="viewfinder__empty">
          <div className="viewfinder__empty-lens">
            <span />
          </div>
          <p className="eyebrow">YOUR VIEWFINDER</p>
          <p className="viewfinder__message">
            {cameraError ? "The camera has not opened yet." : "A little room for the moment."}
          </p>
          <button type="button" className="text-action" onClick={onRequestCamera}>
            Try the camera again <span aria-hidden="true">↗</span>
          </button>
        </div>
      )}
      <div className="viewfinder__bottom-label">
        FRAME YOUR MOMENT <span>•</span> 4:3
      </div>
    </div>
  );
}
