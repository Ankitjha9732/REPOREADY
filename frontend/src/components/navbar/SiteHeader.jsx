import { Link } from 'react-router-dom';
import { GithubIcon } from '../components/icons/GithubIcon';
import { Button } from '../components/ui';
import { cn } from '../utils/cn';

export function SiteHeader({ children }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/50 bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5" aria-label="RepoReady home">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
            R
          </span>
          <span className="text-lg font-semibold tracking-tight text-text">RepoReady</span>
        </Link>
        {children}
      </div>
    </header>
  );
}