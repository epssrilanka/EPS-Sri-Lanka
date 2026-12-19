import React, { useEffect, useRef, useState } from 'react';
import type { SeasonalThemePhase } from '../utils/seasonalTheme';

// Exact user-provided 4K-styled Santa & Christmas asset paths
export const SEASONAL_ASSETS = {
  sleighReindeer: '/assets/aistudio/images__3__a295e58a.jpg',
  santaPeekPointing:
    '/assets/aistudio/png-clipart-santa-claus-mrs-claus-christmas-letter-from-santa-santa-claus-advertising-advertisement-poster-happy-birthday-vector-images-thumbnail_3a53cd46.png',
  santaTopHold:
    '/assets/aistudio/png-clipart-santa-claus-cartoon-creative-red-christmas-thumbnail_1a0454c0.png',
  santa3DThumbs:
    '/assets/aistudio/3d-christmas-happy-santa-claus-260nw-232364197_e583eba0.webp',
  santaGiftBag: '/assets/aistudio/images__2__82d3976b.jpg',
  christmasTree: '/assets/aistudio/images__1__7cbe9258.jpg',
} as const;

const LIGHT_BULB_COLORS = ['#EF4444', '#FBBF24', '#10B981', '#38BDF8', '#F472B6'];

interface CutoutProcessOptions {
  src: string;
  cropBottomRatio?: number;
  cropTopRatio?: number;
  removeInnerChecker?: boolean;
  upscaleTargetWidth?: number;
}

const processedCutoutCache = new Map<string, string>();
const pendingCutoutCache = new Map<string, Promise<string>>();

/**
 * Strips baked-in white / checkerboard clipart backgrounds quickly on a compact
 * offscreen canvas, deduped across all instances and deferred off the initial paint.
 */
