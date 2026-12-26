import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '../ui';
import { cn } from '../../utils/cn';
import { GithubIcon } from '../icons/GithubIcon';
import BlurText from '../reactbits/BlurText';
import FadeContent from '../reactbits/FadeContent';
import StarBorder from '../reactbits/StarBorder';
import { ProductShowcase } from './ProductShowcase';
import { useIsMobile } from '../../hooks/useIsMobile';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useTheme } from '../../hooks/useTheme';
import { buildCycle, lchToHex, sampleCycle } from '../../utils/accentCycle';

const Aurora = lazy(() => import('../reactbits/Aurora'));

const cssVar = (name) =>
  typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const readColors = () => ({
  solid: cssVar('--accent-solid'),
  onSolid: cssVar('--accent-on-solid'),
  accentText: cssVar('--color-accent-text'),
  text: cssVar('--color-text'),
  cycle: [
    ['--aurora-violet-deep', '--aurora-violet-mid', '--aurora-violet-light'],
    ['--aurora-blue-deep', '--aurora-blue-mid', '--aurora-blue-light'],
    ['--aurora-teal-deep', '--aurora-teal-mid', '--aurora-teal-light'],
    ['--aurora-pink-deep', '--aurora-pink-mid', '--aurora-pink-light'],
    ['--aurora-violet-deep', '--aurora-violet-mid', '--aurora-violet-light'],
  ].map((palette) => palette.map(cssVar)),
});

const supportsWebGL2 = () => {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
};

const dotGridStyle = {
  backgroundImage: 'radial-gradient(var(--hero-dot) 1px, transparent 1px)',
  backgroundSize: '24px 24px',
  WebkitMaskImage: 'radial-gradient(ellipse 80% 85% at 82% 0%, black 10%, transparent 72%)',
  maskImage: 'radial-gradient(ellipse 80% 85% at 82% 0%, black 10%, transparent 72%)',
};

const auroraMaskStyle = {
  WebkitMaskImage: 'radial-gradient(ellipse 90% 95% at 82% 0%, black 20%, transparent 75%)',
  maskImage: 'radial-gradient(ellipse 90% 95% at 82% 0%, black 20%, transparent 75%)',
};

const staticGlowStyle = {
  backgroundImage:
    'radial-gradient(ellipse 65% 80% at 82% 0%, color-mix(in srgb, var(--aurora-violet-mid) 18%, transparent) 0%, transparent 62%), radial-gradient(ellipse 45% 55% at 100% 6%, color-mix(in srgb, var(--aurora-blue-mid) 16%, transparent) 0%, transparent 65%), linear-gradient(to bottom, color-mix(in srgb, var(--aurora-violet-deep) 20%, transparent) 0%, transparent 70%)',
};

const contrastOverlayStyle = {
  backgroundImage:
    'linear-gradient(to bottom, transparent 0%, transparent 55%, color-mix(in srgb, var(--color-bg) 60%, transparent) 80%, var(--color-bg) 100%)',
};

