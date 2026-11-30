import { Link } from 'react-router-dom';
import { BrandMark } from '../brand/BrandMark';

export function SiteHeader({ children }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/50 bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5" aria-label="RepoReady home">
          <BrandMark wordmarkClassName="text-lg" />
        </Link>
        {children}
      </div>
    </header>
  );
}