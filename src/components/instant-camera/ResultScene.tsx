import { ArrowLeft, ArrowRight, Download, RotateCcw } from "lucide-react";
import { FilmFrame } from "./FilmFrame";
import type { CapturedPhoto } from "./types";

type ResultSceneProps = {
  photo: CapturedPhoto;
  isStrip: boolean;
  number: string;
  caption: string;
  onRetake: () => void;
  onDownload: () => void;
  onMakeStrip: () => void;
  onBackToCamera: () => void;
};

export function ResultScene({
  photo,
  isStrip,
  number,
  caption,
  onRetake,
  onDownload,
  onMakeStrip,
  onBackToCamera,
}: ResultSceneProps) {
  return (
    <section className="result-scene" aria-labelledby="result-title">
      <div className="result-copy">
        <p className="eyebrow">A MOMENT, MADE YOURS</p>
        <h1 id="result-title">Keep this one.</h1>
        <p className="result-copy__description">
          {isStrip ? "A little story, in a few frames." : "A small piece of now, ready to keep."}
        </p>
      </div>

      <div className="result-print-wrap">
        <div className="result-print-wrap__orb" />
        <FilmFrame src={photo.src} number={number} caption={caption} variant={isStrip ? "strip" : "print"} />
        <div className="result-print-wrap__stamp"><span>DEVELOPED</span><span>WITH LOVE</span></div>
      </div>

      <div className="result-actions">
        <button type="button" className="primary-action" onClick={onDownload}>
          <Download size={16} strokeWidth={1.8} /> Save to device
        </button>
        <button type="button" className="secondary-action" onClick={onRetake}>
          <RotateCcw size={15} strokeWidth={1.7} /> Retake
        </button>
        {!isStrip && (
          <button type="button" className="secondary-action" onClick={onMakeStrip}>
            <ArrowRight size={15} strokeWidth={1.7} /> Make a photo strip
          </button>
        )}
      </div>

      <button type="button" className="back-to-camera" onClick={onBackToCamera}>
        <ArrowLeft size={14} strokeWidth={1.7} /> Back to the camera
      </button>
    </section>
  );
}