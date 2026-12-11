import { prefetchApply } from "@/lib/applyRoute";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { canopyTopPx, PHONE_BREAKPOINT } from "@/lib/heroBackdrop";
import { useMotionPreference } from "@/hooks/useMotionPreference";

const ROTATING_WORDS = ["transparent", "trackable", "real-time"];
const WORD_MS = 3000;

/** True once the homepage opening has started to uncover the page (or when there is none). */
function openingUncovered() {
  if (typeof document === "undefined") return true;
  const root = document.documentElement;
  return !root.classList.contains("cd-intro") || root.classList.contains("cd-iris");
}

/**
 * The hero's headline and its one action, centred just above the tree's canopy: "CouponDonation is"
 * with a serif word that slides in (green, blue, then light), and a single logo-green "Start a
 * fundraiser" button with a white heart (founder request, Dec 11, 2026: like GoFundMe's one "Start a
 * GoFundMe" button, so the homepage grows fundraisers, and every fundraiser brings its own donors).
 * It replaced the split "Donate now | Ask for help" capsule and the drive's "Win $1,000*" sticker;
 * donors still have Donate in the header (laptops), the menu and the drive bar. Green, not blue: it
 * stands out on both skies (blue melts into the day sky and the night's navy). 44px tall with 15px
 * text on phones, 48px with 16px wider; sizes are fixed, only the position follows the canopy, whose
 * top comes from the tree camera (canopyTopPx). The moon and sun move right of it (orbX). When the
 * scene arrives it rises in, the heart pops, then beats every 9s. Nothing ever hides it.
 */
export function HeroHeadline({ play = true }: { play?: boolean }) {
  const [idx, setIdx] = useState(0);
  // The button rises in view: under the opening's cover it waits for it to lift.
  const [uncovered, setUncovered] = useState(openingUncovered);

  useEffect(() => {
    if (uncovered) return;
    const lift = () => setUncovered(true);
    window.addEventListener("cd:intro-iris", lift, { once: true });
    window.addEventListener("cd:intro-end", lift, { once: true });
    return () => { window.removeEventListener("cd:intro-iris", lift); window.removeEventListener("cd:intro-end", lift); };
  }, [uncovered]);

  // The word keeps changing unless the visitor paused animations.
  const still = useMotionPreference() === 'gentle';
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => setIdx((i) => (i + 1) % ROTATING_WORDS.length), WORD_MS);
    return () => clearInterval(id);
  }, [still]);

  const prev = (idx + ROTATING_WORDS.length - 1) % ROTATING_WORDS.length;

  // Keep the button resting on the canopy: its top follows the hero's size through the camera.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (w && h) el.style.setProperty("--canopy", `${canopyTopPx(w, h, window.innerWidth < PHONE_BREAKPOINT).toFixed(1)}px`);
    };
    place();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} data-play={(play && uncovered) || undefined} className="hero-headline antialiased">
      <h1 className="sr-only">CouponDonation: give what people need. Donations become gift cards for groceries, medicine, rides and essentials for families in need.</h1>
      <div className="hero-cta container mx-auto px-4 lg:px-8">
        <div className="hero-cta-box">
          <p className="hero-kicker">
            <span className="hero-kicker-lead font-sans">CouponDonation is</span>
            <span className="hero-kicker-word font-display" aria-live="off">
              {ROTATING_WORDS.map((word, index) => (
                <span
                  key={word}
                  data-word={index}
                  data-state={index === idx ? "on" : index === prev ? "out" : "next"}
                  aria-hidden={index !== idx}
                >
                  {word}
                </span>
              ))}
            </span>
          </p>
          <div className="hero-pair">
            <Link to="/apply" className="hero-start" onPointerEnter={prefetchApply} onTouchStart={prefetchApply} onFocus={prefetchApply}>
              <svg className="hero-start-heart" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 20.5s-8-4.9-8-10.6A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8 2.6c0 5.7-8 10.6-8 10.6z" />
              </svg>
              Start a fundraiser
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
