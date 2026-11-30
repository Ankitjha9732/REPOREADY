import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '../ui';
import { cn } from '../../utils/cn';
import { GithubIcon } from '../icons/GithubIcon';
import BlurText from '../reactbits/BlurText';
import StarBorder from '../reactbits/StarBorder';
import { ProjectAnalysisPreview } from './ProjectAnalysisPreview';
import { useIsMobile } from '../../hooks/useIsMobile';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useTheme } from '../../hooks/useTheme';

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
  backgroundImage:
    'radial-gradient(color-mix(in srgb, var(--color-brand-300) 22%, transparent) 1px, transparent 1px)',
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
    };
    return () => {
      delete window.__reporeadyAurora;
    };
  }, []);

  const colorsReady = Boolean(colors.solid && colors.onSolid && colors.cycle.every((palette) => palette.every(Boolean)));
  const showAurora = theme === 'dark' && !isMobile && !reduceMotion && colorsReady && webglSupported;

  return (
    <section
      id="top"
      className="relative isolate overflow-hidden border-b border-border/50 bg-bg pt-24 pb-14 sm:pt-32 sm:pb-16 lg:pt-36 lg:pb-20"
      aria-labelledby="hero-heading"
    >
      <div className="pointer-events-none absolute inset-0 -z-10" style={dotGridStyle} aria-hidden="true" />

      {theme === 'light' ? (
        <div className="aurora-light-wash pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
      ) : showAurora ? (
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-50" style={auroraMaskStyle}>
          <Suspense fallback={null}>
            <Aurora
              className="h-full w-full"
              cycleColors={colors.cycle}
              cycleDuration={36000}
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

      <div className="container-wide relative z-10">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] xl:gap-16">
          <div className="max-w-4xl">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 font-mono text-xs font-medium text-accent-text">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Understand your repo
            </div>

            <h1 id="hero-heading" className="sr-only">
              Know your code before you defend it
            </h1>
            <div aria-hidden="true">
              <BlurText
                text="Know your code before you defend it"
                className="heading-1 max-w-4xl text-text text-balance"
                animateBy="words"
                delay={90}
                trigger="load"
                stepDuration={0.45}
                blur={10}
                distance={32}
              />
            </div>

            <p className="body-copy mt-6 text-lg sm:text-xl">
              Connect a GitHub repo to understand your code and prepare to explain it in interviews.
            </p>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
              <StarBorder
                as={Link}
                to="/login"
                color={colors.accentText}
                trailColor={colors.accentText}
                duration={5}
                thickness={1.5}
                radius={12}
                stars={1}
                glow={0.45}
                hover="brighten"
                sparkle={false}
                clickPulse={false}
                backgroundColor={colors.solid}
                textColor={colors.onSolid}
                borderColor={colors.accentText}
                className="h-12 rounded-xl text-base font-medium shadow-sm shadow-accent-ring/20"
              >
                <GithubIcon size={20} />
                Connect GitHub
              </StarBorder>
              <a
                href="#how-it-works"
                className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full sm:w-auto')}
              >
                See how it works
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="hidden lg:block">
            <div className="max-w-md lg:translate-y-4">
              <ProjectAnalysisPreview showCoverage={false} compact />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Hero;
