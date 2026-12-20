"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  /** Maximum pixel pull toward the cursor */
  maxOffset?: number;
  /** Magnetic proximity radius (px) around the button edge where it starts leaning */
  radius?: number;
}

export function MagneticButton({
  children,
  className = "",
  maxOffset = 16,
  radius = 115,
}: MagneticButtonProps) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const magnetRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const anchor = anchorRef.current;
    const magnet = magnetRef.current;
    if (!anchor || !magnet) return;

    const mm = gsap.matchMedia();
    let active = false;
    let springTween: gsap.core.Tween | null = null;

    const ctx = gsap.context(() => {
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(magnet, {
          transformPerspective: 650,
          transformStyle: "preserve-3d",
        });

        let quickX = gsap.quickTo(magnet, "x", {
          duration: 0.34,
          ease: "power3.out",
        });
        let quickY = gsap.quickTo(magnet, "y", {
          duration: 0.34,
          ease: "power3.out",
        });
        let quickRotX = gsap.quickTo(magnet, "rotationX", {
          duration: 0.38,
          ease: "power3.out",
        });
        let quickRotY = gsap.quickTo(magnet, "rotationY", {
          duration: 0.38,
          ease: "power3.out",
        });
        let quickRot = gsap.quickTo(magnet, "rotation", {
          duration: 0.38,
          ease: "power3.out",
        });
        let quickScale = gsap.quickTo(magnet, "scale", {
          duration: 0.32,
          ease: "power3.out",
        });

        const recreateQuickTo = () => {
          quickX = gsap.quickTo(magnet, "x", {
            duration: 0.34,
            ease: "power3.out",
          });
          quickY = gsap.quickTo(magnet, "y", {
            duration: 0.34,
            ease: "power3.out",
          });
          quickRotX = gsap.quickTo(magnet, "rotationX", {
            duration: 0.38,
            ease: "power3.out",
          });
          quickRotY = gsap.quickTo(magnet, "rotationY", {
            duration: 0.38,
            ease: "power3.out",
          });
          quickRot = gsap.quickTo(magnet, "rotation", {
            duration: 0.38,
            ease: "power3.out",
          });
          quickScale = gsap.quickTo(magnet, "scale", {
            duration: 0.32,
            ease: "power3.out",
          });
        };

        const release = () => {
          if (!active) return;
          active = false;
          quickX.tween.kill();
          quickY.tween.kill();
          quickRotX.tween.kill();
          quickRotY.tween.kill();
          quickRot.tween.kill();
          quickScale.tween.kill();

          springTween?.kill();
          springTween = gsap.to(magnet, {
            x: 0,
            y: 0,
            rotationX: 0,
            rotationY: 0,
            rotation: 0,
            scale: 1,
            duration: 0.78,
            ease: "elastic.out(1, 0.42)",
          });
        };

        const handlePointerMove = (e: PointerEvent) => {
          if (e.pointerType === "touch") return;

          const rect = anchor.getBoundingClientRect();
          // Skip off-screen buttons cheaply
          if (
            rect.bottom < -radius ||
            rect.top > window.innerHeight + radius ||
            rect.right < -radius ||
            rect.left > window.innerWidth + radius
          ) {
            if (active) release();
            return;
          }

          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = e.clientX - cx;
          const dy = e.clientY - cy;

          // Elliptical proximity distance from the button's outer edge
          const halfW = rect.width / 2;
          const halfH = rect.height / 2;
          const edgeDx = Math.max(0, Math.abs(dx) - halfW);
          const edgeDy = Math.max(0, Math.abs(dy) - halfH);
          const edgeDist = Math.hypot(edgeDx, edgeDy);

          if (edgeDist < radius) {
            if (!active) {
              active = true;
              if (springTween) {
                springTween.kill();
                springTween = null;
              }
              recreateQuickTo();
            }

            // Smooth falloff: 1.0 when hovering directly, tapers smoothly to 0 at edgeDist == radius
            const influence = 1 - edgeDist / radius;
            const easedInfluence = Math.pow(influence, 0.75);

            const normX = gsap.utils.clamp(-1, 1, dx / (halfW + radius * 0.55));
            const normY = gsap.utils.clamp(-1, 1, dy / (halfH + radius * 0.55));

            quickX(normX * maxOffset * easedInfluence);
            quickY(normY * (maxOffset * 0.78) * easedInfluence);
            // Lean toward the approaching cursor
            quickRotX(-normY * 11 * easedInfluence);
            quickRotY(normX * 13 * easedInfluence);
            quickRot(normX * 2.4 * easedInfluence);
            quickScale(1 + 0.045 * easedInfluence);
          } else if (active) {
            release();
          }
        };

        window.addEventListener("pointermove", handlePointerMove, {
          passive: true,
        });
        window.addEventListener("pointerleave", release);
        window.addEventListener("blur", release);

        return () => {
          window.removeEventListener("pointermove", handlePointerMove);
          window.removeEventListener("pointerleave", release);
          window.removeEventListener("blur", release);
          springTween?.kill();
          springTween = null;
        };
      });
    }, anchorRef);

    return () => {
      springTween?.kill();
      ctx.revert();
      mm.revert();
    };
  }, [maxOffset, radius]);

  return (
    <span
      ref={anchorRef}
      data-magnetic
      className={`inline-flex ${className}`}
    >
      <span ref={magnetRef} className="inline-flex will-change-transform">
        {children}
      </span>
    </span>
  );
}
