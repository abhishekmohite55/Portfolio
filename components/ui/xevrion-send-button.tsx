"use client";

import { useEffect, useSyncExternalStore } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { cn } from "@/lib/utils";

// Paper-plane send button, adapted from xevrion/ui-lab's SendButton.
// Changed for the contact form: it is a submit button, and the form drives `status`
// (idle, then sending while Web3Forms answers, then sent), instead of the button running its own timers.
// Uses the installed framer-motion (same API as "motion/react"), so no new dependency.

// Motion's useReducedMotion reads the media query on the first client render, which breaks hydration.
// This reports false while hydrating, then the real preference, and follows it if it changes.
const query = "(prefers-reduced-motion: reduce)";
function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

export type SendStatus = "idle" | "sending" | "sent";

// 450ms: the flight is the confirmation itself and travels ~100px along a curve.
const FLIGHT = 0.45;
// Dips below 0 first, so the plane crouches back ~3px (anticipation), then accelerates out.
const FLIGHT_EASE = [0.45, -0.25, 0.8, 0.4] as const;
const SWAP = { type: "spring", duration: 0.3, bounce: 0 } as const;

// Quadratic curve in px from where the plane rests; it leaves horizontally, then climbs.
const P1 = { x: 36, y: 0 };
const P2 = { x: 84, y: -52 };
const along = (t: number) => ({
  x: 2 * (1 - t) * t * P1.x + t * t * P2.x,
  y: 2 * (1 - t) * t * P1.y + t * t * P2.y,
});
// The curve's tangent, so the nose points where it is heading.
const heading = (t: number) =>
  (Math.atan2(2 * (1 - t) * P1.y + 2 * t * (P2.y - P1.y), 2 * (1 - t) * P1.x + 2 * t * (P2.x - P1.x)) * 180) / Math.PI;

export function SendButton({
  status,
  label,
  sendingLabel = "Sending…",
  sentLabel = "Sent",
  className,
}: {
  status: SendStatus;
  label: string;
  sendingLabel?: string;
  sentLabel?: string;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const t = useMotionValue(0);
  const x = useTransform(t, (v) => along(v).x);
  const y = useTransform(t, (v) => along(v).y);
  const rotate = useTransform(t, heading);
  const scale = useTransform(t, [0, 1], [1, 0.75]);
  const opacity = useTransform(t, [0.55, 1], [1, 0]);

  // The plane takes off when sending starts, and is back home (hidden, then regrown) once idle again.
  useEffect(() => {
    if (status === "idle") { t.jump(0); return; }
    // Not stopped when the status turns to sent: a quick answer lands mid-flight, and the plane finishes leaving.
    if (status === "sending" && !reduceMotion) animate(t, 1, { duration: FLIGHT, ease: FLIGHT_EASE });
    else if (reduceMotion) t.jump(1);
  }, [status, reduceMotion, t]);

  const planeHome = status !== "sent";

  return (
    <>
      <button
        type="submit"
        aria-label={label}
        aria-disabled={status !== "idle" || undefined}
        data-status={status}
        className={cn("inline-flex touch-manipulation items-center justify-center gap-2 select-none", className)}
      >
        <span aria-hidden className="grid">
          <motion.span
            className="col-start-1 row-start-1 flex"
            initial={false}
            animate={
              planeHome
                ? { scale: 1, opacity: 1, filter: "blur(0px)" }
                : reduceMotion
                  ? { scale: 1, opacity: 0, filter: "blur(0px)" }
                  : { scale: 0.25, opacity: 0, filter: "blur(4px)" }
            }
            // Leaving: wait out the flight (the plane has faded by then), then drop out so it can regrow here.
            transition={planeHome ? SWAP : reduceMotion ? { duration: 0.15 } : { duration: 0, delay: FLIGHT }}
          >
            <motion.svg
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ x, y, rotate, scale, opacity }}
            >
              <path d="M3.75 4.25 20.25 12 3.75 19.75 6.5 12Z" />
              <path d="M6.5 12h5.25" />
            </motion.svg>
          </motion.span>
          {/* Slides in rightward, the way the plane left, so the check reads as the same motion finishing. */}
          <motion.svg
            viewBox="0 0 24 24"
            className="col-start-1 row-start-1 size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={
              !planeHome
                ? { x: 0, opacity: 1, filter: "blur(0px)" }
                : reduceMotion
                  ? { x: 0, opacity: 0, filter: "blur(0px)" }
                  : { x: -8, opacity: 0, filter: "blur(4px)" }
            }
            transition={!planeHome ? SWAP : { duration: 0.12, ease: [0.23, 1, 0.32, 1] }}
          >
            <path d="m5 12.5 4.5 4.5L19 7" />
          </motion.svg>
        </span>

        {/* Shared cell: the button keeps the longest word's width. */}
        <span aria-hidden className="grid">
          <Word visible={status === "idle"}>{label}</Word>
          <Word visible={status === "sending"}>{sendingLabel}</Word>
          <Word visible={status === "sent"}>{sentLabel}</Word>
        </span>
      </button>
      <span className="sr-only" aria-live="polite">
        {status === "sent" ? sentLabel : ""}
      </span>
    </>
  );
}

// Enters over 200ms, leaves in 100ms, so the old word is gone before the new one arrives.
function Word({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "col-start-1 row-start-1 whitespace-nowrap transition-[opacity,filter,translate] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-[opacity]",
        visible
          ? "translate-x-0 opacity-100 blur-[0px] duration-200"
          : "-translate-x-1 opacity-0 blur-[4px] duration-100 motion-reduce:translate-x-0 motion-reduce:blur-[0px]",
      )}
    >
      {children}
    </span>
  );
}
