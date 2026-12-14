export interface FrameManifest {
  id: string;
  title: string;
  basePath: string;
  filePrefix: string;
  extension: string;
  startIndex: number;
  frameCount: number;
  padLength: number;
  width: number;
  height: number;
}

export const DEFAULT_HERO_MANIFEST_URL =
  import.meta.env.VITE_HERO_FRAMES_MANIFEST ||
  '/frames/maroon-lotus-saree/manifest.json';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeInOutSine(t: number): number {
  const x = clamp(t, 0, 1);
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

/**
 * Synchronized cinematic zoom curve mapped to normalized scroll progress [0, 1]:
 *  0–20% : full-body editorial framing (1.00x)
 * 20–40% : gradual zoom-in as the model turns (1.00x -> 1.34x)
 * 40–65% : closer composition revealing saree drape & lotus blouse back (1.34x -> 1.48x)
 * 65–80% : steady detail pass highlighting antique-gold zari embroidery (1.48x -> 1.42x)
 * 80–100%: smooth zoom-out returning to the full front silhouette (1.42x -> 1.00x)
 */
export function getHeroZoomScale(progress: number): number {
  const p = clamp(progress, 0, 1);

  if (p <= 0.2) {
    return 1;
  }
  if (p <= 0.4) {
    const t = easeInOutCubic((p - 0.2) / 0.2);
    return lerp(1, 1.34, t);
  }
  if (p <= 0.65) {
    const t = easeInOutSine((p - 0.4) / 0.25);
    return lerp(1.34, 1.48, t);
  }
  if (p <= 0.8) {
    const t = easeInOutSine((p - 0.65) / 0.15);
    return lerp(1.48, 1.42, t);
  }
  const t = easeInOutCubic((p - 0.8) / 0.2);
  return lerp(1.42, 1, t);
}

export interface HeroChapter {
  indexLabel: string;
  title: string;
}

export function getHeroChapter(progress: number): HeroChapter {
  const p = clamp(progress, 0, 1);
  if (p < 0.2) {
    return { indexLabel: '01 / 05', title: 'Full Silhouette' };
  }
  if (p < 0.4) {
    return { indexLabel: '02 / 05', title: '360° Drape Motion' };
  }
  if (p < 0.65) {
    return { indexLabel: '03 / 05', title: 'Lotus Blouse Embroidery' };
  }
  if (p < 0.8) {
    return { indexLabel: '04 / 05', title: 'Antique Gold Zari' };
  }
  return { indexLabel: '05 / 05', title: 'Signature Front View' };
}

export function buildFrameUrls(manifest: FrameManifest): string[] {
  const urls: string[] = [];
  const base = manifest.basePath.replace(/\/$/, '');
  for (let i = 0; i < manifest.frameCount; i++) {
    const num = String(manifest.startIndex + i).padStart(
      manifest.padLength,
      '0',
    );
    urls.push(`${base}/${manifest.filePrefix}${num}.${manifest.extension}`);
  }
  return urls;
}

export function findNearestLoadedFrame(
  frames: (HTMLImageElement | null)[],
  targetIndex: number,
): HTMLImageElement | null {
  if (frames[targetIndex]) {
    return frames[targetIndex];
  }
  for (let offset = 1; offset < frames.length; offset++) {
    const left = targetIndex - offset;
    if (left >= 0 && frames[left]) {
      return frames[left];
    }
    const right = targetIndex + offset;
    if (right < frames.length && frames[right]) {
      return frames[right];
    }
  }
  return null;
}

export interface PreloadCallbacks {
  onFrameLoaded: (index: number, img: HTMLImageElement, loadedCount: number) => void;
  onError?: (index: number, url: string) => void;
}

/**
 * Progressive frame preloader:
 * 1) Frame 0 first for immediate first paint
 * 2) Evenly spaced stride keyframes (~24) so any rapid scroll finds a crisp nearby frame
 * 3) Remaining frames with bounded concurrency so UI scrolling stays responsive
 */
export function preloadFrameSequence(
  urls: string[],
  callbacks: PreloadCallbacks,
): () => void {
  let cancelled = false;
  const total = urls.length;
  if (total === 0) {
    return () => undefined;
  }

  let loadedCount = 0;
  const queued = new Set<number>();
  const order: number[] = [];

  const enqueue = (idx: number) => {
    if (!queued.has(idx) && idx >= 0 && idx < total) {
      queued.add(idx);
      order.push(idx);
    }
  };

  enqueue(0);
  enqueue(total - 1);
  const stride = Math.max(1, Math.floor(total / 24));
  for (let i = stride; i < total; i += stride) {
    enqueue(i);
  }
  for (let i = 0; i < total; i++) {
    enqueue(i);
  }

  const loadSingle = (index: number): Promise<void> =>
    new Promise((resolve) => {
      if (cancelled) {
        resolve();
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      if (index === 0) {
        (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority =
          'high';
      }
      img.src = urls[index];

      const complete = async () => {
        if (cancelled) {
          resolve();
          return;
        }
        try {
          if (typeof img.decode === 'function') {
            await img.decode();
          }
        } catch {
          // Image loaded even if decode rejects on abort/already decoded
        }
        if (!cancelled) {
          loadedCount += 1;
          callbacks.onFrameLoaded(index, img, loadedCount);
        }
        resolve();
      };

      if (img.complete && img.naturalWidth > 0) {
        void complete();
        return;
      }

      img.onload = () => void complete();
      img.onerror = () => {
        if (!cancelled) {
          callbacks.onError?.(index, urls[index]);
        }
        resolve();
      };
    });

  const runQueue = async () => {
    // Load frame 0 immediately before spinning up the concurrent pool
    const firstIndex = order.shift();
    if (firstIndex !== undefined) {
      await loadSingle(firstIndex);
    }

    const concurrency = 6;
    let cursor = 0;
    const worker = async () => {
      while (!cancelled && cursor < order.length) {
        const idx = order[cursor++];
        await loadSingle(idx);
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(concurrency, order.length) }, () => worker()),
    );
  };

  void runQueue();

  return () => {
    cancelled = true;
  };
}
