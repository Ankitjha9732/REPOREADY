import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Home, Terminal } from 'lucide-react';
import { MarketingLayout } from '../../layouts/MarketingLayout';
import { Badge, Button } from '../../components/ui';
import { Logo } from '../../components/brand/Logo';
import FadeContent from '../../components/reactbits/FadeContent';

const backgroundStyle = {
  backgroundImage:
    'radial-gradient(ellipse 55% 50% at 50% 0%, color-mix(in srgb, var(--color-brand-600) 16%, transparent) 0%, transparent 70%), linear-gradient(to bottom, transparent 0%, var(--color-bg) 100%)',
};

export function NotFoundPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleBack = () => {
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <MarketingLayout>
      <section className="relative overflow-hidden bg-bg">
        <div className="pointer-events-none absolute inset-0" style={backgroundStyle} aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 flex select-none justify-center"
          aria-hidden="true"
        >
          <span className="font-mono text-[10rem] font-bold leading-none tracking-tighter text-brand-500/[0.05] sm:text-[16rem]">
            404
          </span>
        </div>

        <div className="relative mx-auto flex min-h-[72vh] max-w-2xl flex-col items-center justify-center px-4 pt-24 pb-20 text-center sm:px-6">
          <FadeContent duration={400} blur={false}>
            <div className="mb-6 flex justify-center">
              <Logo variant="mark" height={56} decorative={false} />
            </div>

            <Badge variant="neutral" size="lg" dot className="font-mono uppercase tracking-wider">
              Error 404
            </Badge>

            <h1 className="heading-1 mt-6 text-text">Page not found</h1>
            <p className="body-lg mx-auto mt-4 max-w-md text-text-muted">
              The page you&apos;re looking for doesn&apos;t exist or has been moved.
            </p>

            <div className="mt-6 flex justify-center">
              <p className="flex max-w-full items-center gap-2 rounded-lg border border-border/60 bg-bg-elevated/60 px-3 py-1.5 font-mono text-xs text-text-subtle">
                <Terminal className="h-3.5 w-3.5 shrink-0 text-brand-400" aria-hidden="true" />
                <span className="truncate">{pathname}</span>
              </p>
            </div>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/" className="w-full sm:w-auto">
                <Button variant="brand" size="lg" className="w-full sm:w-auto">
                  <Home className="h-4 w-4" aria-hidden="true" />
                  Go home
                </Button>
              </Link>
              <Button variant="outline" size="lg" className="w-full sm:w-auto" onClick={handleBack}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Go back
              </Button>
            </div>

            <p className="body-sm mt-8 text-text-subtle">
              Looking for your projects?{' '}
              <Link
                to="/dashboard"
                className="font-medium text-brand-400 underline-offset-4 transition-colors hover:text-brand-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg touch-target"
              >
                Go to your dashboard
              </Link>
            </p>
          </FadeContent>
        </div>
      </section>
    </MarketingLayout>
  );
}

export default NotFoundPage;
