"use client";

import { useEffect, useState } from "react";
import { msg } from "@/lib/messages";

// Decision 0027: on phones and touch screens the reward cards show only the logo and name, so one
// pill ("Tap any logo for more") says once that tapping opens the details. It goes away on the
// first tap anywhere or after 10 s, whichever comes first, and the browser remembers it was seen
// (a plain flag, no personal data). Desktop keeps the hover and never shows it. Decoration for
// sighted touch users (`aria-hidden`): each card's link already reads out the reward.

const SEEN_KEY = "tbr-tap-hint-seen";
const SHOW_MS = 10_000;
const TOUCH = "(hover: none), (max-width: 639px)";

export function TapHint() {
  const [state, setState] = useState<"hidden" | "shown" | "leaving">("hidden");

  useEffect(() => {
    if (!window.matchMedia(TOUCH).matches) return;
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Storage blocked (private mode, settings): show it this time only.
    }
    // After the first paint: the server renders nothing, so hydration matches.
    const show = window.requestAnimationFrame(() => setState("shown"));
    const leave = () => setState("leaving");
    const timer = window.setTimeout(leave, SHOW_MS);
    window.addEventListener("pointerdown", leave, { once: true });
    return () => {
      window.cancelAnimationFrame(show);
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", leave);
    };
  }, []);

  if (state === "hidden") return null;
  return (
    <div
      aria-hidden="true"
      onTransitionEnd={() => setState("hidden")}
      className={`pointer-events-none fixed bottom-[calc(88px+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2 rounded-full bg-[var(--navy)] px-[18px] py-[11px] text-sm font-extrabold whitespace-nowrap text-white shadow-[0_10px_24px_-8px_rgb(0_0_0/40%)] motion-safe:transition-opacity motion-safe:duration-300 ${state === "leaving" ? "opacity-0 motion-reduce:hidden" : "opacity-100"}`}
    >
      {msg("M-323")}
    </div>
  );
}