function buildProcessedCutoutUrl({
  src,
  cropBottomRatio = 0,
  cropTopRatio = 0,
  removeInnerChecker = false,
  upscaleTargetWidth = 220,
}: CutoutProcessOptions): Promise<string> {
  const maxProcDim = Math.min(220, Math.max(120, Math.round(upscaleTargetWidth * 0.45)));
  const cacheKey = `${src}|b:${cropBottomRatio}|t:${cropTopRatio}|c:${removeInnerChecker}|m:${maxProcDim}`;
  const cached = processedCutoutCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const inflight = pendingCutoutCache.get(cacheKey);
  if (inflight) return inflight;

  const promise = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const runProcess = () => {
        try {
          const srcW = img.naturalWidth || img.width;
          const srcH = img.naturalHeight || img.height;
          if (!srcW || !srcH) {
            resolve(src);
            return;
          }

          const cropY = Math.floor(srcH * cropTopRatio);
          const cropH = Math.max(1, Math.floor(srcH * (1 - cropTopRatio - cropBottomRatio)));
          const scale = Math.min(1, maxProcDim / srcW);
          const w = Math.max(1, Math.round(srcW * scale));
          const h = Math.max(1, Math.round(cropH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            resolve(src);
            return;
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'medium';
          ctx.drawImage(img, 0, cropY, srcW, cropH, 0, 0, w, h);

          const imgData = ctx.getImageData(0, 0, w, h);
          const data = imgData.data;
          const total = w * h;
          const visited = new Uint8Array(total);
          const cleared = new Uint8Array(total);

          const isOuterBackdropPixel = (idx: number): boolean => {
            const p = idx * 4;
            const a = data[p + 3];
            if (a < 25) return true;
            const r = data[p];
            const g = data[p + 1];
            const b = data[p + 2];
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            return minC >= 186 && maxC - minC <= 26;
          };

          const queue = new Int32Array(total);
          let head = 0;
          let tail = 0;

          const seed = (idx: number) => {
            if (visited[idx] || !isOuterBackdropPixel(idx)) return;
            visited[idx] = 1;
            cleared[idx] = 1;
            queue[tail++] = idx;
          };

          for (let x = 0; x < w; x++) {
            seed(x);
            seed((h - 1) * w + x);
          }
          for (let y = 0; y < h; y++) {
            seed(y * w);
            seed(y * w + (w - 1));
          }

          while (head < tail) {
            const cur = queue[head++];
            const cx = cur % w;
            const cy = (cur - cx) / w;

            if (cx > 0) seed(cur - 1);
            if (cx + 1 < w) seed(cur + 1);
            if (cy > 0) seed(cur - w);
            if (cy + 1 < h) seed(cur + w);
          }

          if (removeInnerChecker) {
            const innerQueue = new Int32Array(total);
            let iHead = 0;
            let iTail = 0;
            for (let i = 0; i < total; i++) {
              if (cleared[i]) continue;
              const p = i * 4;
              const r = data[p];
              const g = data[p + 1];
              const b = data[p + 2];
              const maxC = Math.max(r, g, b);
              const minC = Math.min(r, g, b);
              if (minC >= 190 && maxC <= 232 && maxC - minC <= 6) {
                visited[i] = 1;
                cleared[i] = 1;
                innerQueue[iTail++] = i;
              }
            }
            while (iHead < iTail) {
              const cur = innerQueue[iHead++];
              const cx = cur % w;
              const cy = (cur - cx) / w;
              const expand = (n: number) => {
                if (cleared[n] || visited[n] || !isOuterBackdropPixel(n)) return;
                visited[n] = 1;
                cleared[n] = 1;
                innerQueue[iTail++] = n;
              };
              if (cx > 0) expand(cur - 1);
              if (cx + 1 < w) expand(cur + 1);
              if (cy > 0) expand(cur - w);
              if (cy + 1 < h) expand(cur + w);
            }
          }

          for (let i = 0; i < total; i++) {
            const p = i * 4;
            if (cleared[i]) {
              data[p + 3] = 0;
              continue;
            }
            const cx = i % w;
            const cy = (i - cx) / w;
            const touchesCleared =
              (cx > 0 && cleared[i - 1]) ||
              (cx + 1 < w && cleared[i + 1]) ||
              (cy > 0 && cleared[i - w]) ||
              (cy + 1 < h && cleared[i + w]);

            if (touchesCleared) {
              const r = data[p];
              const g = data[p + 1];
              const b = data[p + 2];
              const minC = Math.min(r, g, b);
              const chroma = Math.max(r, g, b) - minC;
              if (minC >= 155 && chroma <= 32) {
                data[p + 3] = Math.min(data[p + 3], 70);
              }
            }
          }

          ctx.putImageData(imgData, 0, 0);

          let minX = w;
          let minY = h;
          let maxX = -1;
          let maxY = -1;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              if (data[(y * w + x) * 4 + 3] > 20) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }

          if (maxX > minX && maxY > minY) {
            const pad = 3;
            const tx = Math.max(0, minX - pad);
            const ty = Math.max(0, minY - pad);
            const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
            const th = Math.min(h - ty, maxY - minY + 1 + pad * 2);
            const trimmed = document.createElement('canvas');
            trimmed.width = tw;
            trimmed.height = th;
            const tctx = trimmed.getContext('2d');
            if (tctx) {
              tctx.drawImage(canvas, tx, ty, tw, th, 0, 0, tw, th);
              const outUrl = trimmed.toDataURL('image/png');
              processedCutoutCache.set(cacheKey, outUrl);
              resolve(outUrl);
              return;
            }
          }

          const outUrl = canvas.toDataURL('image/png');
          processedCutoutCache.set(cacheKey, outUrl);
          resolve(outUrl);
        } catch {
          resolve(src);
        }
      };

      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(runProcess);
      } else {
        setTimeout(runProcess, 0);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  }).finally(() => {
    pendingCutoutCache.delete(cacheKey);
  });

  pendingCutoutCache.set(cacheKey, promise);
  return promise;
}

export const CleanSeasonalPhoto: React.FC<{
  src: string;
  alt: string;
  className?: string;
  cropBottomRatio?: number;
  cropTopRatio?: number;
  removeInnerChecker?: boolean;
  upscaleTargetWidth?: number;
}> = ({
  src,
  alt,
  className = '',
  cropBottomRatio = 0,
  cropTopRatio = 0,
  removeInnerChecker = false,
  upscaleTargetWidth = 220,
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string>(src);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void buildProcessedCutoutUrl({
        src,
        cropBottomRatio,
        cropTopRatio,
        removeInnerChecker,
        upscaleTargetWidth,
      }).then((url) => {
        if (active) setResolvedUrl(url);
      });
    }, 40);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [cropBottomRatio, cropTopRatio, removeInnerChecker, src, upscaleTargetWidth]);

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
    />
  );
};

function createOffscreenSprite(size: number, drawFn: (ctx: CanvasRenderingContext2D, r: number) => void) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (gctx) {
    drawFn(gctx, size / 2);
  }
  return c;
}

