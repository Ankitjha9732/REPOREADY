import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderGit2,
  BookOpen,
  Target,
  LogOut,
  Menu,
  X,
  ChevronDown,
  ExternalLink,
} from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { cn } from '../utils/cn';
import { Avatar, Button, Dropdown } from '../components/ui';
import { Logo } from '../components/brand/Logo';
import { useAuth } from '../hooks/useAuth';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/repositories', label: 'Repositories', icon: FolderGit2 },
  { to: '/analyses', label: 'Analyses', icon: BookOpen },
];

export function AppLayout() {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const reduceMotion = useReducedMotion();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const headerRef = useRef(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onPointerDown = (event) => {
      if (!headerRef.current?.contains(event.target)) setMobileOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    await logout();
  };

  const userMenuItems = [
    {
      label: 'GitHub profile',
      icon: <ExternalLink className="h-4 w-4" />,
      href: `https://github.com/${encodeURIComponent(user?.username ?? '')}`,
      external: true,
    },
    { divider: true },
    { label: 'Sign out', icon: <LogOut className="h-4 w-4" />, onClick: handleLogout, danger: true },
  ];

  const isActive = (to) => pathname === to || pathname.startsWith(`${to}/`);

  return (
    <div data-theme="dark" className="flex min-h-screen flex-col bg-bg">
      <header ref={headerRef} className="sticky top-0 z-40 border-b border-border/60 bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            to="/dashboard"
            className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            aria-label="RepoReady home"
          >
            <Logo variant="wordmark" height={28} decorative className="-ml-[2px]" />
          </Link>

          <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Primary">
            {navItems.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                    active
                      ? 'bg-brand-500/10 text-brand-300'
                      : 'text-text-muted hover:bg-bg-hover hover:text-text'
                  )}
                >
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {user && (
              <div>
                <Dropdown
                  align="end"
                  header={
                    <div className="min-w-0">
                      <p className="text-xs text-text-muted">Signed in as</p>
                      <p className="mt-0.5 truncate text-sm font-medium text-text">{user.username}</p>
                      {user.email && (
                        <p className="mt-0.5 truncate text-xs text-text-muted">{user.email}</p>
                      )}
                    </div>
                  }
                  trigger={
                    <button
                      type="button"
                      className="inline-flex min-w-0 items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 text-sm text-text-muted transition-all duration-200 hover:border-border-strong/70 hover:bg-bg-hover hover:text-text hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                    >
                      <Avatar src={user.avatar} name={user.username} alt={user.username} size="sm" className="shrink-0" />
                      <span className="hidden min-w-0 max-w-[6rem] truncate font-medium text-text min-[380px]:inline sm:max-w-[8rem] lg:max-w-[10rem]">
                        {user.username}
                      </span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 text-text-subtle transition-transform duration-200',
                          !reduceMotion && 'group-data-[state=open]:rotate-180'
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  }
                  items={userMenuItems}
                />
              </div>
            )}

            <Button
              ref={menuButtonRef}
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen((value) => !value)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              aria-controls="app-mobile-menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {mobileOpen && (
          <div
            id="app-mobile-menu"
            className="absolute inset-x-0 top-16 border-t border-border/60 bg-bg/95 shadow-elevated backdrop-blur-md md:hidden"
          >
            <nav className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-3 sm:px-6" aria-label="Mobile primary">
              {navItems.map((item) => {
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                      active
                        ? 'bg-brand-500/10 text-brand-300'
                        : 'text-text-muted hover:bg-bg-hover hover:text-text'
                    )}
                  >
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
              <Link
                to="/preparation"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-text-muted transition-colors hover:bg-bg-hover hover:text-text"
              >
                <Target className="h-4 w-4" aria-hidden="true" />
                Preparation
              </Link>
              <div className="my-1 h-px bg-border" />
              <div className="flex items-center justify-between gap-3 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  {user && <Avatar src={user.avatar} name={user.username} alt={user.username} size="sm" />}
                  <span className="truncate text-sm font-medium text-text">{user?.username ?? 'Account'}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  className="text-danger-400 hover:bg-danger-500/10 hover:text-danger-300"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </Button>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
