import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

type MagneticButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  children: ReactNode;
  magnetic?: boolean;
};

/**
 * Nested magnetic interaction: the button shell follows at 0.2 intensity and
 * its contents move independently at 0.1 intensity. The inner motion is
 * relative to the outer shell, so the label visibly has its own response.
 */
export function MagneticButton({
  children,
  className = "",
  magnetic = true,
  ...buttonProps
}: MagneticButtonProps) {
  const outerRef = useRef<HTMLSpanElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner || !magnetic) return;

    if (typeof window.matchMedia !== "function") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarsePointer = window.matchMedia("(hover: none), (pointer: coarse)");
    if (reducedMotion.matches || coarsePointer.matches) return;

    const range = 200;
    const outerIntensity = 0.2;
    const innerIntensity = 0.1;
    const stiffness = 0.16;
    const damping = 0.72;

    let targetOuterX = 0;
    let targetOuterY = 0;
    let outerX = 0;
    let outerY = 0;
    let velocityOuterX = 0;
    let velocityOuterY = 0;
    let targetInnerX = 0;
    let targetInnerY = 0;
    let innerX = 0;
    let innerY = 0;
    let velocityInnerX = 0;
    let velocityInnerY = 0;
    let rafId = 0;

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const tick = () => {
      velocityOuterX = (velocityOuterX + (targetOuterX - outerX) * stiffness) * damping;
      velocityOuterY = (velocityOuterY + (targetOuterY - outerY) * stiffness) * damping;
      outerX += velocityOuterX;
      outerY += velocityOuterY;

      velocityInnerX = (velocityInnerX + (targetInnerX - innerX) * stiffness) * damping;
      velocityInnerY = (velocityInnerY + (targetInnerY - innerY) * stiffness) * damping;
      innerX += velocityInnerX;
      innerY += velocityInnerY;

      outer.style.transform = `translate3d(${outerX.toFixed(2)}px, ${outerY.toFixed(2)}px, 0)`;
      inner.style.transform = `translate3d(${innerX.toFixed(2)}px, ${innerY.toFixed(2)}px, 0)`;

      const settled =
        Math.abs(targetOuterX - outerX) < 0.05 &&
        Math.abs(targetOuterY - outerY) < 0.05 &&
        Math.abs(velocityOuterX) < 0.05 &&
        Math.abs(velocityOuterY) < 0.05 &&
        Math.abs(targetInnerX - innerX) < 0.05 &&
        Math.abs(targetInnerY - innerY) < 0.05 &&
        Math.abs(velocityInnerX) < 0.05 &&
        Math.abs(velocityInnerY) < 0.05;

      if (settled) {
        outer.style.transform = `translate3d(${targetOuterX.toFixed(2)}px, ${targetOuterY.toFixed(2)}px, 0)`;
        inner.style.transform = `translate3d(${targetInnerX.toFixed(2)}px, ${targetInnerY.toFixed(2)}px, 0)`;
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const reset = () => {
      targetOuterX = 0;
      targetOuterY = 0;
      targetInnerX = 0;
      targetInnerY = 0;
      schedule();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = outer.getBoundingClientRect();
      // Compensate for the currently-applied outer transform when measuring the rest position.
      const centerX = rect.left + rect.width / 2 - outerX;
      const centerY = rect.top + rect.height / 2 - outerY;
      const dx = event.clientX - centerX;
      const dy = event.clientY - centerY;
      const distance = Math.hypot(dx, dy);

      if (distance < range) {
        const falloff = 1 - Math.pow(distance / range, 2);
        targetOuterX = dx * falloff * outerIntensity;
        targetOuterY = dy * falloff * outerIntensity;
        // This second transform is deliberately independent. It moves the label/icon
        // within the translated button instead of leaving the content visually static.
        targetInnerX = dx * falloff * innerIntensity;
        targetInnerY = dy * falloff * innerIntensity;
      } else {
        reset();
        return;
      }
      schedule();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", reset);
    reducedMotion.addEventListener?.("change", reset);
    coarsePointer.addEventListener?.("change", reset);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", reset);
      reducedMotion.removeEventListener?.("change", reset);
      coarsePointer.removeEventListener?.("change", reset);
      if (rafId) window.cancelAnimationFrame(rafId);
      outer.style.transform = "translate3d(0, 0, 0)";
      inner.style.transform = "translate3d(0, 0, 0)";
    };
  }, [magnetic]);

  return (
    <span className="magnetic-wrap" ref={outerRef}>
      <button {...buttonProps} className={className}>
        <span className="magnetic-inner" ref={innerRef}>
          {children}
        </span>
      </button>
    </span>
  );
}
