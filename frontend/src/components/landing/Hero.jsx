import { lazy, Suspense, useMemo } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '../ui';
import { cn } from '../../utils/cn';
import { GithubIcon } from '../icons/GithubIcon';
import BlurText from '../reactbits/BlurText';
import StarBorder from '../reactbits/StarBorder';
import { useIsMobile } from '../../hooks/useIsMobile';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const Aurora = lazy(() => import('../reactbits/Aurora'));

const cssVar = (name) =>
  typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function Hero() {
  const isMobile = useIsMobile();
  const reduceMotion = usePrefersReducedMotion();
  const colors = useMemo(
    () => ({
      brand900: cssVar('--color-brand-900'),
      brand600: cssVar('--color-brand-600'),
      brand500: cssVar('--color-brand-500'),
      brand400: cssVar('--color-brand-400'),
      brand300: cssVar('--color-brand-300'),
      text: cssVar('--color-text'),
    }),
    []
  );
  const showAurora = !isMobile && !reduceMotion;

  return (
    <section
      id="top"
      className="relative isolate overflow-hidden border-b border-border/50 bg-bg"
      aria-labelledby="hero-heading"
    >
      {showAurora && (
        <Suspense fallback={null}>
          <Aurora
            className="pointer-events-none absolute inset-0 -z-10 opacity-75"
            colorStops={[colors.brand900, colors.brand500, colors.brand300]}
            amplitude={0.85}
            blend={0.65}
            speed={0.7}
            height={0.55}
            layers={1}
            glow={0.55}
            direction="top"
            mouseInteraction={false}
            intro={false}
          />
        </Suspense>
      )}
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-bg/45 via-bg/75 to-bg"
        aria-hidden="true"
      />

      <div className="container-wide relative z-10 py-24 sm:py-32 lg:py-36">
        <div className="max-w-4xl">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-medium text-brand-400">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            AI-powered project understanding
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

          <p className="mt-6 max-w-2xl text-lg text-text-muted sm:text-xl">
            Connect a GitHub repository, discover what you actually need to understand, and prepare to defend your
            code in technical interviews.
          </p>

          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
            <StarBorder
              as={Link}
              to="/login"
              color={colors.brand300}
              trailColor={colors.brand400}
              duration={5}
              thickness={1.5}
              radius={12}
              stars={1}
              glow={0.45}
              hover="brighten"
              sparkle={false}
              clickPulse={false}
              backgroundColor={colors.brand600}
              textColor={colors.text}
              borderColor={colors.brand300}
              className="h-12 rounded-xl text-base font-medium shadow-sm shadow-brand-500/20"
            >
              <GithubIcon className="h-5 w-5" aria-hidden="true" />
              Connect GitHub
            </StarBorder>
            <a
              href="#how-it-works"
              className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full sm:w-auto')}
            >
              See How It Works
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Hero;
