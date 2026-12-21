import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Moon, Sun } from 'lucide-react';
import { Logo } from '../brand/Logo';
import { GithubIcon } from '../icons/GithubIcon';
import { ThemeToggle } from '../theme/ThemeToggle';
import { MorphMenu } from '../ui/MorphMenu';
import { useGithubStars } from '../../hooks/useGithubStars';
import { useTheme } from '../../hooks/useTheme';
import { cn } from '../../utils/cn';

const DEFAULT_LINKS = [
  { id: 'how-it-works', label: 'How it works', href: '#how-it-works' },
  { id: 'features', label: 'Features', href: '#features' },
  { id: 'example', label: 'Example', href: '#what-you-get' },
];

const SCROLL_THRESHOLD = 24;

const navButtonBase =
  'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 text-[13px] font-semibold transition-[color,background-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg touch-target';
const navIconBase =
  'nav-control inline-flex h-9 items-center justify-center rounded-[10px] bg-bg-elevated/70 text-text-muted transition-colors duration-150 hover:bg-bg-hover/80 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg touch-target';
const navIconButton = `${navIconBase} w-9`;
const navRepoButton = `${navIconBase} gap-1 px-2.5 text-[12px] font-semibold tabular-nums`;
const navPrimary =
  'nav-cta-glow bg-live-accent-solid text-live-accent-on-solid hover:bg-live-accent-solid-hover active:bg-live-accent-solid-active';

const compactNumber = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const formatCount = (value) => (value < 1000 ? String(value) : compactNumber.format(value));

function NavItem({ item, active, onSelect, className }) {
  const sectionId =
    item.sectionId ?? (item.href?.startsWith('#') ? item.href.slice(1) : undefined);
  const isHash = item.href?.startsWith('#');
  const isExternal = item.href?.startsWith('http');
  const classes = cn(
    'inline-flex items-center whitespace-nowrap text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg touch-target',
    active ? 'text-text' : 'text-text-muted hover:text-text',
    className
  );
  const onClick = () => onSelect?.(sectionId);

  if (isExternal) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        className={classes}
        onClick={onClick}
      >
        {item.label}
      </a>
    );
  }

  if (isHash) {
    return (
      <a
        href={item.href}
        aria-current={active ? 'location' : undefined}
        className={classes}
        onClick={onClick}
      >
        {item.label}
      </a>
    );
  }

  return (
    <Link to={item.href} className={classes} onClick={onClick}>
      {item.label}
    </Link>
  );
}

