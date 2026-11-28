import { useState } from 'react';
import { Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderGit2,
  BookOpen,
  Target,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  User,
  Shield,
} from 'lucide-react';
import { cn } from '../utils/cn';
import { Button } from '../components/ui';
import { Avatar } from '../components/ui';
import { Dropdown } from '../components/ui';
import { useAuth } from '../hooks/useAuth';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, shortcut: '1' },
  { to: '/repositories', label: 'Repositories', icon: FolderGit2, shortcut: '2' },
  { to: '/analyses', label: 'Analyses', icon: BookOpen, shortcut: '3' },
  { to: '/preparation', label: 'Preparation', icon: Target, shortcut: '4' },
];

export function AppLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const userMenuItems = [
    { label: 'Profile', icon: <User className="h-4 w-4" />, onClick: () => navigate('/settings') },
    { label: 'Settings', icon: <Settings className="h-4 w-4" />, onClick: () => navigate('/settings') },
    { divider: true },
    { label: 'Log out', icon: <LogOut className="h-4 w-4" />, onClick: handleLogout, danger: true },
  ];

  return (
    <div className="flex min-h-screen bg-bg">
      {/* Mobile sidebar overlay */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed lg:relative z-50 flex h-full w-64 flex-col border-r border-border bg-bg-elevated transition-all duration-300 ease-out',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          mobileSidebarOpen && 'translate-x-0'
        )}
        aria-label="Main navigation"
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Link to="/dashboard" className="flex items-center gap-2.5" aria-label="RepoReady home">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
              R
            </span>
            <span className={cn('text-lg font-semibold tracking-tight text-text transition-opacity', !sidebarOpen && 'opacity-0')}>
              RepoReady
            </span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-1" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = pathname === item.to || pathname.startsWith(item.to + '/');
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  active
                    ? 'bg-brand-500/15 text-brand-400 border border-brand-500/30'
                    : 'text-text-muted hover:bg-bg-hover hover:text-text',
                  !sidebarOpen && 'justify-center px-2'
                )}
                title={!sidebarOpen ? item.label : undefined}
              >
                <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className={cn('truncate transition-opacity', !sidebarOpen && 'opacity-0')}>{item.label}</span>
                {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden="true" />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-4">
          <div className="space-y-2">
            <Link
              to="/settings"
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all',
                'text-text-muted hover:bg-bg-hover hover:text-text',
                !sidebarOpen && 'justify-center px-2'
              )}
              title={!sidebarOpen ? 'Settings' : undefined}
            >
              <Settings className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className={cn('truncate transition-opacity', !sidebarOpen && 'opacity-0')}>Settings</span>
            </Link>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border/50 bg-bg/80 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="hidden lg:flex"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {sidebarOpen ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          </Button>

          <div className="flex-1" />

          <div className="flex items-center gap-2">
            <Dropdown trigger={<User className="h-5 w-5 text-text-muted" />} items={userMenuItems} align="end" />
            {user && (
              <div className="hidden lg:flex items-center gap-3">
                <Avatar
                  src={user.avatar}
                  name={user.username}
                  size="sm"
                  alt={user.username}
                />
                <div className="text-left">
                  <p className="text-sm font-medium text-text">{user.username}</p>
                  <p className="text-xs text-text-muted">Developer</p>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}