function Hero() {
  const isMobile = useIsMobile();
  const reduceMotion = usePrefersReducedMotion();
  const { theme } = useTheme();
  const [colors, setColors] = useState(readColors);
  const [webglSupported] = useState(supportsWebGL2);
  const cyclePhaseRef = useRef(null);
  const cycleTimeRef = useRef(0);
  const sectionRef = useRef(null);
  const heroVisibleRef = useRef(true);

  useEffect(() => {
    setColors(readColors());
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    window.__reporeadyAurora = {
      phaseRef: cyclePhaseRef,
      setPhase: (phase) => {
        cyclePhaseRef.current = phase;
        document.dispatchEvent(new Event('visibilitychange'));
      },
      clearPhase: () => {
        cyclePhaseRef.current = null;
        document.dispatchEvent(new Event('visibilitychange'));
      },
      getPhase: () => cyclePhaseRef.current,
      getTime: () => cycleTimeRef.current,
      setTime: (time) => {
        cycleTimeRef.current = time;
        cyclePhaseRef.current = null;
        document.dispatchEvent(new Event('visibilitychange'));
      },
    };
    return () => {
      delete window.__reporeadyAurora;
    };
  }, []);

  const colorsReady = Boolean(colors.solid && colors.onSolid && colors.cycle.every((palette) => palette.every(Boolean)));
  const showAurora = theme === 'dark' && !isMobile && !reduceMotion && colorsReady && webglSupported;

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      heroVisibleRef.current = entry.isIntersecting;
    });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const cycle = buildCycle(colors.cycle);
    const scratch = cycle[0].map(() => [0, 0, 0]);
    let raf = 0;
    let last = 0;
    let localTime = 0;

    const setVars = (phase) => {
      sampleCycle(cycle, phase, scratch);
      const mid = scratch[1];
      const solid = lchToHex(mid);
      root.style.setProperty('--live-accent', solid);
      root.style.setProperty('--live-accent-solid', solid);
      root.style.setProperty('--live-accent-solid-hover', lchToHex(mid, -0.045));
      root.style.setProperty('--live-accent-solid-active', lchToHex(mid, -0.09));
      root.style.setProperty('--live-accent-ring', solid);
      root.style.setProperty('--live-accent-on-solid', colors.onSolid);
      root.style.setProperty('--live-accent-soft', `color-mix(in srgb, ${solid} 16%, transparent)`);
      root.style.setProperty('--live-accent-light', lchToHex(scratch[2]));
    };

    setVars(0);
    if (reduceMotion || !colorsReady) {
      return () => {
        cancelAnimationFrame(raf);
        root.style.removeProperty('--live-accent-solid');
      };
    }

    const tick = (now) => {
      raf = 0;
      if (!document.hidden && heroVisibleRef.current) {
        const dt = last ? Math.min(50, now - last) : 16;
        last = now;
        const time = showAurora ? cycleTimeRef.current : (localTime += dt);
        setVars(cyclePhaseRef.current ?? time / 14000);
      } else {
        last = 0;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      root.style.removeProperty('--live-accent-solid');
    };
  }, [colors, colorsReady, reduceMotion, showAurora]);

  return (
    <section
      ref={sectionRef}
      id="top"
      className="relative isolate flex items-start overflow-hidden border-b border-border/50 bg-bg pt-20 pb-12 sm:pb-16 md:min-h-svh md:pt-24 lg:pb-20"
      aria-labelledby="hero-heading"
    >
      <div className="pointer-events-none absolute inset-0 -z-10" style={dotGridStyle} aria-hidden="true" />

      {theme === 'light' ? (
        <div
          className="hero-light-wash pointer-events-none absolute inset-0 -z-10 overflow-hidden"
          aria-hidden="true"
        >
          <span className="hero-blob hero-blob-lavender" />
          <span className="hero-blob hero-blob-peach" />
          <span className="hero-blob hero-blob-mint" />
        </div>
      ) : showAurora ? (
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-50" style={auroraMaskStyle}>
          <Suspense fallback={null}>
            <Aurora
              className="h-full w-full"
              cycleColors={colors.cycle}
              cycleDuration={14000}
              cyclePhaseRef={cyclePhaseRef}
              cycleTimeRef={cycleTimeRef}
              amplitude={0.85}
              blend={0.55}
              speed={0.7}
              height={0.55}
              scale={1.1}
              layers={1}
              glow={0.5}
              brightness={0.9}
              direction="top"
              mouseInteraction={false}
              intro={false}
              opacity={0.9}
            />
          </Suspense>
        </div>
      ) : (
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={staticGlowStyle}
          aria-hidden="true"
        />
      )}
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={contrastOverlayStyle}
        aria-hidden="true"
      />

      <div className="container-wide relative z-10 flex w-full max-w-md flex-col items-center justify-center px-4 pb-6 text-center sm:pb-8 md:max-w-7xl lg:items-stretch lg:text-left">
        <FadeContent
          className="hero-label-fade mb-5"
          delay={0}
          duration={reduceMotion ? 0 : 550}
          initialOpacity={reduceMotion ? 1 : 0}
          easing="cubic-bezier(0.16, 1, 0.3, 1)"
        >
          <a
            data-hero="label"
            href="#how-it-works"
            className="hero-label touch-target"
            aria-label="Defend your repo"
          >
            <span className="hero-label-chip">Defend</span>
            <span className="hero-label-serif">your repo</span>
            <ArrowRight className="hero-label-arrow" aria-hidden="true" />
          </a>
        </FadeContent>

        <div className="w-full max-w-md md:max-w-2xl lg:max-w-4xl">
          <h1 id="hero-heading" className="sr-only">
            Know your code before you defend it
          </h1>
          <div aria-hidden="true">
            <BlurText
              text="Know your code before you defend it"
              className="hero-heading mx-auto justify-center text-center text-text lg:mx-0 lg:justify-start lg:text-left"
              animateBy="words"
              delay={90}
              trigger="load"
              stepDuration={0.45}
              blur={10}
              distance={32}
            />
          </div>
        </div>

        <div
          data-hero="cta"
          className="mt-6 flex w-full flex-col items-center gap-6 lg:mt-10 lg:grid lg:w-full lg:grid-cols-[auto_minmax(0,1fr)] lg:items-end lg:gap-x-12 lg:[grid-template-areas:'buttons_subhead']"
        >
          <p
            data-hero="subhead"
            className="hero-subhead mx-auto max-w-md text-center lg:mx-0 lg:justify-self-end lg:self-end lg:text-left lg:[grid-area:subhead]"
          >
            Connect a GitHub repo to understand your code and prepare to explain it in
            interviews.
          </p>

          <div className="mx-auto mt-8 flex w-full max-w-[320px] flex-col items-center justify-center gap-3 lg:mx-0 lg:mt-0 lg:w-auto lg:max-w-none lg:flex-row lg:[grid-area:buttons]">
            <StarBorder
              as={Link}
              to="/login"
              theme={theme}
              color="var(--live-accent-light)"
              trailColor="var(--live-accent-light)"
              duration={5}
              thickness={1.5}
              radius={10}
              stars={1}
              glow={0.45}
              hover="brighten"
              sparkle={false}
              clickPulse={false}
              backgroundColor="var(--live-accent-solid)"
              textColor="var(--live-accent-on-solid)"
              borderColor="var(--live-accent-light)"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg px-6 text-sm font-medium shadow-sm shadow-live-accent-ring/20 lg:w-auto"
            >
              <GithubIcon size={20} />
              Connect GitHub
            </StarBorder>
            <a
              href="#how-it-works"
              className={cn(
                buttonVariants({ variant: 'outline', size: 'lg' }),
                'inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg px-6 text-sm font-medium lg:w-auto'
              )}
            >
              See how it works
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        <ProductShowcase />
      </div>
    </section>
  );
}

export default Hero;
