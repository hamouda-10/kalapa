import React, { useEffect, useRef } from 'react';
import { ShoppingBag, Store } from 'lucide-react';
import {
  ASSETS,
  CALLOUTS,
  CHUNKS,
  COLORS,
  FLAVOURS,
  formatEgp,
  proxyImg,
} from '../data/kalapaData';
import { useStore } from '../context/StoreContext';
import { HeroVideoPipeline } from '../engine/heroVideoPipeline';
import { JarSceneEngine } from '../engine/jarScene';
import {
  clamp,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  easeOutQuart,
  getCarouselJarPose,
  getHeroJarPose,
  getOrbitJarPose,
  getViewportMetrics,
  lerp,
  mixHex,
  seg,
} from '../engine/mathUtils';
import { PixelDissolve } from '../engine/pixelDissolve';

export interface StageController {
  jumpTo: (targetT: number, targetHeroP?: number) => void;
}

interface KalapaStageProps {
  controllerRef: React.MutableRefObject<StageController | null>;
}

const SEG_DURATIONS: Record<number, number> = {
  0: 1.2, // 0 -> 1
  1: 1.8, // 1 -> 2
  2: 1.6, // 2 -> 3
  3: 0.75,
  4: 0.75,
  5: 0.75,
  6: 0.75,
  7: 0.75,
  8: 2.0, // 8 -> 9
};

function getSegmentDuration(fromT: number, toT: number, reducedMotion: boolean): number {
  if (reducedMotion) return 0.25;
  const segIndex = toT > fromT ? Math.floor(fromT) : Math.max(0, Math.ceil(fromT) - 1);
  return SEG_DURATIONS[clamp(segIndex, 0, 8)] ?? 0.75;
}

function applyReveal(
  el: HTMLElement | null,
  p: number,
  dy: number,
  blur: number,
  uScale: number,
  extraTransform = ''
): void {
  if (!el) return;
  const e = easeOutCubic(p);
  el.style.opacity = String(e);
  const y = (1 - e) * dy * uScale;
  const baseT = extraTransform ? `${extraTransform} ` : '';
  el.style.transform = `${baseT}translate3d(0, ${y.toFixed(2)}px, 0)`;
  if (blur > 0) {
    const b = (1 - e) * blur;
    el.style.filter = b > 0.08 ? `blur(${b.toFixed(2)}px)` : 'none';
  } else {
    el.style.filter = 'none';
  }
}

