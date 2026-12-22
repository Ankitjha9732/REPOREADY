import { useState } from 'react';
import { GithubIcon } from '../../components/icons/GithubIcon';
import { Logo } from '../../components/brand/Logo';
import { ShieldCheck } from 'lucide-react';
import { Button, Card, ErrorState } from '../../components/ui';
import FadeContent from '../../components/reactbits/FadeContent';
import { API_BASE_URL } from '../../config/api';

const backgroundStyle = {
  backgroundImage:
    'radial-gradient(ellipse 60% 55% at 50% 0%, color-mix(in srgb, var(--color-brand-600) 18%, transparent) 0%, transparent 70%), linear-gradient(to bottom, transparent 0%, var(--color-bg) 100%)',
};

const LOGIN_ERROR_MESSAGES = {
  state: {
    title: 'Sign-in link was stale',
    message: 'Your sign-in attempt timed out or was opened twice. Try again to continue with GitHub.',
  },
  denied: {
    title: 'GitHub access not granted',
    message: 'RepoReady needs your permission to read your GitHub profile. Try again and approve access to continue.',
  },
  github: {
    title: 'GitHub sign-in failed',
    message: 'GitHub did not complete the sign-in. Try again, or use another GitHub account.',
  },
  session: {
    title: 'Sign-in session expired',
    message: 'Your browser session ended before GitHub redirected back. Try again to continue.',
  },
  server: {
    title: 'Sign-in unavailable',
    message: 'RepoReady could not finish signing you in right now. Try again in a moment.',
  },
};

const DEFAULT_LOGIN_ERROR = {
  title: 'Sign-in failed',
  message: "We couldn't sign you in with GitHub. Please try again.",
};

export function LoginPage() {
  const searchParams = new URLSearchParams(window.location.search);
  const returnTo = searchParams.get('from');
  const errorCode = searchParams.get('error');
  const [error, setError] = useState(() =>
    errorCode ? (LOGIN_ERROR_MESSAGES[errorCode] ?? DEFAULT_LOGIN_ERROR) : null
  );
  const expired = searchParams.get('reason') === 'expired';

  const handleGitHubLogin = (selectAccount = false) => {
    const params = new URLSearchParams();
    if (selectAccount) params.set('selectAccount', 'true');
    if (returnTo) params.set('from', returnTo);
    const query = params.toString();
    window.location.href = `${API_BASE_URL}/api/auth/github/login${query ? `?${query}` : ''}`;
  };

  const handleRetry = () => {
    setError(null);
    window.history.replaceState(null, '', window.location.pathname);
    handleGitHubLogin(false);
  };

  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-bg px-4 py-16">
      <div className="pointer-events-none absolute inset-0" style={backgroundStyle} aria-hidden="true" />

      <FadeContent className="relative w-full max-w-md" duration={400} blur={false}>
        <Card variant="elevated" padding="lg" className="w-full">
          <div className="mb-8 text-center">
            <Logo variant="mark" height={52} className="mx-auto mb-6" decorative={false} />
            <h1 className="heading-4 text-text">Sign in to RepoReady</h1>
            <p className="body mt-2 text-text-muted">Know your code before you defend it.</p>
          </div>

          {expired && (
            <ErrorState
              className="mb-6 px-4 py-6"
              title="Session expired"
              message="Your session has expired. Sign in again to pick up where you left off."
            />
          )}

          {error && (
            <ErrorState
              className="mb-6 px-4 py-6"
              title={error.title}
              message={error.message}
              onRetry={handleRetry}
            />
          )}

          <div className="space-y-4">
            <Button
              variant="brand"
              size="lg"
              fullWidth
              className="shadow-glow"
              onClick={() => handleGitHubLogin(false)}
            >
              <GithubIcon size={20} />
              Continue with GitHub
            </Button>

            <button
              type="button"
              onClick={() => handleGitHubLogin(true)}
              className="w-full rounded-lg px-4 py-3 text-sm font-medium text-text-muted transition-colors hover:bg-bg-hover hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
              Use another GitHub account
            </button>
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-lg border border-border/50 bg-bg-elevated/50 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" aria-hidden="true" />
            <div className="text-left">
              <p className="text-sm font-medium text-text">Secure by design</p>
              <p className="body-sm mt-1 text-text-muted">
                RepoReady requests read access to analyze your code. You control which repositories are analyzed.
              </p>
            </div>
          </div>

          <p className="body-sm mt-6 text-center text-text-muted">
            By continuing you agree to the Terms of Service and Privacy Policy.
          </p>
        </Card>
      </FadeContent>
    </div>
  );
}

export default LoginPage;
