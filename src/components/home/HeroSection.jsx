import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";

const IMAGE_DURATION = 5000;

async function fetchHeroSlides() {
  const { data, error } = await supabase
    .from("hero_slides")
    .select(
      "id, title, subtitle, media_type, storage_path, external_url, poster_path, button_label, button_href, sort_order, is_active, starts_at, ends_at",
    )
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    throw error;
  }

  const now = Date.now();

  return (data ?? [])
    .filter((slide) => {
      const hasStarted =
        !slide.starts_at || new Date(slide.starts_at).getTime() <= now;
      const hasNotEnded =
        !slide.ends_at || new Date(slide.ends_at).getTime() > now;

      return hasStarted && hasNotEnded;
    })
    .map((slide) => {
      const storageUrl = (path) =>
        path
          ? supabase.storage.from("hero-media").getPublicUrl(path).data.publicUrl
          : null;

      const url = slide.external_url || storageUrl(slide.storage_path);

      if (!url) return null;

      return {
        id: slide.id,
        type: slide.media_type,
        url,
        posterUrl: storageUrl(slide.poster_path),
        title: slide.title,
        desc: slide.subtitle,
        ctaLabel: slide.button_label,
        ctaHref: slide.button_href,
      };
    })
    .filter(Boolean);
}

export default function HeroSection() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  const mainVideoRef = useRef(null);
  const backgroundVideoRef = useRef(null);

  const theme = siteSettings.theme;

  const {
    data: slides = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["hero-slides"],
    queryFn: fetchHeroSlides,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const currentSlide = slides[currentIndex];

  const handleNext = useCallback(() => {
    if (slides.length < 1) return;

    setProgress(0);
    setCurrentIndex((index) => (index + 1) % slides.length);
  }, [slides.length]);

  const handlePrevious = useCallback(() => {
    if (slides.length < 1) return;

    setProgress(0);
    setCurrentIndex((index) => (index - 1 + slides.length) % slides.length);
  }, [slides.length]);

  // ارجع لأول سلايد لو تغيرت البيانات وأصبح المؤشر خارج النطاق.
  useEffect(() => {
    if (slides.length > 0 && currentIndex >= slides.length) {
      setCurrentIndex(0);
      setProgress(0);
    }
  }, [currentIndex, slides.length]);

  // تبديل الصور تلقائيًا كل خمس ثوانٍ.
  useEffect(() => {
    if (!isPlaying || !currentSlide || currentSlide.type === "video") return;

    const startTime = Date.now() - (progress / 100) * IMAGE_DURATION;

    const interval = setInterval(() => {
      const nextProgress = ((Date.now() - startTime) / IMAGE_DURATION) * 100;

      if (nextProgress >= 100) {
        handleNext();
      } else {
        setProgress(nextProgress);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [currentIndex, currentSlide?.type, handleNext, isPlaying]);

  // تشغيل الفيديو أو إيقافه مع زر التحكم.
  useEffect(() => {
    if (currentSlide?.type !== "video") return;

    const mainVideo = mainVideoRef.current;
    const backgroundVideo = backgroundVideoRef.current;

    if (!mainVideo) return;

    if (isPlaying) {
      mainVideo.play().catch(() => {});
      backgroundVideo?.play().catch(() => {});
    } else {
      mainVideo.pause();
      backgroundVideo?.pause();
    }
  }, [currentIndex, currentSlide?.type, isPlaying]);

  function updateVideoProgress() {
    const video = mainVideoRef.current;

    if (video?.duration) {
      setProgress((video.currentTime / video.duration) * 100);
    }
  }

  const sectionStyle = {
    backgroundColor: theme.primary,
    color: theme.secondary,
    fontFamily: theme.fontSans,
  };

  if (isLoading) {
    return (
      <section
        className="grid h-[calc(100svh-76px)] min-h-[540px] w-full place-items-center"
        style={sectionStyle}
      >
        <Loader2
          size={36}
          className="animate-spin"
          style={{ color: theme.accent }}
        />
      </section>
    );
  }

  if (isError) {
    return (
      <section
        role="alert"
        className="grid h-[calc(100svh-76px)] min-h-[540px] w-full place-items-center px-5 text-center"
        style={sectionStyle}
      >
        <p>
          Could not load hero slides.
          {error?.message && (
            <span className="mt-2 block text-sm opacity-70">
              {error.message}
            </span>
          )}
        </p>
      </section>
    );
  }

  if (!currentSlide) return null;

  return (
    <section
      className="relative h-[calc(100svh-76px)] min-h-[540px] w-full overflow-hidden"
      style={sectionStyle}
    >
      <div className="absolute inset-0">
        {currentSlide.type === "video" ? (
          <>
            <video
              ref={backgroundVideoRef}
              key={`background-${currentSlide.url}`}
              src={currentSlide.url}
              poster={currentSlide.posterUrl || undefined}
              muted
              playsInline
              loop
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-3xl"
            />

            <video
              ref={mainVideoRef}
              key={`main-${currentSlide.url}`}
              src={currentSlide.url}
              poster={currentSlide.posterUrl || undefined}
              muted
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
              onTimeUpdate={updateVideoProgress}
              onEnded={handleNext}
            />
          </>
        ) : (
          <>
            <img
              src={currentSlide.url}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-3xl"
            />

            <img
              src={currentSlide.url}
              alt={currentSlide.title || "Featured fragrance"}
              className="relative z-10 h-full w-full object-cover"
            />
          </>
        )}

        <div
          className="absolute inset-0 z-20"
          style={{
            background: `linear-gradient(to top, ${theme.primary}e8, ${theme.primary}40, transparent)`,
          }}
        />
      </div>

      <div className="pointer-events-none relative z-30 flex h-full flex-col items-center justify-end px-5 pb-32 text-center md:pb-28">
        <div className="space-y-3">
          {currentSlide.desc && (
            <p
              className="text-[10px] tracking-[0.3em] sm:text-xs"
              style={{ color: theme.accent }}
            >
              {currentSlide.desc}
            </p>
          )}

          <h1
            className="text-3xl font-semibold tracking-wide sm:text-5xl md:text-6xl"
            style={{ fontFamily: theme.fontDisplay }}
          >
            {currentSlide.title}
          </h1>

          <div className="pointer-events-auto pt-5">
            <a
              href={currentSlide.ctaHref || "/shop"}
              className="inline-flex items-center justify-center px-7 py-3 text-xs font-semibold uppercase tracking-widest transition-opacity hover:opacity-85"
              style={{
                backgroundColor: theme.accent,
                color: theme.primary,
              }}
            >
              {currentSlide.ctaLabel || "Shop fragrances"}
            </a>
          </div>
        </div>
      </div>

      <div className="absolute bottom-10 left-5 z-40 flex items-center gap-2 md:left-10">
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            onClick={() => {
              setProgress(0);
              setCurrentIndex(index);
            }}
            aria-label={`Go to slide ${index + 1}`}
            aria-current={index === currentIndex ? "true" : undefined}
            className={`h-1 rounded-full transition-all duration-300 ${
              index === currentIndex ? "w-9" : "w-4 opacity-50"
            }`}
            style={{ backgroundColor: theme.accent }}
          />
        ))}
      </div>

      <div className="absolute bottom-5 right-5 z-40 flex items-center gap-2 md:bottom-8 md:right-10">
        <button
          type="button"
          onClick={() => setIsPlaying((playing) => !playing)}
          aria-label={isPlaying ? "Pause slideshow" : "Play slideshow"}
          className="relative grid h-10 w-10 place-items-center rounded-full sm:h-12 sm:w-12"
          style={{ backgroundColor: theme.secondary, color: theme.primary }}
        >
          <svg
            aria-hidden="true"
            className="absolute inset-0 h-full w-full -rotate-90"
            viewBox="0 0 100 100"
          >
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke={theme.primary}
              strokeOpacity="0.15"
              strokeWidth="3"
            />
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke={theme.accent}
              strokeWidth="3"
              strokeDasharray="100"
              strokeDashoffset={100 - progress}
              pathLength="100"
            />
          </svg>

          {isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>

        <button
          type="button"
          onClick={handlePrevious}
          aria-label="Previous slide"
          className="grid h-10 w-10 place-items-center rounded-full sm:h-12 sm:w-12"
          style={{ backgroundColor: theme.secondary, color: theme.primary }}
        >
          <ChevronLeft size={20} />
        </button>

        <button
          type="button"
          onClick={handleNext}
          aria-label="Next slide"
          className="grid h-10 w-10 place-items-center rounded-full sm:h-12 sm:w-12"
          style={{ backgroundColor: theme.secondary, color: theme.primary }}
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </section>
  );
}