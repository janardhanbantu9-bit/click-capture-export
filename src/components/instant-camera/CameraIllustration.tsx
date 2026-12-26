import type { CSSProperties } from "react";

type CameraIllustrationProps = {
  capturedSrc?: string | null;
  ejecting?: boolean;
  number?: string;
  caption?: string;
  ejectDurationMs?: number;
};

const DUST_PARTICLES = [
  { left: "10%", top: "18%", size: 3, delay: "0s", duration: "11s" },
  { left: "24%", top: "74%", size: 2, delay: "-2.5s", duration: "14s" },
  { left: "46%", top: "12%", size: 4, delay: "-5s", duration: "13s" },
  { left: "68%", top: "30%", size: 2.5, delay: "-1.2s", duration: "12s" },
  { left: "82%", top: "62%", size: 3.5, delay: "-4s", duration: "15s" },
  { left: "90%", top: "22%", size: 2, delay: "-7s", duration: "10s" },
  { left: "34%", top: "88%", size: 3, delay: "-3.1s", duration: "12.5s" },
];

export function CameraIllustration({
  capturedSrc = null,
  ejecting = false,
  number = "01",
  caption = "somewhere, just before dusk",
  ejectDurationMs = 2400,
}: CameraIllustrationProps) {
  const artStyle = {
    "--eject-duration": `${ejectDurationMs}ms`,
  } as CSSProperties;

  return (
    <div
      className={`intro-art ${ejecting ? "intro-art--ejecting" : ""}`}
      style={artStyle}
      aria-hidden={!ejecting}
    >
      <div className="intro-art__halo" />

      <div className="dust-field" aria-hidden="true">
        {DUST_PARTICLES.map((particle, index) => (
          <span
            key={index}
            className="dust-particle"
            style={
              {
                left: particle.left,
                top: particle.top,
                width: `${particle.size}px`,
                height: `${particle.size}px`,
                animationDelay: particle.delay,
                animationDuration: particle.duration,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="camera-object">
        <div className="camera-object__top-plate">
          <div className="camera-object__flash" />
          <div className="camera-object__dial" />
          <div className="camera-object__viewfinder" />
        </div>
        <div className="camera-object__lens">
          <div className="camera-object__lens-ring">
            <div className="camera-object__lens-glint" />
          </div>
        </div>
        <div className="camera-object__stripe" />
        <div className="camera-object__wordmark">AFTERGLOW</div>
        <div className="camera-object__shutter" />

        <div className="printer-slot">
          <div className="printer-slot__lip" />
          <div className="printer-slot__chute">
            <figure
              className={`ejected-paper ${ejecting ? "ejected-paper--once" : "ejected-paper--ambient"}`}
            >
              <div className="ejected-paper__photo">
                {capturedSrc ? (
                  <img
                    className="ejected-paper__img"
                    src={capturedSrc}
                    alt="Your newly captured instant photograph"
                  />
                ) : (
                  <div className="demo-print__image">
                    <div className="demo-print__sun" />
                    <div className="demo-print__ridge demo-print__ridge--back" />
                    <div className="demo-print__ridge demo-print__ridge--front" />
                  </div>
                )}
              </div>
              <figcaption className="ejected-paper__meta">
                <span>AFTERGLOW</span>
                <span>NO. {number}</span>
              </figcaption>
              <div className="ejected-paper__caption">{caption}</div>
            </figure>
          </div>
        </div>
      </div>

      <div className="intro-art__edition">
        {ejecting ? "PRINTING EXPOSURE" : "01 / A CAMERA FOR KEEPING"}
      </div>
    </div>
  );
}
