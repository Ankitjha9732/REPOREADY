import { GithubIcon } from '../../components/icons/GithubIcon';
import { ShieldCheck } from 'lucide-react';
import { Button, Card, Input } from '../../components/ui';
import { cn } from '../../utils/cn';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:5002';

export function LoginPage() {
  const handleGitHubLogin = (selectAccount = false) => {
    const params = selectAccount ? '?selectAccount=true' : '';
    window.location.href = `${BACKEND_URL}/api/auth/github/login${params}`;
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-16">
      <Card variant="glass-strong" className="w-full max-w-md" padding="lg">
        <div className="text-center mb-8">
          <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-600">
            <span className="text-xl font-bold text-white">R</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Sign in to RepoReady</h1>
          <p className="mt-2 text-sm text-text-muted">
            Know your code before you defend it.
          </p>
        </div>

        <div className="space-y-4">
          <Button
            onClick={() => handleGitHubLogin(false)}
            className="w-full"
            size="lg"
            fullWidth
          >
            <GithubIcon className="h-5 w-5" aria-hidden="true" />
            Continue with GitHub
          </Button>

          <button
            type="button"
            onClick={() => handleGitHubLogin(true)}
            className="w-full rounded-lg px-4 py-3 text-sm font-medium text-text-muted transition-colors hover:bg-bg-hover hover:text-text"
          >
            Use another GitHub account
          </button>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-lg bg-bg-elevated/50 p-4 border border-border/50">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" aria-hidden="true" />
          <div className="text-left">
            <p className="text-sm font-medium text-text">Secure by design</p>
            <p className="mt-1 text-xs text-text-muted">
              RepoReady requests read access to analyze your code. You control which repositories are analyzed.
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-text-muted">
          By continuing you agree to the Terms of Service and Privacy Policy.
        </p>
      </Card>
    </div>
  );
}

export default LoginPage;