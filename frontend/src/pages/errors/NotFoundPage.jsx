import { Link } from 'react-router-dom';
import { Home, Search } from 'lucide-react';
import { MarketingLayout } from '../../layouts/MarketingLayout';
import { Button } from '../../components/ui';

export function NotFoundPage() {
  return (
    <MarketingLayout>
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="text-center">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-500/15">
            <Search className="h-10 w-10 text-brand-500" aria-hidden="true" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-text">404</h1>
          <p className="mt-2 text-lg text-text-muted">Page not found</p>
          <p className="mt-2 max-w-sm mx-auto text-text-muted">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link to="/">
              <Button>
                <Home className="h-4 w-4 mr-2" /> Go Home
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline">
                <Search className="h-4 w-4 mr-2" /> Sign In
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </MarketingLayout>
  );
}

export default NotFoundPage;