/**
 * Full-Viewport Fixed Lightweight Snowfall Canvas using pre-rendered GPU sprites.
 */
export const GlobalPageSnowfallCanvas: React.FC<{ phase: SeasonalThemePhase }> = ({ phase }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (phase !== 'christmas') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };
    resize();

    const softSprite = createOffscreenSprite(16, (gctx, half) => {
      const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.55, 'rgba(224, 242, 254, 0.65)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      gctx.fillStyle = grad;
      gctx.beginPath();
      gctx.arc(half, half, half, 0, Math.PI * 2);
      gctx.fill();
    });

    const flakeCount = width < 640 ? 22 : width < 1024 ? 32 : 44;
    interface Flake {
      x: number;
      y: number;
      r: number;
      speedY: number;
      driftPhase: number;
      driftAmp: number;
      driftFreq: number;
      alpha: number;
      blurEdge: boolean;
    }

    const sharpSprite = createOffscreenSprite(10, (gctx, half) => {
      gctx.fillStyle = '#ffffff';
      gctx.beginPath();
      gctx.arc(half, half, half * 0.75, 0, Math.PI * 2);
      gctx.fill();
    });

    const flakes: Flake[] = Array.from({ length: flakeCount }, (_, idx) => {
      const layer = idx % 3;
      const r =
        layer === 0
          ? 1.2 + Math.random() * 0.9
          : layer === 1
          ? 2.0 + Math.random() * 1.2
          : 3.2 + Math.random() * 1.8;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r,
        speedY: layer === 0 ? 0.65 + Math.random() * 0.55 : layer === 1 ? 1.15 + Math.random() * 0.85 : 1.55 + Math.random() * 0.95,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: layer === 0 ? 0.25 : layer === 1 ? 0.5 : 0.75,
        driftFreq: 0.008 + Math.random() * 0.012,
        alpha: layer === 0 ? 0.45 + Math.random() * 0.25 : layer === 1 ? 0.72 + Math.random() * 0.2 : 0.68 + Math.random() * 0.22,
        blurEdge: layer === 2,
      };
    });

    const drawFrame = (t: number, dtScale: number) => {
      ctx.clearRect(0, 0, width, height);
      const windGust = Math.sin(t * 0.00035) * 0.32;

      for (const f of flakes) {
        if (!prefersReduced) {
          f.y += f.speedY * dtScale;
          f.x += (Math.sin(f.y * f.driftFreq + f.driftPhase) * f.driftAmp + windGust) * dtScale;
          if (f.y > height + 10) {
            f.y = -10;
            f.x = Math.random() * width;
          }
          if (f.x > width + 12) f.x = -10;
          if (f.x < -12) f.x = width + 10;
        }

        ctx.globalAlpha = f.alpha;
        const d = f.r * 2;
        ctx.drawImage(f.blurEdge ? softSprite : sharpSprite, f.x - f.r, f.y - f.r, d, d);
      }
      ctx.globalAlpha = 1;
    };

    let rafId = 0;
    let lastTick = performance.now();

    const startLoop = () => {
      if (prefersReduced || rafId) return;
      lastTick = performance.now();
      const loop = (now: number) => {
        if (document.hidden) {
          rafId = 0;
          return;
        }
        if (now - lastTick >= 42) {
          const dtScale = Math.min(2.2, (now - lastTick) / 16.67);
          lastTick = now;
          drawFrame(now, dtScale);
        }
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    };

    const onVisibility = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !prefersReduced) {
        startLoop();
      }
    };

    drawFrame(lastTick, 0);
    if (!prefersReduced && !document.hidden) {
      startLoop();
    }

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', resize, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
    };
  }, [phase]);

  if (phase !== 'christmas') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-40"
    />
  );
};

/**
 * Instant-Rendering Animated Winter Sky Backdrop with offscreen base caching and true viewport pause.
 */
