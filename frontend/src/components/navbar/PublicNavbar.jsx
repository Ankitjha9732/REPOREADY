import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { BrandMark } from '../brand/BrandMark';
import { GithubIcon } from '../icons/GithubIcon';
import { ThemeToggle } from '../theme/ThemeToggle';
import { useGithubStars } from '../../hooks/useGithubStars';
import { cn } from '../../utils/cn';

const DEFAULT_LINKS = [
  { id: 'how-it-works', label: 'How it works', href: '#how-it-works' },
  { id: 'features', label: 'Features', href: '#features' },
  { id: 'example', label: 'Example', href: '#example' },
];

const FOCUSABLE = 'a[href], button:not([disabled]):not([tabindex="-1"])';
const SCROLL_THRESHOLD = 24;

const navButtonBase =
  'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 text-[13px] font-semibold transition-[color,background-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg';
const navIconBase =
  'inline-flex h-9 items-center justify-center rounded-[10px] bg-bg-elevated/70 text-text-muted transition-colors duration-150 hover:bg-bg-hover/80 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg';
const navIconButton = `${navIconBase} w-9`;
const navRepoButton = `${navIconBase} gap-1 px-2.5 text-[12px] font-semibold tabular-nums`;
const navSecondary = 'bg-bg-elevated/70 text-text hover:bg-bg-hover/80';
const navPrimary =
  'nav-cta-glow bg-live-accent-solid text-live-accent-on-solid hover:bg-live-accent-solid-hover active:bg-live-accent-solid-active';
const mobileButton = 'h-10 w-full rounded-[10px]';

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
    'inline-flex items-center whitespace-nowrap text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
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
  const [open, setOpen] = useState(false);
  const stars = useGithubStars(githubHref);
  const hasStars = typeof stars === 'number';
  const starsLabel = hasStars ? `, ${stars} ${stars === 1 ? 'star' : 'stars'}` : '';
  const menuButtonRef = useRef(null);
  const panelRef = useRef(null);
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

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const panel = panelRef.current;
    const focusables = panel ? Array.from(panel.querySelectorAll(FOCUSABLE)) : [];
    focusables[0]?.focus();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        menuButtonRef.current?.focus();
        return;
      }
      if (event.key !== 'Tab' || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onResize = () => {
      if (window.innerWidth >= 768) setOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open]);

  const closeMenu = () => {
    setOpen(false);
    menuButtonRef.current?.focus();
  };

  const handleDesktopSelect = useCallback((sectionId) => {
    if (sectionId) setActive(sectionId);
  }, []);

  const handleMobileSelect = useCallback((sectionId) => {
    if (sectionId) setActive(sectionId);
    setOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="container-wide pt-3.5">
        <div
          className={cn(
            'relative flex h-12 items-center justify-between gap-4 transition-transform duration-200 ease-out motion-reduce:transition-none',
            scrolled ? 'translate-y-5' : 'translate-y-0'
          )}
        >
          <div
            aria-hidden="true"
            className={cn(
              'nav-glass pointer-events-none absolute -inset-x-1.5 -inset-y-2.5 rounded-3xl shadow-elevated transition-opacity duration-200 ease-out motion-reduce:transition-none sm:-inset-x-2.5 lg:-inset-x-4',
              scrolled ? 'opacity-100' : 'opacity-0'
            )}
          />

          <div className="relative z-10 flex min-w-0 items-center gap-3">
            <Link
              to={brandHref}
              className="flex min-w-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              aria-label={`${brandName} home`}
            >
              <BrandMark
                name={brandName}
                iconClassName="h-[38px] w-[38px]"
                wordmarkClassName="text-[15px] font-semibold tracking-tight"
              />
            </Link>

            <span
              aria-hidden="true"
              className="hidden select-none text-sm font-medium text-text-subtle md:inline"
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

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setOpen((value) => !value)}
              className={cn(navIconButton, 'md:hidden')}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="public-mobile-menu"
            >
              {open ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="public-mobile-menu"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="container-wide md:hidden"
          >
            <div className="mt-3 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-3xl border border-border bg-surface/95 p-4 shadow-elevated backdrop-blur-xl">
              <div className="flex flex-col">
                {links.map((link) => {
                  const sectionId =
                    link.sectionId ?? (link.href?.startsWith('#') ? link.href.slice(1) : undefined);
                  return (
                    <NavItem
                      key={link.id ?? link.href ?? link.label}
                      item={link}
                      active={Boolean(sectionId) && active === sectionId}
                      onSelect={handleMobileSelect}
                      className="w-full rounded-lg px-3 py-3 hover:bg-bg-hover"
                    />
                  );
                })}

                <div className="my-2 h-px bg-border" />

                <ThemeToggle showLabel className="h-10 w-full justify-start rounded-[10px] bg-bg-elevated/70 hover:bg-bg-hover/80" />

                <a
                  href={githubHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={closeMenu}
                  className={cn(navButtonBase, navSecondary, mobileButton, 'mt-2')}
                >
                  <GithubIcon size={16} />
                  GitHub repo
                  {hasStars && (
                    <span
                      className="text-xs font-medium text-text-muted"
                      aria-hidden="true"
                    >
                      {formatCount(stars)}
                    </span>
                  )}
                </a>

                <Link
                  to={ctaHref}
                  onClick={closeMenu}
                  className={cn(navButtonBase, navPrimary, mobileButton, 'mt-2')}
                >
                  <GithubIcon size={16} />
                  {ctaLabel}
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
