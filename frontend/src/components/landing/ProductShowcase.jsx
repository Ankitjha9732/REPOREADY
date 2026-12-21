import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import FadeContent from '../reactbits/FadeContent';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cn } from '../../utils/cn';

const TONE_CLASS = {
  key: 'text-text-muted',
  string: 'text-accent-text',
  punct: 'text-text-subtle',
};

const CODE_LINES = [
  [
    { text: 'project', tone: 'key' },
    { text: ': ', tone: 'punct' },
    { text: '"my-app"', tone: 'string' },
  ],
  [
    { text: 'stack', tone: 'key' },
    { text: ': [', tone: 'punct' },
    { text: '"React"', tone: 'string' },
    { text: ', ', tone: 'punct' },
    { text: '"Express"', tone: 'string' },
    { text: ', ', tone: 'punct' },
    { text: '"MongoDB"', tone: 'string' },
    { text: ']', tone: 'punct' },
  ],
  [
    { text: 'architecture', tone: 'key' },
    { text: ': ', tone: 'punct' },
    { text: '"REST API + React client"', tone: 'string' },
  ],
  [
    { text: 'dataFlow', tone: 'key' },
    { text: ':', tone: 'punct' },
  ],
  [
    { text: '  - ', tone: 'punct' },
    { text: '"React Router renders the UI"', tone: 'string' },
  ],
  [
    { text: '  - ', tone: 'punct' },
    { text: '"TanStack Query calls the Express API"', tone: 'string' },
  ],
  [
    { text: '  - ', tone: 'punct' },
    { text: '"Mongoose persists models to MongoDB"', tone: 'string' },
  ],
];

const ANALYSIS_STEPS = ['Reading repository tree', 'Detecting stack', 'Mapping data flow'];

const TOPICS = [
  { name: 'Architecture', meta: 'Defend' },
  { name: 'Data flow', meta: 'Trace' },
  { name: 'Authentication', meta: 'Verify' },
  { name: 'API design', meta: 'Defend', selected: true },
  { name: 'Database', meta: 'Review' },
];

const DOT_TONES = ['bg-brand-500', 'bg-brand-300', 'bg-text-subtle'];

function ShowcaseCard({ title, delay, className, action, children }) {
  return (
    <FadeContent
      className={cn('showcase-card', className)}
      delay={delay}
      duration={650}
      easing="cubic-bezier(0.16, 1, 0.3, 1)"
    >
      <div className="showcase-card-inner">
        <div className="showcase-titlebar" aria-hidden="true">
          {title}
        </div>
        <div className="showcase-well" aria-hidden="true">
          {children}
        </div>
        {action}
      </div>
    </FadeContent>
  );
}

function CodeWindow({ isMobile }) {
  return (
    <div className="showcase-code" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {CODE_LINES.map((line, index) => (
        <div key={index} className="showcase-code-line">
          <span className="showcase-line-no">{index + 1}</span>
          <code className="showcase-code-text">
            {line.map((token, tokenIndex) => (
              <span key={tokenIndex} className={TONE_CLASS[token.tone]}>
                {token.text}
              </span>
            ))}
          </code>
        </div>
      ))}
    </div>
  );
}

function AnalysisCard({ isMobile }) {
  const [started, setStarted] = useState(false);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef(null);
  const reduceMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reduceMotion) {
      setStarted(true);
      return undefined;
    }
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setStarted(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduceMotion]);

  useEffect(() => {
    if (!copied) return undefined;
    const timeout = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  const handleCopy = async () => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(ANALYSIS_STEPS.join('\n'));
      setCopied(true);
    } catch {
      return;
    }
  };

  return (
    <FadeContent
      className="showcase-card showcase-card--analysis"
      delay={180}
      duration={650}
      easing="cubic-bezier(0.16, 1, 0.3, 1)"
    >
      <div className="showcase-card-inner">
        <div className="showcase-titlebar" aria-hidden="true" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '4px',
          borderBottom: '1px solid color-mix(in srgb, var(--color-border) 80%, transparent)',
          marginBottom: '8px',
        }}>
          Analysis
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? 'Copied analysis steps' : 'Copy analysis steps'}
            className="showcase-copy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-live-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg touch-target"
            style={{
              flexShrink: 0,
              marginLeft: '8px',
            }}
          >
            {copied ? (
              <Check className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
        </div>
        <div
          ref={cardRef}
          className="showcase-well showcase-analysis-well"
          aria-hidden="true"
        >
          <div className="showcase-analysis-lines">
            {ANALYSIS_STEPS.map((step, index) => {
              const isLast = index === ANALYSIS_STEPS.length - 1;
              return (
                <div
                  key={step}
                  className={cn(
                    'showcase-analysis-line',
                    started ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
                  )}
                  style={{ transitionDelay: started && !reduceMotion ? `${index * 160}ms` : '0ms' }}
                >
                  <span className="showcase-check">
                    <Check className="h-2.5 w-2.5" aria-hidden="true" />
                  </span>
                  <span>{step}</span>
                  {isLast && (
                    <span
                      className={cn(
                        'showcase-cursor',
                        started ? 'opacity-100' : 'opacity-0',
                        'transition-opacity duration-300'
                      )}
                      style={{
                        transitionDelay:
                          started && !reduceMotion
                            ? `${ANALYSIS_STEPS.length * 160}ms`
                            : '0ms',
                      }}
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </FadeContent>
  );
}

function TopicsCard() {
  return (
    <FadeContent
      className="showcase-card showcase-card--topics"
      delay={320}
      duration={650}
      easing="cubic-bezier(0.16, 1, 0.3, 1)"
    >
      <div className="showcase-card-inner">
        <div className="showcase-titlebar" aria-hidden="true">
          Interview topics
        </div>
        <div className="showcase-well showcase-topics-well" aria-hidden="true">
          <div className="showcase-topic-list">
            {TOPICS.map((topic) => (
              <div
                key={topic.name}
                className={cn(
                  'showcase-topic-row',
                  topic.selected && 'showcase-topic-row--selected'
                )}
              >
                <span className="showcase-dots">
                  {DOT_TONES.map((tone) => (
                    <span key={tone} className={cn('showcase-dot', tone)} />
                  ))}
                </span>
                <span className="showcase-topic-name">{topic.name}</span>
                <span className="showcase-topic-meta">{topic.meta}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </FadeContent>
  );
}

export function ProductShowcase({ isMobile }) {
  return (
    <figure
      id="example"
      className={`showcase-panel mt-[42px] scroll-mt-24 ${isMobile ? 'max-w-full mx-auto' : ''}`}
      aria-label="Example of a RepoReady project analysis"
    >
      <span className="showcase-badge" aria-hidden="true">
        Example
      </span>
      <ShowcaseCard
        title="x-ray.json"
        delay={0}
        className="showcase-card--main"
      >
        <CodeWindow isMobile={isMobile} />
      </ShowcaseCard>
      <AnalysisCard isMobile={isMobile} />
      <TopicsCard />
    </figure>
  );
}