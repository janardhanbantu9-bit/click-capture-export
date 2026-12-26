import type { AnimationEventHandler } from "react";

type FilmFrameProps = {
  src: string;
  number: string;
  caption?: string;
  variant?: "print" | "strip";
  className?: string;
  developing?: boolean;
  onAnimationEnd?: AnimationEventHandler<HTMLElement>;
};

export function FilmFrame({
  src,
  number,
  caption = "a moment to keep",
  variant = "print",
  className = "",
  developing = false,
  onAnimationEnd,
}: FilmFrameProps) {
  return (
    <figure
      className={`film-frame film-frame--${variant} ${className}`.trim()}
      onAnimationEnd={onAnimationEnd}
      aria-label={variant === "strip" ? "Developed photo strip" : "Instant photograph"}
    >
      <div className="film-frame__photo">
        <img
          className={
            developing ? "film-frame__image film-frame__image--developing" : "film-frame__image"
          }
          src={src}
          alt={
            variant === "strip"
              ? "Combined three or four photograph strip"
              : "Your developed instant photograph"
          }
        />
      </div>
      <figcaption className="film-frame__metadata">
        <span>AFTERGLOW</span>
        <span>NO. {number}</span>
      </figcaption>
      {variant === "print" && <div className="film-frame__caption">{caption}</div>}
    </figure>
  );
}
