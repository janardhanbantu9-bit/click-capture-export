import { Sparkles } from "lucide-react";
import { FilmFrame } from "./FilmFrame";
import type { CapturedPhoto } from "./types";

type DevelopmentSceneProps = {
  photo: CapturedPhoto;
  isStrip: boolean;
  number: string;
  caption: string;
  started: boolean;
  onStart: () => void;
  onSkip: () => void;
  onComplete: () => void;
};

export function DevelopmentScene({
  photo,
  isStrip,
  number,
  caption,
  started,
  onStart,
  onSkip,
  onComplete,
}: DevelopmentSceneProps) {
  return (
    <section className="development-scene" aria-labelledby="develop-title">
      <p className="eyebrow">THE QUIET PART</p>
      <h1 id="develop-title">Let the light find its way.</h1>
      <p className="development-scene__intro">Every little detail arrives in its own time.</p>

      <button
        type="button"
        className={`development-tap ${started ? "development-tap--started" : ""}`}
        onClick={started ? undefined : onStart}
        disabled={started}
        aria-label={started ? "Photograph is developing" : "Tap to develop your photograph"}
      >
        <FilmFrame
          src={photo.src}
          number={number}
          caption={caption}
          variant={isStrip ? "strip" : "print"}
          developing={started}
          onAnimationEnd={(event) => {
            if (event.animationName === "develop-reveal") onComplete();
          }}
        />
        {!started && (
          <span className="development-tap__prompt">
            <Sparkles size={15} strokeWidth={1.7} /> Tap to develop
          </span>
        )}
      </button>

      {started ? (
        <div className="development-status" aria-live="polite">
          <div className="development-status__topline">
            <span>DEVELOPING</span>
            <span>PLEASE BE PATIENT</span>
          </div>
          <div className="development-progress">
            <span />
          </div>
          <button type="button" className="skip-link" onClick={onSkip}>
            Skip development <span aria-hidden="true">↗</span>
          </button>
        </div>
      ) : (
        <p className="development-scene__note">No shaking. Just a little wonder.</p>
      )}
    </section>
  );
}
