import type { CSSProperties } from "react";

type CameraIllustrationProps = {
  capturedSrc?: string | null;
  ejecting?: boolean;
  number?: string;
  caption?: string;
  ejectDurationMs?: number;
};

const DUST_PARTICLES = [
  { left: "8%", top: "16%", size: 3, delay: "0s", duration: "11s" },
  { left: "22%", top: "76%", size: 2, delay: "-2.5s", duration: "14s" },
  { left: "48%", top: "10%", size: 3.5, delay: "-5s", duration: "13s" },
  { left: "72%", top: "26%", size: 2.5, delay: "-1.2s", duration: "12s" },
  { left: "86%", top: "64%", size: 3, delay: "-4s", duration: "15s" },
  { left: "92%", top: "20%", size: 2, delay: "-7s", duration: "10s" },
  { left: "34%", top: "88%", size: 2.5, delay: "-3.1s", duration: "12.5s" },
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
      className={`booth-stage ${ejecting ? "booth-stage--ejecting" : ""}`}
      style={artStyle}
      aria-hidden={!ejecting}
    >
      <div className="booth-stage__halo" />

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

      <div className="booth-cabinet">
        <div className="booth-marquee">
          <span className="booth-marquee__bulbs" aria-hidden="true" />
          <span className="booth-marquee__title">AFTERGLOW</span>
          <span className="booth-marquee__sub">INSTANT PHOTOGRAPH</span>
        </div>

        <div className="booth-body">
          <div className="booth-interior">
            <div className="booth-curtain" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="booth-stool" aria-hidden="true">
              <div className="booth-stool__seat" />
              <div className="booth-stool__post" />
              <div className="booth-stool__base" />
            </div>
          </div>

          <div className="booth-panel">
            <div className="booth-panel__badge">NO. {number}</div>
            <div className="printer-slot">
              <div className="printer-slot__lip" />
              <div className="printer-slot__chute">
                <figure
                  className={`ejected-paper ${
                    ejecting ? "ejected-paper--once" : "ejected-paper--ambient"
                  }`}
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
            <div className="booth-panel__coin">READY</div>
          </div>
        </div>

        <div className="booth-base" />
      </div>

      <div className="booth-stage__edition">
        {ejecting ? "PRINTING EXPOSURE" : "01 / AUTOMATIC PHOTO STUDIO"}
      </div>
    </div>
  );
}
