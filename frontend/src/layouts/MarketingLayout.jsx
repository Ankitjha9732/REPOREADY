import { PublicNavbar } from '../components/navbar/PublicNavbar';

export function MarketingLayout({ children }) {
  return (
    <div className="flex min-h-svh flex-col overflow-x-hidden bg-bg">
      <PublicNavbar />
      <main className="flex-1">{children}</main>
      <footer className="landing-band border-t border-border/50 bg-bg-elevated/50">
        <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-sm text-text-muted">
            © {new Date().getFullYear()} RepoReady. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