export const WinterVideoCanvasBackdrop: React.FC<{
  phase: SeasonalThemePhase;
  variant?: 'hero' | 'auth' | 'packages';
}> = ({ phase, variant = 'hero' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (phase === 'normal') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let w = canvas.parentElement?.clientWidth || 1280;
    let h = canvas.parentElement?.clientHeight || 620;

    // Cache static sky gradient + horizon hill on an offscreen canvas so each frame skips gradient allocations
    const baseCanvas = document.createElement('canvas');
    const buildStaticSky = () => {
      baseCanvas.width = w;
      baseCanvas.height = h;
      const bctx = baseCanvas.getContext('2d');
      if (!bctx) return;
      const bgGrad = bctx.createLinearGradient(0, 0, 0, h);
      if (phase === 'christmas') {
        bgGrad.addColorStop(0, '#04122B');
        bgGrad.addColorStop(0.5, '#09275B');
        bgGrad.addColorStop(1, '#0E397D');
      } else {
        bgGrad.addColorStop(0, '#071B44');
        bgGrad.addColorStop(0.55, '#0D2E6E');
        bgGrad.addColorStop(1, '#1E1B4B');
      }
      bctx.fillStyle = bgGrad;
      bctx.fillRect(0, 0, w, h);

      const auroraGrad = bctx.createLinearGradient(0, 0, w, h * 0.45);
      if (phase === 'christmas') {
        auroraGrad.addColorStop(0, 'rgba(16, 185, 129, 0.08)');
        auroraGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.16)');
        auroraGrad.addColorStop(1, 'rgba(251, 191, 36, 0.10)');
      } else {
        auroraGrad.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
        auroraGrad.addColorStop(0.5, 'rgba(244, 63, 94, 0.14)');
        auroraGrad.addColorStop(1, 'rgba(59, 130, 246, 0.18)');
      }
      bctx.fillStyle = auroraGrad;
      bctx.beginPath();
      bctx.moveTo(0, h * 0.28);
      for (let x = 0; x <= w; x += 96) {
        const waveY = h * 0.24 + Math.sin(x * 0.004) * 26;
        bctx.lineTo(x, waveY);
      }
      bctx.lineTo(w, 0);
      bctx.lineTo(0, 0);
      bctx.closePath();
      bctx.fill();

      if (variant !== 'packages') {
        bctx.fillStyle = 'rgba(241, 245, 249, 0.14)';
        bctx.beginPath();
        bctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 96) {
          const hill = h - 22 - Math.sin(x * 0.0045) * 14;
          bctx.lineTo(x, hill);
        }
        bctx.lineTo(w, h);
        bctx.closePath();
        bctx.fill();
      }
    };

    const resize = () => {
      if (!canvas.parentElement) return;
      w = canvas.parentElement.clientWidth || 1280;
      h = canvas.parentElement.clientHeight || 620;
      canvas.width = w;
      canvas.height = h;
      buildStaticSky();
    };
    resize();

    const colors =
      phase === 'christmas'
        ? ['rgba(251, 191, 36, 0.14)', 'rgba(56, 189, 248, 0.14)', 'rgba(244, 63, 94, 0.12)']
        : ['rgba(251, 191, 36, 0.2)', 'rgba(59, 130, 246, 0.16)'];

    const bokehSprites = colors.map((color) =>
      createOffscreenSprite(64, (gctx, half) => {
        const g = gctx.createRadialGradient(half, half, 0, half, half, half);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        gctx.fillStyle = g;
        gctx.beginPath();
        gctx.arc(half, half, half, 0, Math.PI * 2);
        gctx.fill();
      })
    );

    const starSprite = createOffscreenSprite(8, (gctx, half) => {
      gctx.fillStyle = '#ffffff';
      gctx.beginPath();
      gctx.arc(half, half, half * 0.7, 0, Math.PI * 2);
      gctx.fill();
    });

    const stars = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.72,
      r: 0.9 + Math.random() * 1.2,
      speed: 0.0018 + Math.random() * 0.003,
      phase: Math.random() * Math.PI * 2,
    }));

    const bokeh = Array.from({ length: 12 }, (_, idx) => ({
      x: Math.random(),
      y: Math.random(),
      r: 24 + Math.random() * 38,
      vx: (Math.random() - 0.5) * 0.00024,
      vy: -0.00018 - Math.random() * 0.00018,
      spriteIdx: idx % bokehSprites.length,
    }));

    const draw = (now: number, stepMotion: boolean) => {
      ctx.drawImage(baseCanvas, 0, 0);

      for (const s of stars) {
        ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(now * s.speed + s.phase));
        const d = s.r * 2;
        ctx.drawImage(starSprite, s.x * w - s.r, s.y * h - s.r, d, d);
      }
      ctx.globalAlpha = 1;

      for (const b of bokeh) {
        if (stepMotion && !prefersReduced) {
          b.x += b.vx;
          b.y += b.vy;
          if (b.y < -0.1) b.y = 1.1;
          if (b.x > 1.1) b.x = -0.1;
          if (b.x < -0.1) b.x = 1.1;
        }
        ctx.drawImage(bokehSprites[b.spriteIdx], b.x * w - b.r, b.y * h - b.r, b.r * 2, b.r * 2);
      }
    };

    let rafId = 0;
    let lastDraw = 0;
    let isInViewport = true;

    const startLoop = () => {
      if (prefersReduced || rafId || !isInViewport || document.hidden) return;
      const loop = (now: number) => {
        if (!isInViewport || document.hidden) {
          rafId = 0;
          return;
        }
        if (now - lastDraw >= 44) {
          lastDraw = now;
          draw(now, true);
        }
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isInViewport = entries[0]?.isIntersecting ?? true;
              if (isInViewport) {
                startLoop();
              } else if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
              }
            },
            { threshold: 0.01 }
          )
        : null;
    if (io) io.observe(canvas);

    draw(performance.now(), false);
    startLoop();

    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (io) io.disconnect();
      observer.disconnect();
    };
  }, [phase, variant]);

  if (phase === 'normal') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-0"
      style={{
        background:
          phase === 'christmas'
            ? 'linear-gradient(180deg, #04122B 0%, #09275B 50%, #0E397D 100%)'
            : 'linear-gradient(180deg, #071B44 0%, #0D2E6E 55%, #1E1B4B 100%)',
      }}
    />
  );
};