export const KalapaStage: React.FC<KalapaStageProps> = ({ controllerRef }) => {
  const {
    lang,
    toggleLang,
    cartCount,
    addToCart,
    setShopOpen,
    setCartOpen,
    setMenuOpen,
    isOverlayOpen,
  } = useStore();

  // Keep reactive refs for animation loop without re-initializing WebGL/Video
  const langRef = useRef(lang);
  langRef.current = lang;
  const overlayOpenRef = useRef(isOverlayOpen);
  overlayOpenRef.current = isOverlayOpen;
  const addToCartRef = useRef(addToCart);
  addToCartRef.current = addToCart;

  // DOM refs for direct 60fps imperative updates
  const bgRef = useRef<HTMLDivElement>(null);
  const heroImgRef = useRef<HTMLImageElement>(null);
  const heroCvRef = useRef<HTMLCanvasElement>(null);
  const storyWrapRef = useRef<HTMLDivElement>(null);
  const storyVidRef = useRef<HTMLVideoElement>(null);
  const dissARef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const orbitBackRef = useRef<HTMLDivElement>(null);
  const orbitSvgRef = useRef<SVGSVGElement>(null);
  const orbitCircleRef = useRef<SVGCircleElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const orbitLayerRef = useRef<HTMLDivElement>(null);
  const orbitTitleRef = useRef<HTMLHeadingElement>(null);
  const orbitSubRef = useRef<HTMLParagraphElement>(null);
  const calloutRefs = useRef<Array<HTMLDivElement | null>>([]);
  const chunksLayerRef = useRef<HTMLDivElement>(null);
  const chunkRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dissBRef = useRef<HTMLCanvasElement>(null);

  const carLayerRef = useRef<HTMLDivElement>(null);
  const carTitleRef = useRef<HTMLHeadingElement>(null);
  const carSubRef = useRef<HTMLParagraphElement>(null);
  const carMetaRef = useRef<HTMLDivElement>(null);
  const carNameRef = useRef<HTMLDivElement>(null);
  const carPriceRef = useRef<HTMLDivElement>(null);
  const carDescRef = useRef<HTMLParagraphElement>(null);
  const carControlsRef = useRef<HTMLDivElement>(null);
  const carPrevBtnRef = useRef<HTMLButtonElement>(null);
  const carNextBtnRef = useRef<HTMLButtonElement>(null);

  const storyUIRef = useRef<HTMLDivElement>(null);
  const storyTextRef = useRef<HTMLDivElement>(null);
  const storyItemRefs = useRef<Array<HTMLElement | null>>([]);

  const navCenterRef = useRef<HTMLDivElement>(null);
  const navBarRef = useRef<HTMLElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);

  // Active carousel flavour index ref for button click
  const activeFlavourIdxRef = useRef(0);

  // Mutable animation state ref
  const animStateRef = useRef({
    heroP: 0,
    heroTarget: 0,
    T: 0,
    Tt: 0,
    lastStepTime: 0,
    lastWheelTime: 0,
    recentPeak: 0,
    queuedDir: 0,
    queuedAt: 0,
    storyInitialized: false,
    storyPlaying: false,
    heroVideoReady: false,
    lastFlavourIndexRendered: -1,
    lastLangRendered: '',
    reducedMotion: false,
  });

  // Carousel arrow click handlers wired to state machine
  const stepCarousel = (delta: -1 | 1) => {
    const st = animStateRef.current;
    if (Math.abs(st.T - st.Tt) > 0.001) return;
    if (st.T < 3 || st.T > 8) return;
    const next = clamp(Math.round(st.T) + delta, 3, 8);
    if (next !== st.Tt) {
      st.Tt = next;
      st.lastStepTime = performance.now();
    }
  };

  useEffect(() => {
    const heroCv = heroCvRef.current;
    const dissACv = dissARef.current;
    const dissBCv = dissBRef.current;
    const glCv = glRef.current;
    if (!heroCv || !dissACv || !dissBCv || !glCv) return;

    const st = animStateRef.current;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    st.reducedMotion = mq.matches;
    const onMqChange = (e: MediaQueryListEvent) => {
      st.reducedMotion = e.matches;
    };
    mq.addEventListener('change', onMqChange);

    const dissA = new PixelDissolve(dissACv);
    const dissB = new PixelDissolve(dissBCv);
    const jarEngine = new JarSceneEngine(glCv);
    const heroPipe = new HeroVideoPipeline(heroCv, () => {
      st.heroVideoReady = true;
      if (heroImgRef.current) {
        heroImgRef.current.style.visibility = 'hidden';
      }
    });

    // Start loading video frames and 3D jars progressively
    heroPipe.start();
    void jarEngine.loadAllJars();

    // Expose jumpTo for menu drawer
    controllerRef.current = {
      jumpTo: (targetT: number, targetHeroP?: number) => {
        const clampedT = clamp(Math.round(targetT), 0, 9);
        st.queuedDir = 0;
        if (clampedT === 0) {
          st.T = 0;
          st.Tt = 0;
          st.heroTarget = targetHeroP ?? 0;
          st.heroP = targetHeroP ?? 0;
        } else {
          st.heroP = 1;
          st.heroTarget = 1;
          // Animate smoothly if adjacent, or snap cleanly close then glide in
          if (Math.abs(st.T - clampedT) <= 1.05) {
            st.Tt = clampedT;
          } else {
            st.T = clampedT;
            st.Tt = clampedT;
          }
        }
        st.lastStepTime = performance.now();
      },
    };

    let metrics = getViewportMetrics(window.innerWidth, window.innerHeight);

    const handleResize = () => {
      metrics = getViewportMetrics(window.innerWidth, window.innerHeight);
      dissA.resize(metrics.vw, metrics.vh);
      dissB.resize(metrics.vw, metrics.vh);
      heroPipe.resize(metrics.vw, metrics.vh, metrics.isMobile);
      jarEngine.resize(metrics.vw, metrics.vh);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    // Step logic with exact cooldowns and 1-deep gesture queueing
    const canStepNow = (now: number) => {
      if (Math.abs(st.T - st.Tt) > 0.0005) return false;
      const inCarousel = st.T >= 3 && st.T <= 8;
      const cooldown = inCarousel ? 1100 : 350;
      return now - st.lastStepTime >= cooldown;
    };

    const executeStep = (dir: number, now: number) => {
      if (dir === 0) return;
      const cur = Math.round(st.T);
      if (dir > 0) {
        if (cur < 9) {
          st.Tt = cur + 1;
          st.lastStepTime = now;
        }
      } else {
        if (cur > 0) {
          st.Tt = cur - 1;
          st.lastStepTime = now;
          if (cur === 1) {
            // Stepping back from T=1 to 0 sets heroTarget to 0.97 so video visibly rewinds
            st.heroTarget = 0.97;
          }
        }
      }
    };

    const triggerOrQueueStep = (dir: number, now: number) => {
      if (canStepNow(now)) {
        st.queuedDir = 0;
        executeStep(dir, now);
      } else {
        st.queuedDir = dir;
        st.queuedAt = now;
      }
    };

    // Wheel input
    const onWheel = (e: WheelEvent) => {
      if (overlayOpenRef.current) return;
      e.preventDefault();

      const now = performance.now();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 40;
      else if (e.deltaMode === 2) dy *= window.innerHeight;
      if (Math.abs(dy) < 0.5) return;

      const dir = dy > 0 ? 1 : -1;

      // Hero scrub mode
      if (st.T === 0 && st.Tt === 0) {
        st.heroTarget = clamp(st.heroTarget + dy / 2400, 0, 1);
        st.lastWheelTime = now;
        st.recentPeak = Math.max(st.recentPeak * 0.9, Math.abs(dy));

        if (st.heroTarget >= 1 && st.heroP > 0.985 && dir > 0) {
          st.Tt = 1;
          st.lastStepTime = now;
          st.queuedDir = 0;
        }
        return;
      }

      // Stepped states gesture detection
      const gap = now - st.lastWheelTime;
      const absD = Math.abs(dy);
      const isIdleGap = gap >= 180;
      const isSpike = absD > Math.max(14, 1.8 * st.recentPeak);
      const isSustained = absD > 8 && now - st.lastStepTime >= 1500;

      st.lastWheelTime = now;
      st.recentPeak = Math.max(st.recentPeak * 0.9, absD);

      if (isIdleGap || isSpike || isSustained) {
        triggerOrQueueStep(dir, now);
      }
    };

    // Touch input
    let touchLastY = 0;
    let touchAccum = 0;
    let touchSteppedThisGesture = false;

    const onTouchStart = (e: TouchEvent) => {
      if (overlayOpenRef.current) return;
      if (e.touches.length !== 1) return;
      touchLastY = e.touches[0].clientY;
      touchAccum = 0;
      touchSteppedThisGesture = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (overlayOpenRef.current) return;
      if (e.touches.length !== 1) return;
      e.preventDefault();

      const y = e.touches[0].clientY;
      const delta = touchLastY - y; // swipe up -> positive (forward)
      touchLastY = y;
      const now = performance.now();

      if (st.T === 0 && st.Tt === 0) {
        st.heroTarget = clamp(st.heroTarget + (delta * 2.4) / 2400, 0, 1);
        if (st.heroTarget >= 1 && st.heroP > 0.985 && delta > 0) {
          st.Tt = 1;
          st.lastStepTime = now;
          touchSteppedThisGesture = true;
        }
        return;
      }

      if (touchSteppedThisGesture) return;
      touchAccum += delta;
      if (Math.abs(touchAccum) >= 70) {
        touchSteppedThisGesture = true;
        triggerOrQueueStep(touchAccum > 0 ? 1 : -1, now);
      }
    };

    // Keyboard input
    const onKeyDown = (e: KeyboardEvent) => {
      if (overlayOpenRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      let dir = 0;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        dir = 1;
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        dir = -1;
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        // Allow left/right arrows in carousel
        if (st.T >= 3 && st.T <= 8) {
          e.preventDefault();
          const isRtl = langRef.current === 'ar';
          const stepDir =
            e.key === 'ArrowRight' ? (isRtl ? -1 : 1) : isRtl ? 1 : -1;
          triggerOrQueueStep(stepDir, performance.now());
        }
        return;
      } else {
        return;
      }

      e.preventDefault();
      const now = performance.now();

      if (st.T === 0 && st.Tt === 0) {
        if (dir > 0 && st.heroTarget >= 0.99 && st.heroP > 0.985) {
          st.Tt = 1;
          st.lastStepTime = now;
        } else {
          st.heroTarget = clamp(st.heroTarget + dir * 0.16, 0, 1);
        }
      } else {
        triggerOrQueueStep(dir, now);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    // Pre-apply chunk sheet crop styles once
    const chunkSheetUrl = proxyImg(ASSETS.chunkSheet, 2048);

    // Main RAF loop
    let rafId = 0;
    let prevTime = performance.now();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - prevTime) / 1000, 0.1);
      prevTime = now;
      const tSec = now * 0.001;

      // 1. Ease heroP toward heroTarget
      st.heroP += (st.heroTarget - st.heroP) * (1 - Math.exp(-7 * dt));
      if (Math.abs(st.heroTarget - st.heroP) < 0.0002) {
        st.heroP = st.heroTarget;
      }

      // 2. Advance T toward Tt (never crossing integer boundary in one frame)
      if (st.T !== st.Tt) {
        const dir = st.Tt > st.T ? 1 : -1;
        const dur = getSegmentDuration(st.T, st.Tt, st.reducedMotion);
        const speed = 1 / Math.max(0.05, dur);
        const nextBoundary =
          dir > 0
            ? Math.min(st.Tt, Math.floor(st.T + 1e-6) + 1)
            : Math.max(st.Tt, Math.ceil(st.T - 1e-6) - 1);
        const nextT = st.T + dir * speed * dt;
        if ((dir > 0 && nextT >= nextBoundary) || (dir < 0 && nextT <= nextBoundary)) {
          st.T = nextBoundary;
        } else {
          st.T = nextT;
        }
      }

      // 3. Drain queued gesture if allowed and within 1.6s
      if (st.queuedDir !== 0) {
        if (now - st.queuedAt > 1600) {
          st.queuedDir = 0;
        } else if (canStepNow(now)) {
          const qd = st.queuedDir;
          st.queuedDir = 0;
          executeStep(qd, now);
        }
      }

      const T = st.T;
      const heroP = st.heroP;
      const { vw, vh, u, uM, isMobile } = metrics;
      const uScale = Math.max(u, 0.6);
      const curLang = langRef.current;

      // 4. Stage background colour (#bg)
      if (bgRef.current) {
        let bgCol: string = COLORS.hero;
        if (T > 8.45) {
          bgCol = COLORS.story;
        } else if (T > 2.35) {
          bgCol = COLORS.dark;
        } else if (T > 1) {
          bgCol = mixHex(COLORS.white, COLORS.orbit, easeOutCubic(seg(T, 1, 1.15)));
        } else if (T > 0.45) {
          bgCol = COLORS.white;
        }
        bgRef.current.style.backgroundColor = bgCol;
      }

      // 5. Hero poster & video canvas (visible only while T < 0.45)
      const heroVisible = T < 0.45;
      if (heroImgRef.current) {
        heroImgRef.current.style.visibility =
          heroVisible && !st.heroVideoReady ? 'visible' : 'hidden';
      }
      if (heroCvRef.current) {
        heroCvRef.current.style.visibility = heroVisible ? 'visible' : 'hidden';
      }
      if (heroVisible) {
        heroPipe.render(heroP, st.heroTarget, T > 0);
      }

      // 6. Poses for dissolves and overlays
      const heroPose = getHeroJarPose(vw, vh, isMobile, jarEngine.getHeroAspect());
      const orbitPose = getOrbitJarPose(metrics);
      const carPose = getCarouselJarPose(metrics);

      // 7. Dissolve A (under 3D jars): White (0..0.45) or Dark (2..2.35)
      if (T > 0 && T <= 0.45) {
        const p = easeInOutCubic(seg(T, 0, 0.45));
        dissA.render(p, COLORS.white, heroPose.x, heroPose.y, st.reducedMotion);
      } else if (T > 2 && T <= 2.35) {
        const p = easeInOutCubic(seg(T, 2, 2.35));
        dissA.render(p, COLORS.dark, orbitPose.x, orbitPose.y, st.reducedMotion);
      } else {
        dissA.render(0, COLORS.white, heroPose.x, heroPose.y, st.reducedMotion);
      }

      // 8. Dissolve B (over 3D jars): Cream (8..8.45)
      if (T > 8 && T <= 8.45) {
        const p = easeInOutCubic(seg(T, 8, 8.45));
        dissB.render(p, COLORS.story, carPose.x, carPose.y, st.reducedMotion);
      } else {
        dissB.render(0, COLORS.story, carPose.x, carPose.y, st.reducedMotion);
      }

      // 9. Update 3D jars WebGL canvas
      jarEngine.update(T, metrics);

      // 10. Orbit layer (1 < T < 2.35)
      const orbitActive = T > 1 && T < 2.35;
      const orbitFadeOut = 1 - seg(T, 2, 2.2);

      if (orbitBackRef.current && orbitLayerRef.current && chunksLayerRef.current) {
        if (!orbitActive || orbitFadeOut <= 0.001) {
          orbitBackRef.current.style.visibility = 'hidden';
          orbitLayerRef.current.style.visibility = 'hidden';
          chunksLayerRef.current.style.visibility = 'hidden';
        } else {
          orbitBackRef.current.style.visibility = 'visible';
          orbitLayerRef.current.style.visibility = 'visible';
          chunksLayerRef.current.style.visibility = 'visible';

          const ringR = orbitPose.h * (isMobile ? 0.66 : 0.64);
          const svgSize = Math.round(2 * ringR + 4);

          if (orbitSvgRef.current && orbitCircleRef.current) {
            orbitSvgRef.current.style.position = 'absolute';
            orbitSvgRef.current.style.left = `${orbitPose.x}px`;
            orbitSvgRef.current.style.top = `${orbitPose.y}px`;
            orbitSvgRef.current.style.width = `${svgSize}px`;
            orbitSvgRef.current.style.height = `${svgSize}px`;
            orbitSvgRef.current.style.transform = 'translate(-50%, -50%)';
            orbitSvgRef.current.setAttribute('viewBox', `0 0 ${svgSize} ${svgSize}`);
            orbitCircleRef.current.setAttribute('cx', String(svgSize / 2));
            orbitCircleRef.current.setAttribute('cy', String(svgSize / 2));
            orbitCircleRef.current.setAttribute('r', String(ringR));
            const ringOp = easeOutCubic(seg(T, 1.1, 1.4)) * orbitFadeOut;
            orbitSvgRef.current.style.opacity = String(ringOp);
          }

          // Orbit title & subtitle
          const titleTop = isMobile
            ? orbitPose.y + ringR + 0.78 * ringR
            : orbitPose.y + ringR + 58 * u;
          const clampedTitleTop = Math.min(titleTop, vh - (isMobile ? 102 : 112 * u));

          if (orbitTitleRef.current) {
            orbitTitleRef.current.style.top = `${clampedTitleTop}px`;
            const tp = seg(T, 1.05, 1.5);
            const e = easeOutCubic(tp);
            orbitTitleRef.current.style.opacity = String(e * orbitFadeOut);
            const blur = (1 - e) * 10;
            orbitTitleRef.current.style.filter = blur > 0.08 ? `blur(${blur.toFixed(2)}px)` : 'none';
          }

          if (orbitSubRef.current && orbitTitleRef.current) {
            const titleH = orbitTitleRef.current.offsetHeight || 40;
            orbitSubRef.current.style.top = `${clampedTitleTop + titleH + 10 * uScale}px`;
            const sp = seg(T, 1.12, 1.55);
            const e = easeOutCubic(sp);
            orbitSubRef.current.style.opacity = String(e * orbitFadeOut);
            const blur = (1 - e) * 8;
            orbitSubRef.current.style.filter = blur > 0.08 ? `blur(${blur.toFixed(2)}px)` : 'none';
          }

          // Orbit 5 callouts
          for (let i = 0; i < CALLOUTS.length; i++) {
            const el = calloutRefs.current[i];
            if (!el) continue;
            const c = CALLOUTS[i];
            const [rx, ry] = isMobile ? c.mobilePos : c.desktopPos;
            const cx = orbitPose.x + rx * ringR;
            const cy = orbitPose.y + ry * ringR;

            const cp = seg(T, 1.22 + 0.12 * i, 1.48 + 0.12 * i);
            const e = easeOutCubic(cp);
            el.style.opacity = String(e * orbitFadeOut);
            const blur = (1 - e) * 6;
            el.style.filter = blur > 0.08 ? `blur(${blur.toFixed(2)}px)` : 'none';

            if (isMobile) {
              const halfW = (el.offsetWidth || 120) * 0.5;
              const safeX = clamp(cx, 8 + halfW, vw - 8 - halfW);
              const safeY = clamp(cy, 72, vh - 120);
              el.style.left = `${safeX}px`;
              el.style.top = `${safeY}px`;
              el.style.transform = 'translate(-50%, -50%)';
              el.style.fontSize = `${Math.max(14, 15 * uM)}px`;
            } else {
              el.style.left = `${cx}px`;
              el.style.top = `${cy}px`;
              // Dot faces the jar: if dotAfter (left of jar), anchor right edge at cx
              el.style.transform = c.dotAfter
                ? 'translate(-100%, -50%)'
                : 'translate(0%, -50%)';
              el.style.fontSize = `max(16px, calc(24 * var(--u)))`;
            }
          }

          // 5 Coconut chunks pop-in + continuous idle bob
          const dispW = isMobile ? 54 * uM : 78 * u;
          for (let i = 0; i < CHUNKS.length; i++) {
            const el = chunkRefs.current[i];
            if (!el) continue;
            const ch = CHUNKS[i];
            const [sx, sy, sw, sh] = ch.crop;
            const dispH = dispW * (sh / sw);
            const scaleBg = dispW / sw;

            el.style.width = `${dispW}px`;
            el.style.height = `${dispH}px`;
            el.style.backgroundImage = `url("${chunkSheetUrl}")`;
            el.style.backgroundSize = `${2048 * scaleBg}px ${2048 * scaleBg}px`;
            el.style.backgroundPosition = `${-sx * scaleBg}px ${-sy * scaleBg}px`;

            const px = orbitPose.x + ch.pos[0] * ringR;
            const py = orbitPose.y + ch.pos[1] * ringR;
            const p = seg(T, 1.12 + 0.05 * i, 1.35 + 0.05 * i);
            const sc = lerp(0.6, 1, easeOutBack(p, 1.6));
            const op = easeOutCubic(p) * orbitFadeOut;
            const bobY = st.reducedMotion ? 0 : Math.sin(2.1 * tSec + 1.7 * i) * 4 * uScale;
            const rot = ch.rot + (st.reducedMotion ? 0 : Math.sin(1.6 * tSec + i) * 4);

            el.style.left = `${px}px`;
            el.style.top = `${py}px`;
            el.style.opacity = String(op);
            el.style.transform = `translate(-50%, -50%) translate3d(0, ${bobY.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
          }
        }
      }

      // 11. Carousel UI & Glow (2.3 < T < 8.5)
      const carActive = T > 2.3 && T < 8.5;
      if (carLayerRef.current && glowRef.current) {
        if (!carActive) {
          carLayerRef.current.style.visibility = 'hidden';
          glowRef.current.style.visibility = 'hidden';
          glowRef.current.style.opacity = '0';
        } else {
          carLayerRef.current.style.visibility = 'visible';
          glowRef.current.style.visibility = 'visible';

          const k = T >= 3 ? Math.min(Math.floor(T - 3), 4) : 0;
          const frac = T >= 8 ? 0 : T >= 3 ? T - 3 - k : 0;
          const pos = T >= 8 ? 5 : T >= 3 ? k + easeOutQuart(frac) : 0;
          const fadeOut = 1 - seg(T, 8, 8.25);

          // Glow pool under centre jar
          const glowOp = seg(T, 2.5, 3) * (1 - seg(T, 8, 8.3));
          const f0 = FLAVOURS[clamp(Math.floor(pos), 0, 5)];
          const f1 = FLAVOURS[clamp(Math.ceil(pos), 0, 5)];
          const glowCol = mixHex(f0.glow, f1.glow, pos - Math.floor(pos));
          glowRef.current.style.left = `${carPose.x}px`;
          glowRef.current.style.top = `${carPose.y + 0.47 * carPose.h}px`;
          glowRef.current.style.width = `${1.25 * carPose.h}px`;
          glowRef.current.style.height = `${0.3 * carPose.h}px`;
          glowRef.current.style.background = `radial-gradient(closest-side, ${glowCol}, transparent)`;
          glowRef.current.style.opacity = String(glowOp);

          // Layout positions
          const titleTop = (isMobile ? 0.08 : 0.075) * vh;
          if (carTitleRef.current) {
            carTitleRef.current.style.top = `${titleTop}px`;
            applyReveal(
              carTitleRef.current,
              seg(T, 2.55, 2.95) * fadeOut,
              14,
              6,
              uScale,
              'translateX(-50%)'
            );
          }

          if (carSubRef.current && carTitleRef.current) {
            const th = carTitleRef.current.offsetHeight || 42;
            carSubRef.current.style.top = `${titleTop + th + 12 * uScale}px`;
            applyReveal(
              carSubRef.current,
              seg(T, 2.6, 3) * fadeOut,
              14,
              0,
              uScale,
              'translateX(-50%)'
            );
          }

          // Active flavour text swap
          const roundIdx = clamp(Math.round(pos), 0, 5);
          activeFlavourIdxRef.current = roundIdx;
          const activeFlav = FLAVOURS[roundIdx];

          if (
            st.lastFlavourIndexRendered !== roundIdx ||
            st.lastLangRendered !== curLang
          ) {
            st.lastFlavourIndexRendered = roundIdx;
            st.lastLangRendered = curLang;
            if (carNameRef.current) {
              carNameRef.current.textContent =
                curLang === 'ar' ? activeFlav.nameAr : activeFlav.nameEn;
              carNameRef.current.style.color = activeFlav.ink;
            }
            if (carPriceRef.current) {
              carPriceRef.current.textContent =
                curLang === 'ar'
                  ? `${formatEgp(activeFlav.priceEgp, 'ar')} · ٢٥٠ جم`
                  : `${formatEgp(activeFlav.priceEgp, 'en')} · 250g`;
            }
            if (carDescRef.current) {
              carDescRef.current.textContent =
                curLang === 'ar' ? activeFlav.descAr : activeFlav.descEn;
            }
          }

          const jarBottom = carPose.y + carPose.h * 0.5;
          const nameTop = jarBottom + (isMobile ? 34 : 46) * Math.max(u, 0.55);
          const metaOp =
            seg(T, 2.65, 3) * fadeOut * (1 - Math.sin(Math.PI * frac));

          if (carMetaRef.current) {
            carMetaRef.current.style.top = `${Math.min(nameTop, vh - 178)}px`;
            carMetaRef.current.style.opacity = String(clamp(metaOp, 0, 1));
            carMetaRef.current.style.transform = `translateX(-50%) translate3d(0, ${((1 - clamp(metaOp, 0, 1)) * 10).toFixed(2)}px, 0)`;
          }

          if (carControlsRef.current && carMetaRef.current) {
            const metaH = carMetaRef.current.offsetHeight || 96;
            const ctrlTop = Math.min(
              Math.min(nameTop, vh - 178) + metaH + 22 * uScale,
              vh - 64
            );
            carControlsRef.current.style.top = `${ctrlTop}px`;
            applyReveal(
              carControlsRef.current,
              seg(T, 2.7, 3.05) * fadeOut,
              14,
              0,
              uScale,
              'translateX(-50%)'
            );
            const interactive = T >= 3 && T <= 8;
            carControlsRef.current.style.pointerEvents = interactive ? 'auto' : 'none';
            if (carPrevBtnRef.current) carPrevBtnRef.current.disabled = roundIdx <= 0;
            if (carNextBtnRef.current) carNextBtnRef.current.disabled = roundIdx >= 5;
          }
        }
      }

      // 12. Story layer (T > 8.4)
      const storyActive = T > 8.4;
      if (storyWrapRef.current && storyUIRef.current && storyVidRef.current) {
        if (!storyActive) {
          storyWrapRef.current.style.visibility = 'hidden';
          storyUIRef.current.style.visibility = 'hidden';
          if (st.storyPlaying) {
            storyVidRef.current.pause();
            st.storyPlaying = false;
          }
        } else {
          storyWrapRef.current.style.visibility = 'visible';
          storyUIRef.current.style.visibility = 'visible';

          if (!st.storyInitialized) {
            st.storyInitialized = true;
            storyVidRef.current.poster = proxyImg(ASSETS.storyPoster, 1920);
            storyVidRef.current.src = ASSETS.storyVideo;
            storyVidRef.current.load();
          }
          if (!st.storyPlaying) {
            st.storyPlaying = true;
            storyVidRef.current.play().catch(() => {});
          }

          // Mobile vs desktop video box
          if (isMobile) {
            storyWrapRef.current.style.height = '54%';
            storyWrapRef.current.style.bottom = 'auto';
          } else {
            storyWrapRef.current.style.height = '100%';
            storyWrapRef.current.style.bottom = '0';
          }

          storyWrapRef.current.style.opacity = String(
            easeOutCubic(seg(T, 8.45, 8.7))
          );

          // Story text layout & sequential reveal
          if (storyTextRef.current) {
            if (isMobile) {
              storyTextRef.current.style.left = '7vw';
              storyTextRef.current.style.right = '7vw';
              storyTextRef.current.style.top = '56%';
              storyTextRef.current.style.width = 'auto';
            } else {
              storyTextRef.current.style.left = '55.5%';
              storyTextRef.current.style.right = 'auto';
              storyTextRef.current.style.top = '22%';
              storyTextRef.current.style.width = 'min(40vw, calc(520 * var(--u)))';
            }
          }

          // Item 0: Title (8.55..8.8, dy 0, blur 10)
          applyReveal(
            storyItemRefs.current[0],
            seg(T, 8.55, 8.8),
            0,
            10,
            uScale
          );

          // Following elements i=1..7 (subtitle, paragraph, rule, stat1, stat2, stat3, pill)
          for (let idx = 1; idx <= 7; idx++) {
            const i = idx - 1;
            const p = seg(T, 8.6 + 0.035 * i, 8.8 + 0.03 * i);
            applyReveal(storyItemRefs.current[idx], p, 16, 0, uScale);
          }
        }
      }

      // 13. Nav & Hint
      const isDarkStage = T > 2.35 && T <= 8.45;
      if (navBarRef.current) {
        navBarRef.current.style.color = isDarkStage ? COLORS.cream : COLORS.ink;
      }
      if (navCenterRef.current) {
        const navOp = 1 - seg(T, 0, 0.3);
        navCenterRef.current.style.opacity = String(navOp);
        navCenterRef.current.style.pointerEvents = navOp > 0.05 ? 'auto' : 'none';
      }

      if (hintRef.current) {
        const hintOp = T > 0 ? 0 : 0.6 * (1 - seg(heroP, 0, 0.06));
        hintRef.current.style.opacity = String(hintOp);
        hintRef.current.style.visibility = hintOp > 0.01 ? 'visible' : 'hidden';
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      mq.removeEventListener('change', onMqChange);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKeyDown);
      heroPipe.dispose();
      jarEngine.dispose();
      controllerRef.current = null;
    };
  }, [controllerRef]);

  const isAr = lang === 'ar';

  return (
    <div id="stage">
      {/* Layer 1: #bg */}
      <div id="bg" ref={bgRef} className="stage-layer" />

      {/* Layer 2: #heroImg (K1 poster until frame 0 cached) */}
      <img
        id="heroImg"
        ref={heroImgRef}
        src={proxyImg(ASSETS.heroPosterK1, 1920)}
        alt={isAr ? 'جوزة هند طازجة كالابا' : 'KALAPA whole coconut'}
        referrerPolicy="no-referrer"
        className="stage-layer"
      />

      {/* Layer 3: #heroCv */}
      <canvas id="heroCv" ref={heroCvRef} className="stage-layer" />

      {/* Layer 4: #story + #storyVid */}
      <div id="story" ref={storyWrapRef} className="stage-layer">
        <video
          id="storyVid"
          ref={storyVidRef}
          muted
          loop
          playsInline
          crossOrigin="anonymous"
        />
      </div>

      {/* Layer 5: #dissA (under 3D jars: white & dark dissolves) */}
      <canvas id="dissA" ref={dissARef} className="stage-layer" />

      {/* Layer 6: #glow (coloured glow pool under centre carousel jar) */}
      <div id="glow" ref={glowRef} />

      {/* Layer 7: #orbitBack (SVG dotted ring) */}
      <div id="orbitBack" ref={orbitBackRef} className="stage-layer">
        <svg ref={orbitSvgRef} aria-hidden="true">
          <circle
            ref={orbitCircleRef}
            fill="none"
            stroke="#51372B"
            strokeOpacity="0.38"
            strokeWidth="1.3"
            strokeDasharray="1.2 6.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Layer 8: #gl (Three.js 3D jars canvas) */}
      <canvas id="gl" ref={glRef} className="stage-layer" />

      {/* Layer 9: #orbit (Orbit title, subtitle, and 5 callouts) */}
      <div id="orbit" ref={orbitLayerRef} className="stage-layer" dir="ltr">
        <h2
          ref={orbitTitleRef}
          dir={isAr ? 'rtl' : 'ltr'}
          className={isAr ? 'font-ruqaa font-bold' : 'font-serif-en font-medium'}
          style={{
            position: 'absolute',
            left: '50%',
            transform: 'translateX(-50%)',
            whiteSpace: 'nowrap',
            margin: 0,
            lineHeight: 1.08,
            color: COLORS.ink,
            fontSize: isAr
              ? 'max(26px, calc(46 * var(--u)))'
              : 'max(20px, calc(36 * var(--u)))',
          }}
        >
          {isAr ? 'كايا جوز الهند الحرفي' : 'COCONUT KAYA'}
        </h2>
        <p
          ref={orbitSubRef}
          dir={isAr ? 'rtl' : 'ltr'}
          className={isAr ? 'font-ruqaa' : 'font-script-en'}
          style={{
            position: 'absolute',
            left: '50%',
            transform: 'translateX(-50%)',
            whiteSpace: 'nowrap',
            margin: 0,
            color: COLORS.ink,
            fontSize: isAr
              ? 'max(18px, calc(28 * var(--u)))'
              : 'max(17px, calc(30 * var(--u)))',
          }}
        >
          {isAr ? 'يُقلّب على نار هادئة أربع ساعات' : 'stirred for four slow hours'}
        </p>

        {CALLOUTS.map((c, idx) => (
          <div
            key={c.textEn}
            ref={(el) => {
              calloutRefs.current[idx] = el;
            }}
            className={isAr ? 'font-ruqaa' : 'font-script-en'}
            style={{
              position: 'absolute',
              whiteSpace: 'nowrap',
              color: COLORS.ink,
              display: 'inline-flex',
              alignItems: 'center',
              direction: 'ltr',
            }}
          >
            {!c.dotAfter && <b className="callout-dot" />}
            <span dir={isAr ? 'rtl' : 'ltr'}>
              {isAr ? c.textAr : c.textEn}
            </span>
            {c.dotAfter && <b className="callout-dot" />}
          </div>
        ))}
      </div>

      {/* Layer 10: #chunks (5 bobbing coconut chunks) */}
      <div id="chunks" ref={chunksLayerRef} className="stage-layer">
        {CHUNKS.map((_, i) => (
          <div
            key={i}
            ref={(el) => {
              chunkRefs.current[i] = el;
            }}
            style={{
              position: 'absolute',
              backgroundRepeat: 'no-repeat',
              willChange: 'transform, opacity',
            }}
          />
        ))}
      </div>

      {/* Layer 11: #dissB (over jars: cream exit dissolve) */}
      <canvas id="dissB" ref={dissBRef} className="stage-layer" />

      {/* Layer 12: #car (Carousel text and controls) */}
      <div id="car" ref={carLayerRef} className="stage-layer">
        <h2
          ref={carTitleRef}
          className={isAr ? 'font-ruqaa font-bold' : 'font-serif-en font-medium'}
          style={{
            position: 'absolute',
            left: '50%',
            whiteSpace: 'nowrap',
            margin: 0,
            color: COLORS.cream,
            fontSize: isAr
              ? 'max(24px, calc(44 * var(--u)))'
              : 'max(20px, calc(36 * var(--u)))',
          }}
        >
          {isAr ? 'مصنوعة بالملعقة والاهتمام' : 'MADE BY THE SPOON'}
        </h2>

        <p
          ref={carSubRef}
          className={isAr ? 'font-ruqaa' : 'font-script-en'}
          style={{
            position: 'absolute',
            left: '50%',
            whiteSpace: 'nowrap',
            margin: 0,
            color: COLORS.cream,
            opacity: 0.9,
            fontSize: isAr
              ? 'max(17px, calc(26 * var(--u)))'
              : 'max(16px, calc(25 * var(--u)))',
          }}
        >
          {isAr ? 'قدراً فخارياً واحداً في كل مرة' : 'one clay pot at a time'}
        </p>

        <div
          ref={carMetaRef}
          style={{
            position: 'absolute',
            left: '50%',
            textAlign: 'center',
            width: 'min(84vw, 560px)',
          }}
        >
          <div
            ref={carNameRef}
            className={isAr ? 'font-ruqaa font-bold' : 'font-script-en'}
            style={{
              fontSize: isAr
                ? 'max(26px, calc(40 * var(--u)))'
                : 'max(24px, calc(38 * var(--u)))',
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
            }}
          />
          <div
            ref={carPriceRef}
            className="font-arabic-sans tabular-nums"
            style={{
              fontSize: 'max(13px, calc(15 * var(--u)))',
              color: 'rgba(243, 238, 230, 0.95)',
              fontWeight: 600,
              marginTop: 'calc(4 * var(--u))',
            }}
          />
          <p
            ref={carDescRef}
            className={isAr ? 'font-arabic-sans' : 'font-sans-en'}
            style={{
              margin: 'calc(8 * var(--u)) auto 0',
              fontSize: 'max(12px, calc(15 * var(--u)))',
              lineHeight: 1.45,
              color: 'rgba(243, 238, 230, 0.88)',
              maxWidth: 'min(84vw, 480px)',
            }}
          />
        </div>

        <div
          ref={carControlsRef}
          dir="ltr"
          style={{
            position: 'absolute',
            left: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 'min(22vw, calc(110 * var(--u)))',
            pointerEvents: 'auto',
          }}
        >
          <button
            ref={carPrevBtnRef}
            type="button"
            aria-label={isAr ? 'النكهة السابقة' : 'Previous flavour'}
            onClick={() => stepCarousel(-1)}
            className="car-arrow-btn flex items-center justify-center rounded-full cursor-pointer"
            style={{
              width: 'max(36px, calc(40 * var(--u)))',
              height: 'max(36px, calc(40 * var(--u)))',
              border: '1.2px solid rgba(243, 238, 230, 0.75)',
              background: 'transparent',
              color: COLORS.cream,
            }}
          >
            <svg width="40%" height="40%" viewBox="0 0 16 16" fill="none">
              <path
                d="M10 3 5 8l5 5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => {
              const flav = FLAVOURS[activeFlavourIdxRef.current];
              if (flav) addToCartRef.current(flav.productId, 1);
            }}
            className={`kalapa-pill whitespace-nowrap shrink-0 cursor-pointer ${
              isAr ? 'font-arabic-sans font-bold' : 'font-sans-en font-semibold'
            }`}
            style={{
              fontSize: 'max(13px, calc(14 * var(--u)))',
              padding: 'max(9px, calc(13 * var(--u))) max(20px, calc(26 * var(--u)))',
              minHeight: '36px',
              borderRadius: '999px',
              backgroundColor: COLORS.cream,
              color: COLORS.pillText,
              border: 'none',
            }}
          >
            {isAr ? 'أضف إلى السلة' : 'Add to basket'}
          </button>

          <button
            ref={carNextBtnRef}
            type="button"
            aria-label={isAr ? 'النكهة التالية' : 'Next flavour'}
            onClick={() => stepCarousel(1)}
            className="car-arrow-btn flex items-center justify-center rounded-full cursor-pointer"
            style={{
              width: 'max(36px, calc(40 * var(--u)))',
              height: 'max(36px, calc(40 * var(--u)))',
              border: '1.2px solid rgba(243, 238, 230, 0.75)',
              background: 'transparent',
              color: COLORS.cream,
            }}
          >
            <svg width="40%" height="40%" viewBox="0 0 16 16" fill="none">
              <path
                d="m6 3 5 5-5 5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Layer 13: #storyUI (Editorial story text column) */}
      <div id="storyUI" ref={storyUIRef} className="stage-layer">
        <div
          id="storyText"
          ref={storyTextRef}
          dir={isAr ? 'rtl' : 'ltr'}
          style={{
            position: 'absolute',
            color: COLORS.ink,
            textAlign: isAr ? 'right' : 'left',
          }}
        >
          <h2
            ref={(el) => {
              storyItemRefs.current[0] = el;
            }}
            className={isAr ? 'font-ruqaa font-bold' : 'font-serif-en font-medium'}
            style={{
              margin: 0,
              fontSize: isAr
                ? 'max(26px, calc(48 * var(--u)))'
                : 'max(22px, calc(40 * var(--u)))',
              lineHeight: isAr ? 1.2 : 1.12,
            }}
          >
            {isAr ? (
              <>
                من مطبخ شعبي أصيل
                <br />
                إلى مائدة الصباح
              </>
            ) : (
              <>
                FROM A HAWKER
                <br />
                STALL
              </>
            )}
          </h2>

          <p
            ref={(el) => {
              storyItemRefs.current[1] = el;
            }}
            className={isAr ? 'font-ruqaa' : 'font-script-en'}
            style={{
              margin: 'calc(10 * var(--u)) 0 0',
              fontSize: isAr
                ? 'max(19px, calc(30 * var(--u)))'
                : 'max(18px, calc(31 * var(--u)))',
              color: COLORS.ink,
            }}
          >
            {isAr ? 'لمّة عطلة نهاية الأسبوع في بيتك' : 'to your weekend table'}
          </p>

          <p
            ref={(el) => {
              storyItemRefs.current[2] = el;
            }}
            className={isAr ? 'font-arabic-sans' : 'font-sans-en'}
            style={{
              margin: 'calc(20 * var(--u)) 0 0',
              fontSize: 'max(13px, calc(16 * var(--u)))',
              lineHeight: 1.7,
              color: COLORS.bodyBrown,
              maxWidth: 'calc(440 * var(--u))',
            }}
          >
            {isAr
              ? 'وصفة تقليدية متوارثة عبر الأجيال، نُعدّها بمكونات طبيعية بسيطة دون أي إضافات صناعية، لنقدم لك قواماً كريمياً غنياً يجمع العائلة حول مائدة الإفطار.'
              : 'A traditional recipe, passed down through generations. Made with simple, natural ingredients, for a rich, creamy taste that brings people together.'}
          </p>

          <div
            ref={(el) => {
              storyItemRefs.current[3] = el;
            }}
            style={{
              height: '1px',
              backgroundColor: 'rgba(81, 55, 43, 0.18)',
              margin: 'calc(26 * var(--u)) 0 calc(22 * var(--u))',
            }}
          />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 'calc(14 * var(--u))',
            }}
          >
            {[
              {
                numAr: '٥',
                labelAr: 'مكونات طبيعية',
                numEn: '5',
                labelEn: 'ingredients',
              },
              {
                numAr: '٣٠',
                labelAr: 'برطمان للدفعة',
                numEn: '30',
                labelEn: 'jars a batch',
              },
              {
                numAr: '٢٥٠ جم',
                labelAr: 'في كل برطمان',
                numEn: '250g',
                labelEn: 'every jar',
              },
            ].map((stat, idx) => (
              <div
                key={stat.numEn}
                ref={(el) => {
                  storyItemRefs.current[4 + idx] = el;
                }}
              >
                <div
                  className={
                    isAr
                      ? 'font-ruqaa font-bold tabular-nums'
                      : 'font-serif-en font-medium tabular-nums'
                  }
                  style={{
                    fontSize: isAr
                      ? 'max(24px, calc(42 * var(--u)))'
                      : 'max(28px, calc(48 * var(--u)))',
                    lineHeight: 1.05,
                    color: COLORS.ink,
                    paddingLeft: 0,
                  }}
                >
                  {isAr ? stat.numAr : stat.numEn}
                </div>
                <div
                  className={isAr ? 'font-arabic-sans' : 'font-sans-en'}
                  style={{
                    fontSize: 'max(11px, calc(14 * var(--u)))',
                    color: COLORS.bodyBrown,
                    marginTop: 'calc(4 * var(--u))',
                  }}
                >
                  {isAr ? stat.labelAr : stat.labelEn}
                </div>
              </div>
            ))}
          </div>

          <div
            ref={(el) => {
              storyItemRefs.current[7] = el;
            }}
            style={{
              marginTop: 'calc(30 * var(--u))',
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              onClick={() => setShopOpen(true)}
              className={`kalapa-pill whitespace-nowrap shrink-0 cursor-pointer ${
                isAr ? 'font-arabic-sans font-bold' : 'font-sans-en font-semibold'
              }`}
              style={{
                fontSize: 'max(13px, calc(14 * var(--u)))',
                padding: 'max(10px, calc(13 * var(--u))) max(22px, calc(28 * var(--u)))',
                minHeight: '40px',
                borderRadius: '999px',
                backgroundColor: COLORS.ink,
                color: COLORS.cream,
                border: 'none',
              }}
            >
              {isAr ? 'تسوّق جميع المنتجات' : 'Shop now'}
            </button>
          </div>
        </div>
      </div>

      {/* Layer 14: #nav (Top navigation) */}
      <header
        id="nav"
        ref={navBarRef}
        dir="ltr"
        style={{
          color: COLORS.ink,
          transition: 'color 300ms ease',
        }}
      >
        {/* Left corner: Language switch + Storefront */}
        <div
          style={{
            position: 'absolute',
            top: 'max(20px, calc(34 * var(--u)))',
            left: 'max(18px, calc(42 * var(--u)))',
            display: 'flex',
            alignItems: 'center',
            gap: 'max(14px, calc(22 * var(--u)))',
          }}
        >
          <button
            type="button"
            onClick={toggleLang}
            className="font-arabic-sans font-medium whitespace-nowrap shrink-0 cursor-pointer hover:opacity-70 transition-opacity"
            style={{
              fontSize: 'max(11px, calc(12 * var(--u)))',
              letterSpacing: isAr ? '0.02em' : '0.14em',
              background: 'none',
              border: 'none',
              color: 'inherit',
              padding: '4px 0',
            }}
          >
            {isAr ? 'عربي / EN' : 'EN / عربي'}
          </button>

          <button
            type="button"
            onClick={() => setShopOpen(true)}
            className="font-arabic-sans font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-70 transition-opacity flex items-center gap-1.5"
            style={{
              fontSize: 'max(12px, calc(13 * var(--u)))',
              background: 'none',
              border: 'none',
              color: 'inherit',
              padding: '4px 0',
            }}
          >
            <Store className="w-3.5 h-3.5" />
            <span>{isAr ? 'المتجر' : 'SHOP'}</span>
          </button>
        </div>

        {/* Center brand emblem + Ruqaa wordmark (fades out on hero scroll per spec) */}
        <div
          ref={navCenterRef}
          style={{
            position: 'absolute',
            top: 'max(10px, calc(16 * var(--u)))',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
          }}
        >
          <svg
            viewBox="0 0 40 30"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              width: 'max(24px, calc(34 * var(--u)))',
              marginBottom: 'calc(4 * var(--u))',
            }}
            aria-hidden="true"
          >
            {/* Curved stem */}
            <path d="M6 27 C14 21 22 13 33 4" />
            {/* Four pairs of leaflets along the stem */}
            <path d="M13 21 C9 18 7 15 6 12" />
            <path d="M13 21 C17 22 21 22 24 21" />
            <path d="M18 16 C14 13 12 9 12 6" />
            <path d="M18 16 C23 17 27 16 30 14" />
            <path d="M24 11 C21 8 20 5 20 2" />
            <path d="M24 11 C28 11 32 10 35 8" />
            <path d="M29 7 C27 4 27 2 28 1" />
            <path d="M29 7 C32 6 35 5 37 3" />
          </svg>
          <span
            className={
              isAr
                ? 'font-ruqaa font-bold whitespace-nowrap'
                : 'font-serif-en font-medium whitespace-nowrap'
            }
            style={{
              fontSize: isAr
                ? 'max(22px, calc(32 * var(--u)))'
                : 'max(17px, calc(26 * var(--u)))',
              lineHeight: 1,
            }}
          >
            {isAr ? 'كالابا' : 'KALAPA'}
          </span>
        </div>

        {/* Right corner: Live Cart + Menu hamburger */}
        <div
          style={{
            position: 'absolute',
            top: 'max(20px, calc(34 * var(--u)))',
            right: 'max(18px, calc(42 * var(--u)))',
            display: 'flex',
            alignItems: 'center',
            gap: 'max(14px, calc(22 * var(--u)))',
          }}
        >
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="font-arabic-sans font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-70 transition-opacity flex items-center gap-1.5 tabular-nums"
            style={{
              fontSize: 'max(12px, calc(13 * var(--u)))',
              background: 'none',
              border: 'none',
              color: 'inherit',
              padding: '4px 0',
            }}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? cartCount > 0
                  ? `السلة (${cartCount})`
                  : 'السلة'
                : cartCount > 0
                  ? `BAG (${cartCount})`
                  : 'BAG'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="font-arabic-sans font-medium whitespace-nowrap shrink-0 cursor-pointer hover:opacity-70 transition-opacity flex items-center"
            style={{
              gap: 'calc(10 * var(--u))',
              fontSize: 'max(11px, calc(12 * var(--u)))',
              letterSpacing: isAr ? '0' : '0.14em',
              background: 'none',
              border: 'none',
              color: 'inherit',
              padding: '4px 0',
            }}
          >
            <span>{isAr ? 'القائمة' : 'MENU'}</span>
            <i className="nav-burger" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Layer 15: #hint ("SCROLL" / "مرّر للأسفل") */}
      <div
        id="hint"
        ref={hintRef}
        className={isAr ? 'font-ruqaa' : 'font-sans-en font-medium'}
        style={{
          fontSize: isAr
            ? 'max(15px, calc(18 * var(--u)))'
            : 'max(10px, calc(11 * var(--u)))',
          letterSpacing: isAr ? '0.02em' : '0.24em',
        }}
      >
        {isAr ? 'مرّر للأسفل لاستكشاف كالابا' : 'SCROLL'}
      </div>
    </div>
  );
};
