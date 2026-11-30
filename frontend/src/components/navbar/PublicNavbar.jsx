import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { buttonVariants } from '../ui';
import { BrandMark } from '../brand/BrandMark';
import { GithubIcon } from '../icons/GithubIcon';
import { ThemeToggle } from '../theme/ThemeToggle';
import { cn } from '../../utils/cn';

const links = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'features', label: 'Features' },
  { id: 'example', label: 'Example' },
];

const FOCUSABLE = 'a[href], button:not([disabled]):not([tabindex="-1"])';

export function PublicNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState(null);
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const panelRef = useRef(null);
  const ratiosRef = useRef(new Map());

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const sections = links.map((link) => document.getElementById(link.id)).filter(Boolean);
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
  }, []);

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

  return (
    <div className="fixed inset-x-0 top-4 z-50">
      <div className="container-wide relative">
        <nav
          aria-label="Primary"
          className={cn(
            'grid h-12 w-full grid-cols-[1fr_auto_1fr] items-center rounded-full border border-border bg-bg/70 px-4 shadow-card backdrop-blur-md transition-all duration-300',
            scrolled && 'bg-bg/85 shadow-elevated'
          )}
        >
          <Link
            to="/"
            className="flex min-w-0 justify-self-start rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            aria-label="RepoReady home"
          >
            <BrandMark hideWordmarkOnMobile />
          </Link>

          <div className="hidden items-center justify-self-center gap-2 md:flex">
            {links.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={() => setActive(link.id)}
                aria-current={active === link.id ? 'location' : undefined}
                className={cn(
                  'relative whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                  active === link.id
                    ? 'text-text'
                    : 'text-text-muted hover:bg-bg-hover hover:text-text'
                )}
              >
                {active === link.id && (
                  <motion.span
                    layoutId="public-nav-active"
                    className="absolute inset-0 rounded-full bg-accent-soft ring-1 ring-inset ring-accent-ring"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative">{link.label}</span>
              </a>
            ))}
          </div>

          <div className="flex items-center justify-self-end gap-2">
            <div className="hidden items-center gap-2 md:flex">
              <ThemeToggle />
              <Link
                to="/login"
                className={cn(
                  buttonVariants({ variant: 'ghost', size: 'sm' }),
                  'rounded-full text-sm text-text hover:bg-bg-hover'
                )}
              >
                Sign in
              </Link>
              <Link
                to="/login"
                className={cn(buttonVariants({ variant: 'brand', size: 'sm' }), 'rounded-full')}
              >
                <GithubIcon size={16} />
                Connect GitHub
              </Link>
            </div>

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-bg-elevated/60 text-text transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg md:hidden"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="public-mobile-menu"
            >
              {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </nav>

        <AnimatePresence>
          {open && (
            <motion.div
              id="public-mobile-menu"
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="mt-2 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-border bg-bg/95 p-3 shadow-elevated backdrop-blur-md md:hidden"
            >
              <div className="flex flex-col">
                {links.map((link) => (
                  <a
                    key={link.id}
                    href={`#${link.id}`}
                    onClick={closeMenu}
                    className="rounded-xl px-3 py-3 text-sm font-medium text-text-muted transition-colors hover:bg-bg-hover hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring"
                  >
                    {link.label}
                  </a>
                ))}
                <div className="my-2 h-px bg-border" />
                <div className="rounded-xl border border-border/60 bg-bg-elevated/40 p-2">
                  <ThemeToggle showLabel className="w-full justify-start" />
                </div>
                <div className="my-2 h-px bg-border" />
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }), 'justify-start rounded-xl')}
                >
                  Sign in
                </Link>
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className={cn(buttonVariants({ variant: 'brand', size: 'lg' }), 'mt-1 rounded-xl')}
                >
                  <GithubIcon size={16} />
                  Connect GitHub
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
