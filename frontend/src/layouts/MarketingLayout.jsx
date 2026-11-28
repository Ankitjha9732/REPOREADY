import { Link } from 'react-router-dom';
import { cn } from '../utils/cn';
import { GithubIcon } from '../components/icons/GithubIcon';
import { buttonVariants } from '../components/ui';

export function MarketingLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="sticky top-0 z-30 border-b border-border/50 bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5" aria-label="RepoReady home">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
              R
            </span>
            <span className="text-lg font-semibold tracking-tight text-text">RepoReady</span>
          </Link>
          <nav className="hidden items-center gap-2 md:flex">
            <Link
              to="/login"
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all',
                'text-text-muted hover:text-text hover:bg-bg-hover'
              )}
            >
              <GithubIcon className="h-4 w-4" aria-hidden="true" />
              Sign In
            </Link>
            <Link to="/login" className={buttonVariants({ variant: 'brand' })}>
              <GithubIcon className="h-4 w-4" aria-hidden="true" />
              Get Started
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border/50 bg-bg-elevated/50">
        <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-sm text-text-muted">
            © {new Date().getFullYear()} RepoReady. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}