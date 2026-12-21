import { useState } from 'react';
import { Outlet, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderGit2,
  BookOpen,
  Target,
  LogOut,
  ChevronDown,
  ExternalLink,
  Menu,
} from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { cn } from '../utils/cn';
import { Avatar, Dropdown, MorphMenu } from '../components/ui';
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
  const [logoVariant, setLogoVariant] = useState('wordmark');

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

  const mobileItems = [
    ...navItems.map((item) => ({
      id: item.to,
      type: 'link',
      label: item.label,
      icon: <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />,
      href: item.to,
      active: isActive(item.to),
    })),
    {
      id: '/preparation',
      type: 'link',
      label: 'Preparation',
      icon: <Target className="h-[18px] w-[18px]" aria-hidden="true" />,
      href: '/preparation',
      active: isActive('/preparation'),
    },
    { id: 'app-mobile-divider', type: 'divider' },
    ...(user
      ? [
          {
            id: 'account-header',
            type: 'header',
            label: user.username,
            sublabel: 'Signed in as',
            icon: (
              <Avatar
                src={user.avatar}
                name={user.username}
                alt={user.username}
                size="sm"
                className="h-7 w-7 shrink-0"
              />
            ),
          },
          {
            id: 'github-profile',
            type: 'link',
            label: 'GitHub profile',
            icon: <ExternalLink className="h-[18px] w-[18px]" aria-hidden="true" />,
            href: `https://github.com/${encodeURIComponent(user.username ?? '')}`,
            external: true,
          },
          {
            id: 'sign-out',
            type: 'button',
            label: 'Sign out',
            icon: <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />,
            variant: 'danger',
            onClick: handleLogout,
          },
        ]
      : []),
  ];

  return (
    <div data-theme="dark" className="flex min-h-svh flex-col bg-bg">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 min-[481px]:px-5 sm:px-6 lg:px-8">
          <Link
            to="/dashboard"
            className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg touch-target"
            aria-label="RepoReady home"
          >
              <Logo variant="wordmark" height={28} decorative className="-ml-[2px] max-md:ml-0" />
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
                    'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg touch-target',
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

          <div className="ml-auto flex min-w-0 items-center gap-2">
            {user && (
              <div className="max-md:hidden">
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
                      className="inline-flex min-w-0 items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 text-sm text-text-muted transition-all duration-200 hover:border-border-strong/70 hover:bg-bg-hover hover:text-text hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg touch-target"
                    >
                      <Avatar src={user.avatar} name={user.username} alt={user.username} size="sm" className="shrink-0" />
                      <span className="hidden min-w-0 max-w-[8rem] truncate font-medium text-text lg:inline lg:max-w-[10rem]">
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

            <MorphMenu
              key={pathname}
              label="Mobile"
              items={mobileItems}
              triggerIcon={<Menu className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
            />
          </div>
        </div>

      </header>

      <main className="flex-1 overflow-y-auto p-4 min-[481px]:p-5 sm:p-6 lg:p-8 min-[1921px]:mx-auto min-[1921px]:w-full min-[1921px]:max-w-[1760px]">
        <Outlet />
      </main>
    </div>
  );
}