export const FestiveGarlandStrip: React.FC<{ phase: SeasonalThemePhase }> = ({ phase }) => {
  if (phase !== 'christmas') return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-0 inset-x-0 h-8 overflow-hidden z-10 flex items-start justify-between px-3"
    >
      {Array.from({ length: 20 }).map((_, idx) => {
        const bulbColor = LIGHT_BULB_COLORS[idx % LIGHT_BULB_COLORS.length];
        return (
          <div key={idx} className="flex flex-col items-center">
            <div className="w-6 h-1.5 rounded-b-full bg-emerald-500/80" />
            <span
              className="festive-light-twinkle w-2.5 h-3.5 rounded-full"
              style={{
                backgroundColor: bulbColor,
                animationDelay: `${(idx % 5) * 0.35}s`,
                boxShadow: `0 0 12px 2px ${bulbColor}`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
};

const SvgGallopingReindeer: React.FC<{
  x: number;
  y: number;
  scale?: number;
  delay?: string;
  isRudolph?: boolean;
}> = ({ x, y, scale = 1, delay = '0s', isRudolph = false }) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    {/* Hind leg (far side) */}
    <g className="reindeer-back-leg" style={{ animationDelay: `calc(${delay} + 0.12s)` }}>
      <path d="M 18 46 L 8 68 L 4 70" stroke="#6B3F1D" strokeWidth="5.5" strokeLinecap="round" fill="none" />
      <ellipse cx="4" cy="71" rx="3.5" ry="2.2" fill="#2A1708" />
    </g>

    {/* Front leg (far side) */}
    <g className="reindeer-front-leg" style={{ animationDelay: `calc(${delay} + 0.12s)` }}>
      <path d="M 52 45 L 66 64 L 72 62" stroke="#6B3F1D" strokeWidth="5" strokeLinecap="round" fill="none" />
      <ellipse cx="73" cy="62" rx="3.5" ry="2.2" fill="#2A1708" />
    </g>

    {/* Reindeer tail */}
    <ellipse cx="7" cy="36" rx="5" ry="3.2" fill="#F3E6D3" />

    {/* Body */}
    <path
      d="M 10 38 C 12 28, 48 26, 62 33 C 66 36, 65 48, 52 49 C 34 50, 14 50, 10 38 Z"
      fill="#8B5228"
    />

    {/* Creamy chest fluff */}
    <path
      d="M 48 29 C 56 26, 66 30, 66 38 C 66 44, 58 49, 50 47 C 54 41, 53 34, 48 29 Z"
      fill="#EBD9C1"
    />

    {/* Neck & Head */}
    <path
      d="M 50 32 L 60 15 C 63 11, 70 11, 76 14 L 83 18 C 85 20, 84 24, 80 25 L 68 25 L 60 39 Z"
      fill="#8B5228"
    />
    {/* Muzzle */}
    <ellipse cx="79" cy="21" rx="5" ry="3.8" fill="#EBD9C1" />
    {/* Rudolph glowing red nose or dark nose */}
    <circle
      cx="84"
      cy="20"
      r={isRudolph ? 3.5 : 2.3}
      fill={isRudolph ? '#EF4444' : '#2A1708'}
    />
    {isRudolph && <circle cx="84" cy="20" r="6" fill="#EF4444" opacity="0.32" />}
    {/* Eye */}
    <circle cx="71" cy="17" r="1.4" fill="#1F1209" />
    {/* Ear */}
    <ellipse cx="62" cy="13" rx="4.5" ry="2" transform="rotate(-25 62 13)" fill="#72401B" />

    {/* Antlers */}
    <path
      d="M 65 13 C 62 4, 56 0, 52 -4 M 60 5 L 63 -2 M 66 12 C 67 3, 72 -1, 76 -4 M 70 4 L 68 -2"
      stroke="#5C3414"
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />

    {/* Festive harness & gold collar */}
    <path d="M 48 31 Q 54 39 50 48" stroke="#D97706" strokeWidth="3.5" fill="none" />
    <circle cx="51" cy="40" r="2.2" fill="#FDE047" />
    <path d="M 22 33 Q 36 42 50 38" stroke="#DC2626" strokeWidth="2.2" fill="none" />

    {/* Hind leg (near side - animated) */}
    <g className="reindeer-back-leg" style={{ animationDelay: delay }}>
      <path d="M 16 44 L 4 64 L -2 67" stroke="#8B5228" strokeWidth="6" strokeLinecap="round" fill="none" />
      <ellipse cx="-3" cy="68" rx="4" ry="2.5" fill="#2A1708" />
    </g>

    {/* Front leg (near side - animated) */}
    <g className="reindeer-front-leg" style={{ animationDelay: delay }}>
      <path d="M 55 44 L 72 58 L 79 53" stroke="#8B5228" strokeWidth="5.5" strokeLinecap="round" fill="none" />
      <ellipse cx="80" cy="53" rx="4" ry="2.5" fill="#2A1708" />
    </g>
  </g>
);

export const SantaSleighSkyFlight: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute top-3 sm:top-5 left-0 z-10 santa-sleigh-flight"
  >
    <div className="relative flex items-center sleigh-bounce">
      {/* Golden Stardust Magic Trail */}
      <div className="w-20 sm:w-28 h-2.5 rounded-full bg-linear-to-r from-transparent via-amber-300/70 to-amber-200/95 blur-[2px] -mr-6" />

      <svg
        viewBox="0 0 640 160"
        className="w-56 sm:w-80 md:w-96 h-auto drop-shadow-[0_10px_22px_rgba(251,191,36,0.38)] overflow-visible"
      >
        {/* Reins linking Santa's hand to all 3 reindeer */}
        <path
          d="M 155 72 Q 250 96 362 72 M 155 72 Q 305 104 446 66 M 155 72 Q 375 112 536 58"
          stroke="#EF4444"
          strokeWidth="2"
          fill="none"
          opacity="0.92"
        />

        {/* 3-Reindeer Galloping Team (staggered elevation & leg cycles) */}
        <SvgGallopingReindeer x={286} y={48} scale={0.86} delay="0s" />
        <SvgGallopingReindeer x={372} y={40} scale={0.9} delay="0.18s" />
        <SvgGallopingReindeer x={462} y={30} scale={0.96} delay="0.34s" isRudolph />

        {/* Gift Sack inside Sleigh */}
        <g transform="translate(52, 42)">
          <ellipse cx="26" cy="36" rx="22" ry="18" fill="#78350F" />
          <rect x="8" y="10" width="16" height="16" rx="3" fill="#10B981" transform="rotate(-12 16 18)" />
          <rect x="13" y="10" width="5" height="16" fill="#FDE047" transform="rotate(-12 16 18)" />
          <rect x="24" y="6" width="16" height="16" rx="3" fill="#F59E0B" transform="rotate(10 32 14)" />
          <rect x="29" y="6" width="4" height="16" fill="#DC2626" transform="rotate(10 32 14)" />
        </g>

        {/* Jolly Santa Claus sitting in Sleigh */}
        <g transform="translate(96, 36)">
          {/* Coat torso */}
          <path d="M 10 42 C 12 24, 38 22, 42 42 Z" fill="#DC2626" />
          {/* Reaching arm holding reins */}
          <path d="M 32 28 L 56 36" stroke="#DC2626" strokeWidth="9" strokeLinecap="round" />
          <circle cx="58" cy="36" r="4.5" fill="#FFFFFF" />
          {/* Head */}
          <circle cx="26" cy="18" r="10.5" fill="#FCD5B5" />
          {/* Full white beard & mustache */}
          <path d="M 15 19 C 15 35, 37 35, 37 19 C 31 23, 21 23, 15 19 Z" fill="#FFFFFF" />
          <circle cx="27" cy="17" r="2.2" fill="#F87171" />
          {/* Eyes */}
          <circle cx="29" cy="14" r="1.4" fill="#1E293B" />
          {/* Red hat & pom-pom */}
          <path d="M 14 14 C 14 2, 34 0, 38 11 L 13 13 Z" fill="#DC2626" />
          <rect x="13" y="10" width="24" height="5" rx="2.5" fill="#FFFFFF" />
          <circle cx="10" cy="8" r="4" fill="#FFFFFF" />
        </g>

        {/* Crimson & Gold Sleigh */}
        <g transform="translate(24, 52)">
          {/* Sleigh runners */}
          <path
            d="M 12 68 L 132 68 C 148 68, 156 56, 150 48"
            stroke="#FBBF24"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M 36 54 L 32 68 M 106 54 L 110 68" stroke="#F59E0B" strokeWidth="4" />
          {/* Sleigh body */}
          <path
            d="M 16 20 C 12 42, 24 58, 56 58 L 116 58 C 130 58, 136 44, 128 34 L 94 34 C 84 44, 62 42, 46 20 Z"
            fill="#C51D3A"
            stroke="#FDE047"
            strokeWidth="3"
          />
          {/* Gold decorative scroll */}
          <path d="M 38 46 Q 68 54 114 46" stroke="#FDE047" strokeWidth="2.5" fill="none" />
        </g>
      </svg>
    </div>
  </div>
);

export const SeasonalSkyBackdrop: React.FC<{
  phase: SeasonalThemePhase;
  variant?: 'hero' | 'auth' | 'packages';
}> = ({ phase, variant = 'hero' }) => {
  if (phase === 'normal') return null;

  if (phase === 'christmas') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden z-0"
      >
        <WinterVideoCanvasBackdrop phase="christmas" variant={variant} />
        <FestiveGarlandStrip phase="christmas" />
        {(variant === 'hero' || variant === 'auth') && <SantaSleighSkyFlight />}

        {/* Corner 4K Christmas Tree Cutout */}
        {variant !== 'packages' && (
          <div className="hidden lg:block absolute bottom-0 right-4 z-0 opacity-90 pointer-events-none">
            <CleanSeasonalPhoto
              src={SEASONAL_ASSETS.christmasTree}
              alt="Christmas Tree"
              upscaleTargetWidth={560}
              className="w-48 xl:w-56 h-auto object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
            />
          </div>
        )}
      </div>
    );
  }

  // New Year 2027 Phase (Jan 1 - Jan 5 / Jan 10)
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-0"
    >
      <WinterVideoCanvasBackdrop phase="new_year" variant={variant} />
      {Array.from({ length: 12 }).map((_, idx) => (
        <span
          key={idx}
          className="newyear-confetti-piece absolute -top-6 rounded-xs"
          style={{
            left: `${6 + idx * 8}%`,
            width: `${7 + (idx % 3) * 2}px`,
            height: `${10 + (idx % 3) * 3}px`,
            backgroundColor: LIGHT_BULB_COLORS[idx % LIGHT_BULB_COLORS.length],
            animationDuration: `${8.5 + (idx % 4) * 1.1}s`,
            animationDelay: `-${(idx * 1.3) % 7}s`,
          }}
        />
      ))}
    </div>
  );
};

export const SeasonalGreetingBanner: React.FC<{
  phase: SeasonalThemePhase;
  compact?: boolean;
}> = ({ phase, compact = false }) => {
  if (phase === 'normal') return null;

  if (phase === 'christmas') {
    return (
      <div
        className={`relative z-20 overflow-hidden rounded-3xl border border-amber-300/45 bg-linear-to-r from-[#7F1D1D]/95 via-[#092B63]/95 to-[#065F46]/95 backdrop-blur-md text-white shadow-xl ${
          compact ? 'px-4 py-3' : 'px-4 sm:px-6 py-3.5 sm:py-4'
        }`}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl bg-white/10 border border-white/20 p-1 flex items-center justify-center overflow-hidden santa-hover-bob">
              <CleanSeasonalPhoto
                src={SEASONAL_ASSETS.santaGiftBag}
                alt="Santa Gift Banner"
                upscaleTargetWidth={360}
                className="w-full h-full object-contain drop-shadow-md"
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                Merry Christmas 2026 · EPS Sri Lanka
              </div>
              <div className="text-xs sm:text-sm font-black text-white leading-snug">
                සුභ නත්තලක් වේවා! නත්තල් අසිරිය සමඟ විශේෂ වට්ටම් සහ නොමිලේ ඉගෙනුම් අවස්ථා ලබාගන්න
              </div>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <CleanSeasonalPhoto
              src={SEASONAL_ASSETS.christmasTree}
              alt="Christmas Tree"
              upscaleTargetWidth={240}
              className="w-12 h-12 object-contain drop-shadow-md"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative z-20 rounded-3xl border border-amber-300/60 bg-linear-to-r from-[#092B63]/95 via-[#164B9B]/95 to-[#92400E]/95 backdrop-blur-md text-white shadow-xl ${
        compact ? 'px-4 py-3 text-xs' : 'px-5 sm:px-6 py-3.5 text-xs sm:text-sm'
      } flex flex-wrap items-center justify-between gap-2`}
    >
      <div className="flex items-center gap-2.5 font-black">
        <span className="text-xl leading-none" aria-hidden="true">
          🎆
        </span>
        <span>
          සුභ නව වසරක් වේවා! (Happy New Year 2027) — නව වසරේ ඔබේ කොරියානු සිහිනය ජයගන්න!
        </span>
      </div>
      <span className="text-[11px] font-black text-amber-300 whitespace-nowrap">
        Welcome 2027
      </span>
    </div>
  );
};

/**
 * Card-contained festive Santa / New Year header strictly inside card boundaries
 * so nothing overhangs or crosses card lines or adjacent grid columns.
 */
export const SantaHoldingPremiumPresenter: React.FC<{
  phase: SeasonalThemePhase;
}> = ({ phase }) => {
  if (phase === 'normal') return null;

  if (phase === 'christmas') {
    return (
      <div className="pointer-events-none select-none mb-3 rounded-xl bg-linear-to-r from-[#991B1B] via-[#C51D3A] to-[#7F1D1D] border border-amber-300/50 px-3 py-2 flex items-center justify-between gap-2 overflow-hidden shadow-inner">
        <div className="min-w-0">
          <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
            Christmas Special
          </div>
          <div className="text-[11px] sm:text-xs font-black text-white leading-tight">
            නත්තල් සීයාගෙන් Premium තෑග්ග!
          </div>
        </div>
        <svg
          viewBox="0 0 64 56"
          className="w-11 h-10 shrink-0 drop-shadow-sm santa-hover-bob"
          aria-hidden="true"
        >
          {/* Coat shoulders */}
          <path d="M 10 56 C 12 40, 52 40, 54 56 Z" fill="#DC2626" />
          {/* Beard */}
          <path d="M 18 28 C 18 48, 46 48, 46 28 Z" fill="#FFFFFF" />
          {/* Face */}
          <circle cx="32" cy="24" r="11" fill="#FCD5B5" />
          {/* Rosy cheeks & nose */}
          <circle cx="26" cy="26" r="2.2" fill="#FDA4AF" />
          <circle cx="38" cy="26" r="2.2" fill="#FDA4AF" />
          <circle cx="32" cy="25" r="2.4" fill="#EF4444" />
          {/* Eyes */}
          <circle cx="28" cy="22" r="1.4" fill="#1E293B" />
          <circle cx="36" cy="22" r="1.4" fill="#1E293B" />
          {/* Hat */}
          <path d="M 18 18 C 20 4, 42 4, 46 18 Z" fill="#DC2626" />
          <rect x="17" y="15" width="30" height="5" rx="2.5" fill="#FFFFFF" />
          <circle cx="48" cy="12" r="4" fill="#FFFFFF" />
        </svg>
      </div>
    );
  }

  // New Year 2027 (Jan 1 - Jan 10)
  return (
    <div className="pointer-events-none select-none flex items-center justify-center mb-3 relative z-20">
      <div className="w-full text-center bg-linear-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 px-3 py-1.5 rounded-xl shadow-sm border border-white/60 text-[11px] font-black tracking-wide">
        🎆 2027 නව වසරේ විශේෂ Premium Discount!
      </div>
    </div>
  );
};
