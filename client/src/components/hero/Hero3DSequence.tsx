import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  buildFrameUrls,
  clamp,
  DEFAULT_HERO_MANIFEST_URL,
  findNearestLoadedFrame,
  FrameManifest,
  getHeroChapter,
  getHeroZoomScale,
  preloadFrameSequence,
} from '../../lib/heroSequence';

interface Hero3DSequenceProps {
  manifestUrl?: string;
}

const REDUCED_MOTION_ANGLES = [
  { label: 'Front', progress: 0 },
  { label: 'Quarter', progress: 0.25 },
  { label: 'Back Lotus', progress: 0.5 },
  { label: 'Zari Side', progress: 0.75 },
  { label: 'Finish', progress: 1 },
];

// Horizontal focal anchor of the saree model inside the 1280x720 source frames
const MODEL_FOCAL_X = 0.525;

export function Hero3DSequence({
  manifestUrl = DEFAULT_HERO_MANIFEST_URL,
}: Hero3DSequenceProps) {
  const runwayRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoomStageRef = useRef<HTMLDivElement | null>(null);
  const textMotionRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const frameLabelRef = useRef<HTMLSpanElement | null>(null);
  const chapterIndexRef = useRef<HTMLSpanElement | null>(null);
  const chapterTitleRef = useRef<HTMLSpanElement | null>(null);

  const framesRef = useRef<(HTMLImageElement | null)[]>([]);
  const lastDrawnIndexRef = useRef<number>(-1);
  const targetProgressRef = useRef<number>(0);
  const currentProgressRef = useRef<number>(0);

  const [manifest, setManifest] = useState<FrameManifest | null>(null);
  const [loadedCount, setLoadedCount] = useState(0);
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [heroVisible, setHeroVisible] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  const [activeAngleIdx, setActiveAngleIdx] = useState(0);

  // Subscribe to reduced-motion preference changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Trigger coordinated hero text entrance once when hero becomes visible
  useEffect(() => {
    const el = runwayRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHeroVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setHeroVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.05 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Fetch configurable sequence manifest
  useEffect(() => {
    let active = true;
    setLoadError(null);

    fetch(manifestUrl)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Unable to load hero sequence manifest (${res.status})`);
        }
        return res.json() as Promise<FrameManifest>;
      })
      .then((data) => {
        if (active) {
          setManifest(data);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Failed to load hero sequence',
          );
        }
      });

    return () => {
      active = false;
    };
  }, [manifestUrl]);

  // Draw a specific frame onto the DPR-aware canvas preserving original aspect ratio
  const drawFrameToCanvas = (img: HTMLImageElement) => {
    const canvas = canvasRef.current;
    if (!canvas || !img.naturalWidth || !img.naturalHeight) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fill studio champagne backdrop matching the video lighting
    ctx.fillStyle = '#e7dcc9';
    ctx.fillRect(0, 0, rect.width, rect.height);

    const imgRatio = img.naturalWidth / img.naturalHeight;
    // Preserve full vertical height of the model (crown to saree hem) centered on MODEL_FOCAL_X
    const drawHeight = rect.height;
    const drawWidth = drawHeight * imgRatio;
    const dx = rect.width * 0.5 - drawWidth * MODEL_FOCAL_X;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, dx, 0, drawWidth, drawHeight);
  };

  // Preload all frames progressively
  useEffect(() => {
    if (!manifest) return;

    const urls = buildFrameUrls(manifest);
    framesRef.current = new Array<HTMLImageElement | null>(urls.length).fill(null);
    lastDrawnIndexRef.current = -1;
    setLoadedCount(0);
    setFirstFrameReady(false);

    const cancel = preloadFrameSequence(urls, {
      onFrameLoaded: (index, img, count) => {
        framesRef.current[index] = img;
        setLoadedCount(count);
        if (index === 0) {
          setFirstFrameReady(true);
          drawFrameToCanvas(img);
          lastDrawnIndexRef.current = 0;
        }
      },
    });

    return () => cancel();
  }, [manifest]);

  // Scroll listener + requestAnimationFrame render loop
  useEffect(() => {
    if (!manifest) return;
    const totalFrames = manifest.frameCount;

    const updateHudAndStage = (progress: number) => {
      const zoom = prefersReducedMotion ? 1 : getHeroZoomScale(progress);
      if (zoomStageRef.current) {
        zoomStageRef.current.style.transform = `scale(${zoom.toFixed(4)})`;
      }

      if (textMotionRef.current) {
        if (prefersReducedMotion) {
          textMotionRef.current.style.transform = 'none';
          textMotionRef.current.style.opacity = '1';
        } else {
          // Subtle, steady editorial drift coordinated with rotation (never hides or flickers)
          const yOffset = -10 * clamp(progress, 0, 1);
          const tailOpacity =
            progress > 0.9 ? 1 - ((progress - 0.9) / 0.1) * 0.12 : 1;
          textMotionRef.current.style.transform = `translate3d(0, ${yOffset.toFixed(2)}px, 0)`;
          textMotionRef.current.style.opacity = tailOpacity.toFixed(3);
        }
      }

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${clamp(progress, 0, 1).toFixed(4)})`;
      }

      const frameIdx = Math.round(clamp(progress, 0, 1) * (totalFrames - 1));
      if (frameLabelRef.current) {
        frameLabelRef.current.textContent = `${String(frameIdx + 1).padStart(3, '0')} / ${String(totalFrames).padStart(3, '0')}`;
      }

      const chapter = getHeroChapter(progress);
      if (chapterIndexRef.current) {
        chapterIndexRef.current.textContent = chapter.indexLabel;
      }
      if (chapterTitleRef.current) {
        chapterTitleRef.current.textContent = chapter.title;
      }

      if (frameIdx !== lastDrawnIndexRef.current || !firstFrameReady) {
        const frameImg = findNearestLoadedFrame(framesRef.current, frameIdx);
        if (frameImg) {
          drawFrameToCanvas(frameImg);
          lastDrawnIndexRef.current = frameIdx;
        }
      }
    };

    if (prefersReducedMotion) {
      const p = REDUCED_MOTION_ANGLES[activeAngleIdx]?.progress ?? 0;
      targetProgressRef.current = p;
      currentProgressRef.current = p;
      updateHudAndStage(p);
      return;
    }

    const computeScrollProgress = () => {
      const runway = runwayRef.current;
      if (!runway) return 0;
      const rect = runway.getBoundingClientRect();
      const stickyEl = runway.querySelector('[data-hero-sticky]');
      const stickyHeight = stickyEl
        ? stickyEl.getBoundingClientRect().height
        : window.innerHeight;
      const scrollableDistance = Math.max(1, rect.height - stickyHeight);
      const stickyTopOffset = stickyEl
        ? parseFloat(getComputedStyle(stickyEl).top) || 0
        : 0;
      const traveled = stickyTopOffset - rect.top;
      return clamp(traveled / scrollableDistance, 0, 1);
    };

    const onScroll = () => {
      targetProgressRef.current = computeScrollProgress();
    };

    const onResize = () => {
      targetProgressRef.current = computeScrollProgress();
      const idx = Math.round(
        clamp(currentProgressRef.current, 0, 1) * (totalFrames - 1),
      );
      const img = findNearestLoadedFrame(framesRef.current, idx);
      if (img) drawFrameToCanvas(img);
    };

    targetProgressRef.current = computeScrollProgress();
    currentProgressRef.current = targetProgressRef.current;
    updateHudAndStage(currentProgressRef.current);

    let rafId = 0;
    const tick = () => {
      const target = targetProgressRef.current;
      const current = currentProgressRef.current;
      const delta = target - current;

      if (Math.abs(delta) > 0.0002) {
        currentProgressRef.current = current + delta * 0.14;
      } else {
        currentProgressRef.current = target;
      }

      updateHudAndStage(currentProgressRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && canvasRef.current
        ? new ResizeObserver(() => onResize())
        : null;
    if (resizeObserver && canvasRef.current) {
      resizeObserver.observe(canvasRef.current);
    }
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [manifest, prefersReducedMotion, activeAngleIdx, firstFrameReady]);

  const totalFrames = manifest?.frameCount ?? 240;
  const loadPercent = Math.round((loadedCount / totalFrames) * 100);

  return (
    <section
      ref={runwayRef}
      aria-label="Kumud Silk Saree 360-degree interactive showcase"
      className={
        prefersReducedMotion
          ? 'relative w-full bg-[#eae0cf]'
          : 'relative h-[380vh] w-full bg-[#eae0cf] md:h-[440vh]'
      }
    >
      <div
        data-hero-sticky
        className={
          prefersReducedMotion
            ? 'hero-reveal-root relative flex h-[calc(100dvh-96px)] min-h-[560px] w-full flex-col-reverse overflow-hidden md:grid md:h-[calc(100dvh-116px)] md:grid-cols-[44%_56%] lg:grid-cols-[42%_58%]'
            : 'hero-reveal-root sticky top-[96px] flex h-[calc(100dvh-96px)] min-h-[560px] w-full flex-col-reverse overflow-hidden md:top-[116px] md:grid md:h-[calc(100dvh-116px)] md:grid-cols-[44%_56%] lg:grid-cols-[42%_58%]'
        }
        data-visible={heroVisible ? 'true' : 'false'}
        style={{
          background:
            'linear-gradient(115deg, #efe7d8 0%, #eae0cf 46%, #e3d6c1 100%)',
        }}
      >
        {/* LEFT DEDICATED EDITORIAL COLUMN (bottom on mobile, left split on tablet/desktop) */}
        <div className="relative z-10 flex flex-col justify-between border-t border-hairline/80 bg-ivory px-6 py-4 md:h-full md:border-t-0 md:border-r md:border-hairline/40 md:bg-transparent md:px-10 md:py-10 lg:py-12 lg:pr-10 lg:pl-[72px]">
          <div className="hidden md:block" />

          <div ref={textMotionRef} className="max-w-[490px] will-change-transform">
            <div className="hero-anim-rule mb-3 hidden h-px w-[54px] bg-gold md:mb-5 md:block" />

            <p className="hero-anim-eyebrow vasanthi-eyebrow mb-1.5 text-maroon/85 md:mb-3.5">
              A LEGACY IN EVERY DRAPE
            </p>

            <h1 className="font-serif text-[30px] font-normal leading-[1.06] text-ink md:text-[42px] lg:text-[52px] xl:text-[58px]">
              <span className="block overflow-hidden">
                <span className="hero-anim-line-1 block">Elegance Woven</span>
              </span>
              <span className="block overflow-hidden">
                <span className="hero-anim-line-2 block">
                  Through Generations
                </span>
              </span>
            </h1>

            <p className="hero-anim-desc mt-2 max-w-[400px] text-[13px] leading-relaxed text-ink/80 md:mt-5 md:text-[15px]">
              Heirloom sarees, thoughtfully woven for the stories you carry
              forward.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-5 md:mt-7">
              <Link
                to="/collections"
                className="hero-anim-cta vasanthi-btn-primary shadow-sm"
              >
                SHOP COLLECTION
              </Link>
              <a
                href="#saree-in-motion"
                className="hero-anim-link hidden border-b border-maroon/40 pb-1 text-[10px] font-semibold tracking-[0.18em] text-maroon uppercase transition-colors hover:border-maroon sm:inline-block"
              >
                EXPLORE CRAFT
              </a>
            </div>
          </div>

          {/* Bottom HUD: Chapter + Frame Counter + Reduced-Motion Controls */}
          <div className="hero-anim-hud mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink/12 pt-3 md:mt-0 md:max-w-[420px]">
            <div className="flex items-center gap-2.5 text-[10px] font-semibold tracking-[0.18em] text-ink/80 uppercase">
              <span ref={chapterIndexRef}>01 / 05</span>
              <span aria-hidden="true" className="text-gold">
                ·
              </span>
              <span ref={chapterTitleRef}>Full Silhouette</span>
            </div>

            <div className="flex items-center gap-3 text-[10px] font-medium tracking-[0.14em] text-muted uppercase">
              <span ref={frameLabelRef}>001 / {totalFrames}</span>
              {!prefersReducedMotion && (
                <span className="hidden text-maroon/80 sm:inline">
                  Scroll to rotate
                </span>
              )}
            </div>

            {prefersReducedMotion && (
              <div
                className="flex w-full flex-wrap gap-1.5 pt-1"
                role="group"
                aria-label="Inspect saree angles"
              >
                {REDUCED_MOTION_ANGLES.map((angle, idx) => (
                  <button
                    key={angle.label}
                    type="button"
                    onClick={() => setActiveAngleIdx(idx)}
                    className={`border px-2.5 py-1 text-[9px] font-semibold tracking-[0.14em] uppercase transition-colors ${
                      activeAngleIdx === idx
                        ? 'border-maroon bg-maroon text-ivory'
                        : 'border-hairline bg-ivory/90 text-ink hover:border-maroon'
                    }`}
                  >
                    {angle.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT DEDICATED 240-FRAME VISUAL AREA (top on mobile, right split on tablet/desktop) */}
        <div
          className="relative min-h-[340px] w-full flex-1 overflow-hidden md:h-full"
          style={{
            background:
              'radial-gradient(circle at 52% 45%, #efe6d6 0%, #e7dcc9 62%, #ddd0ba 100%)',
          }}
        >
          <div
            ref={zoomStageRef}
            className="absolute inset-0 will-change-transform"
            style={{ transformOrigin: '50% 42%' }}
          >
            <canvas
              ref={canvasRef}
              aria-label="Model wearing deep maroon silk saree with antique-gold embroidery rotating 360 degrees"
              className="block size-full"
            />
          </div>

          {/* Seamless studio feathering along the left boundary on tablet/desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 hidden w-16 md:block"
            style={{
              background:
                'linear-gradient(90deg, rgba(235,225,208,0.92) 0%, rgba(235,225,208,0.45) 45%, rgba(235,225,208,0) 100%)',
            }}
          />

          {/* Discreet frame preload status pill while streaming 240 frames */}
          {!loadError && loadedCount < totalFrames && (
            <div
              aria-live="polite"
              className="pointer-events-none absolute right-5 bottom-4 z-20 hidden items-center gap-2 border border-hairline/80 bg-ivory/85 px-3 py-1.5 text-[9px] font-medium tracking-[0.16em] text-muted uppercase backdrop-blur-xs md:flex"
            >
              <span className="inline-block size-1.5 rounded-full bg-gold" />
              <span>Preparing 360° Silk Sequence · {loadPercent}%</span>
            </div>
          )}

          {loadError && (
            <div
              role="alert"
              className="absolute right-6 bottom-6 z-20 border border-maroon/30 bg-ivory px-4 py-2 text-xs text-maroon"
            >
              {loadError}
            </div>
          )}
        </div>

        {/* Antique-gold scroll progress hairline across the hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] bg-ink/10"
        >
          <div
            ref={progressBarRef}
            className="h-full origin-left bg-gold transition-none"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </div>
    </section>
  );
}
