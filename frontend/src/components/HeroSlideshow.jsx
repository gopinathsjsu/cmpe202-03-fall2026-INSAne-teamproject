import { useCallback, useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";

// ==========================================
// HERO PHOTO SLIDESHOW (home page)
// Photos: Unsplash (https://unsplash.com/license),
// free to use. They are the same photos the demo
// listings use, so they load from the same CDN.
// ==========================================
const HERO_SLIDES = [
  {
    photo: "1510798831971-661eb04b3739",
    label: "Lakefront chalets",
    place: "Lake Tahoe, California",
  },
  {
    photo: "1580587771525-78b9dba3b914",
    label: "Ocean-view villas",
    place: "Malibu, California",
  },
  {
    photo: "1517541866997-ea18e32ea9e9",
    label: "Beach houses",
    place: "Gulf Shores, Alabama",
  },
  {
    photo: "1599809275671-b5942cabc7a2",
    label: "Mountain sunsets",
    place: "Jackson, Wyoming",
  },
  {
    photo: "1449158743715-0a90ebb6d2d8",
    label: "Cabins in the woods",
    place: "Gatlinburg, Tennessee",
  },
  {
    photo: "1513584684374-8bab748fbf90",
    label: "Ski getaways",
    place: "Park City, Utah",
  },
];

const SLIDE_INTERVAL_MS = 6000;

const WIDTHS = [1280, 1920, 2560];

function photoUrl(photo, width) {
  return `https://images.unsplash.com/photo-${photo}?w=${width}&q=80&auto=format&fit=crop`;
}

function prefersReducedMotion() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

// root:      the section the slideshow sits in
// holdWhile: pause while focus is inside this element
//            (the search bar on Home, the form on log in)
export default function HeroSlideshow({
  slides = HERO_SLIDES,
  root = ".hero-section.has-slideshow",
  holdWhile = ".search-bar",
  className = "",
}) {
  const [index, setIndex] = useState(0);

  // Only load a photo when it is shown or about to
  // be shown, so the page doesn't download all six.
  const [loaded, setLoaded] = useState(() => new Set([0, 1]));

  // Paused by the button, while the visitor is typing
  // in the search bar, or while the tab is in the background.
  const [userPaused, setUserPaused] = useState(prefersReducedMotion);
  const [searching, setSearching] = useState(false);
  const [hidden, setHidden] = useState(
    () => typeof document !== "undefined" && document.hidden
  );

  const goTo = useCallback(
    (next) => {
      const target = (next + slides.length) % slides.length;
      setIndex(target);
      setLoaded((previous) => {
        const updated = new Set(previous);
        updated.add(target);
        updated.add((target + 1) % slides.length);
        return updated;
      });
    },
    [slides.length]
  );

  const playing = !userPaused && !searching && !hidden && slides.length > 1;

  useEffect(() => {
    if (!playing) return undefined;

    const timer = window.setTimeout(() => goTo(index + 1), SLIDE_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [playing, index, goTo]);

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Hold the photo still while the visitor is typing.
  useEffect(() => {
    const hero = document.querySelector(root);
    if (!hero) return undefined;

    const onFocusIn = (event) => {
      if (event.target.closest(holdWhile)) setSearching(true);
    };
    const onFocusOut = (event) => {
      if (!event.relatedTarget?.closest?.(holdWhile)) setSearching(false);
    };

    hero.addEventListener("focusin", onFocusIn);
    hero.addEventListener("focusout", onFocusOut);

    return () => {
      hero.removeEventListener("focusin", onFocusIn);
      hero.removeEventListener("focusout", onFocusOut);
    };
  }, [root, holdWhile]);

  const current = slides[index];

  return (
    <div className={`hero-slideshow ${className}`.trim()}>
      <div className="hero-slides" aria-hidden="true">
        {slides.map((slide, slideIndex) => (
          <div
            key={slide.photo}
            className={`hero-slide${slideIndex === index ? " is-active" : ""}`}
          >
            {loaded.has(slideIndex) && (
              <img
                src={photoUrl(slide.photo, 1920)}
                srcSet={WIDTHS.map((w) => `${photoUrl(slide.photo, w)} ${w}w`).join(", ")}
                sizes="100vw"
                alt=""
                decoding="async"
                fetchPriority={slideIndex === 0 ? "high" : "low"}
              />
            )}
          </div>
        ))}
      </div>

      <div className="hero-scrim" aria-hidden="true" />

      <div className="hero-slide-controls">
        <p className="hero-slide-caption" aria-live="polite">
          <strong>{current.label}</strong>
          <span>{current.place}</span>
        </p>

        <div className="hero-slide-buttons">
          <div className="hero-dots" role="group" aria-label="Choose a photo">
            {slides.map((slide, slideIndex) => (
              <button
                key={slide.photo}
                type="button"
                className={`hero-dot${slideIndex === index ? " is-active" : ""}`}
                aria-label={`Show photo ${slideIndex + 1}: ${slide.label}`}
                aria-current={slideIndex === index ? "true" : undefined}
                onClick={() => goTo(slideIndex)}
              />
            ))}
          </div>

          <button
            type="button"
            className="hero-pause"
            onClick={() => setUserPaused((value) => !value)}
            aria-label={userPaused ? "Play slideshow" : "Pause slideshow"}
            title={userPaused ? "Play slideshow" : "Pause slideshow"}
          >
            {userPaused ? (
              <Play size={14} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <Pause size={14} strokeWidth={2.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
