import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { prefetchApply } from '@/lib/applyRoute';

const COOKIE_BAR = '[role="dialog"][aria-label="Privacy information"]';

/**
 * Phones only: a solid green "Start a fundraiser" button pinned to the bottom of the screen on the
 * homepage (founder pick, Dec 17, 2026: design 7 of 10, "on phones it was far away"). It shows once the
 * hero's own button has scrolled away, and steps aside during the opening, while the cookie bar is up
 * and once the footer (which has its own link) comes into view, so it never sits on another bar.
 * It wraps the footer, so the area it watches runs from the footer's top to the end of the page and a
 * jump in scroll can't skip past it. Visibility comes from IntersectionObserver, so scrolling never
 * reads layout.
 */
export function StartFundraiserBar({ children }: { children: ReactNode }) {
  const footerZone = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const end = footerZone.current;
    const hero = document.querySelector('.hero-start');
    if (!end || !hero || typeof IntersectionObserver === 'undefined') return;
    let pastHero = false;
    let atFooter = false;
    const update = () => {
      const opening = document.documentElement.classList.contains('cd-intro');
      setShown(pastHero && !atFooter && !opening && !document.querySelector(COOKIE_BAR));
    };
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === end) atFooter = entry.isIntersecting;
        else pastHero = !entry.isIntersecting && entry.boundingClientRect.bottom < 0;
      }
      update();
    });
    io.observe(hero);
    io.observe(end);
    // The opening ends, and the cookie bar comes and goes, without a scroll.
    const timers = new Set<number>();
    const soon = () => { const t = window.setTimeout(() => { timers.delete(t); update(); }, 600); timers.add(t); };
    const next = () => { const t = window.setTimeout(() => { timers.delete(t); update(); }, 0); timers.add(t); };
    soon();
    window.addEventListener('cd:intro-end', soon);
    window.addEventListener('cd:cookie-settings', next);
    document.addEventListener('click', next);
    return () => {
      io.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener('cd:intro-end', soon);
      window.removeEventListener('cd:cookie-settings', next);
      document.removeEventListener('click', next);
    };
  }, []);

  return (
    <>
      <div ref={footerZone}>{children}</div>
      <div
        data-start-fundraiser-bar
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pt-3 transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none md:hidden ${shown ? 'visible translate-y-0' : 'invisible translate-y-full'}`}
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <Button asChild className="h-12 w-full text-base font-semibold">
          <Link to="/apply" onPointerEnter={prefetchApply} onTouchStart={prefetchApply} onFocus={prefetchApply}>Start a fundraiser</Link>
        </Button>
      </div>
    </>
  );
}