export function PublicNavbar({
  brandName = 'RepoReady',
  brandHref = '/',
  links = DEFAULT_LINKS,
  githubHref = 'https://github.com/Ankitjha9732/REPOREADY',
  ctaLabel = 'Connect GitHub',
  ctaHref = '/login',
}) {
  const [active, setActive] = useState(null);
  const [scrolled, setScrolled] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const stars = useGithubStars(githubHref);
  const hasStars = typeof stars === 'number';
  const starsLabel = hasStars ? `, ${stars} ${stars === 1 ? 'star' : 'stars'}` : '';
  const ratiosRef = useRef(new Map());

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > SCROLL_THRESHOLD);
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const sectionLinks = links.filter((link) => link.href?.startsWith('#'));
    const sections = sectionLinks
      .map((link) => document.getElementById(link.sectionId ?? link.href.slice(1)))
      .filter(Boolean);
    if (!sections.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => ratiosRef.current.set(entry.target.id, entry.intersectionRatio));
        let best = null;
        let bestRatio = 0;
        ratiosRef.current.forEach((ratio, id) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            best = id;
          }
        });
        setActive(bestRatio > 0 ? best : null);
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [links]);

  const handleDesktopSelect = useCallback((sectionId) => {
    if (sectionId) setActive(sectionId);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="container-wide pt-3.5 max-md:pt-0">
        <div
          className={cn(
            'relative flex h-12 items-center justify-between gap-4 transition-transform duration-200 ease-out motion-reduce:transition-none max-md:h-14 max-md:translate-none',
            scrolled ? 'translate-y-5' : 'translate-y-0'
          )}
        >
          <div
            aria-hidden="true"
            className={cn(
              'nav-glass pointer-events-none absolute inset-0 mx-3 rounded-3xl shadow-elevated transition-opacity duration-200 ease-out motion-reduce:transition-none max-md:fixed max-md:inset-x-0 max-md:top-0 max-md:bottom-auto max-md:mx-0 max-md:h-14 max-md:rounded-none max-md:shadow-none',
              scrolled ? 'opacity-100' : 'opacity-0'
            )}
          />

          <div className="relative z-10 flex min-w-0 items-center gap-3">
            <Link
              to={brandHref}
              className="flex min-w-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg touch-target"
              aria-label={`${brandName} home`}
            >
              <Logo variant="wordmark" height={28} decorative className="px-3 max-md:px-0" />
            </Link>

            <span
              aria-hidden="true"
              className="hidden select-none text-base font-medium leading-none text-text-subtle md:inline"
            >
              /
            </span>

            <nav aria-label="Primary" className="hidden items-center gap-6 md:flex lg:gap-10">
              {links.map((link) => {
                const sectionId =
                  link.sectionId ?? (link.href?.startsWith('#') ? link.href.slice(1) : undefined);
                return (
                  <NavItem
                    key={link.id ?? link.href ?? link.label}
                    item={link}
                    active={Boolean(sectionId) && active === sectionId}
                    onSelect={handleDesktopSelect}
                  />
                );
              })}
            </nav>
          </div>

          <div className="relative z-10 flex items-center gap-2 lg:gap-2.5">
            <div className="hidden items-center gap-2 md:flex lg:gap-2.5">
              <ThemeToggle className="h-9 w-9 rounded-[10px] bg-bg-elevated/70 hover:bg-bg-hover/80" />

              <a
                href={githubHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${brandName} on GitHub${starsLabel}`}
                title="Open the RepoReady GitHub repo"
                className={hasStars ? navRepoButton : navIconButton}
              >
                <GithubIcon size={16} />
                {hasStars && <span aria-hidden="true">{formatCount(stars)}</span>}
              </a>

              <Link to={ctaHref} className={cn(navButtonBase, navPrimary)}>
                <GithubIcon size={16} />
                {ctaLabel}
              </Link>
            </div>

            <MorphMenu
              label="Mobile"
              triggerIcon={<Menu className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
              items={[
                ...links.map((link) => {
                  const sectionId =
                    link.sectionId ?? (link.href?.startsWith('#') ? link.href.slice(1) : undefined);
                  return {
                    id: link.id ?? link.href ?? link.label,
                    type: 'link',
                    label: link.label,
                    href: link.href,
                    active: Boolean(sectionId) && active === sectionId,
                    onClick: () => {
                      if (sectionId) setActive(sectionId);
                    },
                  };
                }),
                { id: 'mobile-divider-1', type: 'divider' },
                {
                  id: 'theme',
                  type: 'button',
                  label: theme === 'dark' ? 'Light theme' : 'Dark theme',
                  icon:
                    theme === 'dark' ? (
                      <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
                    ) : (
                      <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
                    ),
                  onClick: toggleTheme,
                  keepOpen: true,
                },
                { id: 'mobile-divider-2', type: 'divider' },
                {
                  id: 'github-repo',
                  type: 'link',
                  label: hasStars ? (
                    <>
                      GitHub repo{' '}
                      <span className="text-xs font-medium tabular-nums text-text-muted">
                        {formatCount(stars)}
                      </span>
                    </>
                  ) : (
                    'GitHub repo'
                  ),
                  icon: <GithubIcon size={18} />,
                  href: githubHref,
                  external: true,
                },
                {
                  id: 'connect-github',
                  type: 'link',
                  label: ctaLabel,
                  icon: <GithubIcon size={18} />,
                  href: ctaHref,
                  variant: 'primary',
                },
              ]}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
