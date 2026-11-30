import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  FileCode2,
  Gauge,
  GitBranch,
  HelpCircle,
  Layers,
  LogOut,
  Network,
  Package,
  RefreshCw,
  Search,
  ServerCrash,
  ShieldAlert,
  Target,
  Workflow,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Progress,
  Spinner,
} from '../../components/ui';
import CountUp from '../../components/reactbits/CountUp';
import api from '../../services/api';
import { cn } from '../../utils/cn';

const analysisCapabilities = [
  { icon: GitBranch, label: 'Repository structure', description: 'Entry points, modules, and file layout.' },
  { icon: Layers, label: 'Technology stack', description: 'Languages, frameworks, databases, and tooling.' },
  { icon: Network, label: 'Architecture & data flows', description: 'Layers, boundaries, and how data moves.' },
  { icon: ShieldAlert, label: 'Risks & knowledge gaps', description: 'Weak spots and questions you should be ready for.' },
];

function getErrorDisplay(err) {
  const code = err.response?.data?.code;
  const message = err.response?.data?.error;
  const rateLimitReset = err.response?.data?.rateLimitReset;

  if (code === 'GITHUB_RATE_LIMITED') {
    const resetTime = rateLimitReset
      ? new Date(rateLimitReset * 1000).toLocaleTimeString()
      : null;
    return {
      message: resetTime
        ? `GitHub API rate limit exceeded. Try again after ${resetTime}.`
        : message || 'GitHub API rate limit exceeded. Please wait a few minutes and try again.',
      code,
      rateLimitReset,
    };
  }

  if (code === 'GITHUB_AUTH_EXPIRED') {
    return { message: 'GitHub authentication expired. Please log out and log back in.', code };
  }

  if (code === 'REPO_NOT_FOUND') {
    return { message: 'Repository not found or you do not have access to it.', code };
  }

  if (code === 'AI_PROVIDER_UNAVAILABLE') {
    return { message: 'AI analysis service is temporarily unavailable. Please try again later.', code };
  }

  return { message: message || err.message || 'Failed to analyze repository. Please try again later.', code };
}

function getErrorPresentation(code) {
  if (code === 'GITHUB_RATE_LIMITED') {
    return {
      icon: Clock,
      title: 'Rate limit exceeded',
      tone: 'bg-warning-500/15 text-warning-400 ring-warning-500/30',
    };
  }
  if (code === 'GITHUB_AUTH_EXPIRED') {
    return {
      icon: LogOut,
      title: 'Authentication expired',
      tone: 'bg-danger-500/15 text-danger-400 ring-danger-500/30',
    };
  }
  if (code === 'REPO_NOT_FOUND') {
    return {
      icon: Search,
      title: 'Repository not found',
      tone: 'bg-bg-hover text-text-muted ring-border-strong',
    };
  }
  if (code === 'AI_PROVIDER_UNAVAILABLE') {
    return {
      icon: ServerCrash,
      title: 'AI service unavailable',
      tone: 'bg-brand-500/15 text-brand-300 ring-brand-500/30',
    };
  }
  return {
    icon: AlertCircle,
    title: 'Unable to analyze repository',
    tone: 'bg-danger-500/15 text-danger-400 ring-danger-500/30',
  };
}

function MetricCard({ label, value, hint, icon: Icon }) {
  return (
    <Card variant="subtle" padding="sm" className="flex flex-col">
      <div className="flex items-center justify-between gap-3">
        <p className="caption text-text-subtle">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500/10 text-brand-400 ring-1 ring-inset ring-brand-500/20">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className="heading-3 mt-3 font-mono tabular-nums text-text">
        {value == null ? (
          <span className="text-text-subtle">&mdash;</span>
        ) : (
          <CountUp to={value} duration={1.1} />
        )}
      </p>
      <p className="body-sm mt-1 text-text-subtle">{hint}</p>
    </Card>
  );
}

function CoverageRow({ icon: Icon, label, value }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <span className="inline-flex items-center gap-2 text-sm text-text-muted">
        <Icon className="h-4 w-4 text-text-subtle" aria-hidden="true" />
        {label}
      </span>
      <span className="font-mono text-sm tabular-nums text-text">{value}</span>
    </li>
  );
}

export function RepositoryAnalysisPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [errorInfo, setErrorInfo] = useState(null);

  const loadAnalysis = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setErrorInfo(null);
    try {
      const response = await api.post(`/api/repositories/${id}/analyze`);
      setAnalysis(response.data);
    } catch (err) {
      console.error('Failed to analyze repository:', err);
      const errorDisplay = getErrorDisplay(err);
      setError(errorDisplay.message);
      setErrorInfo(errorDisplay);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadAnalysis();
  }, [loadAnalysis]);

  if (loading && !analysis) {
    return (
      <div className="mx-auto max-w-3xl space-y-8 animate-fade-in">
        <header>
          <p className="caption text-text-subtle">Analysis</p>
          <h1 className="heading-3 mt-1 text-text">Analyzing repository</h1>
          <p className="body mt-1 text-text-muted">
            Traversing the file tree, detecting technologies, and mapping the architecture.
          </p>
        </header>

        <Card variant="default">
          <div className="flex flex-col items-center py-2 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-500/10 ring-1 ring-inset ring-brand-500/20">
              <Spinner size="lg" label="Analyzing repository" />
            </div>
            <h2 className="heading-4 mt-5 text-text">Running deep analysis</h2>
            <p className="body mt-1 max-w-md text-text-muted">
              This usually takes under a minute. Keep this tab open while we work through the codebase.
            </p>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {analysisCapabilities.map(({ icon: Icon, label, description }) => (
              <div
                key={label}
                className="flex items-start gap-3 rounded-lg border border-border bg-bg-elevated p-3"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bg-hover text-text-subtle ring-1 ring-inset ring-border">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium text-text">{label}</p>
                  <p className="body-sm text-text-subtle">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (error) {
    const { icon: ErrorIcon, title, tone } = getErrorPresentation(errorInfo?.code);
    const authExpired = errorInfo?.code === 'GITHUB_AUTH_EXPIRED';

    return (
      <div className="mx-auto max-w-2xl space-y-8 animate-fade-in">
        <header>
          <p className="caption text-text-subtle">Analysis</p>
          <h1 className="heading-3 mt-1 text-text">Analysis couldn&rsquo;t run</h1>
          <p className="body mt-1 text-text-muted">
            We hit a problem while analyzing this repository.
          </p>
        </header>

        <Card variant="default" className="text-center">
          <div
            className={cn(
              'mx-auto flex h-14 w-14 items-center justify-center rounded-xl ring-1 ring-inset',
              tone
            )}
          >
            <ErrorIcon className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="heading-4 mt-4 text-text">{title}</h2>
          <p className="body mx-auto mt-2 max-w-md text-text-muted">{error}</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            {authExpired ? (
              <Button onClick={() => navigate('/login')}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Log in again
              </Button>
            ) : (
              <Button onClick={loadAnalysis}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry analysis
              </Button>
            )}
            <Button variant="outline" onClick={() => navigate('/repositories')}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to repositories
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="mx-auto max-w-2xl space-y-8 animate-fade-in">
        <header>
          <p className="caption text-text-subtle">Analysis</p>
          <h1 className="heading-3 mt-1 text-text">No analysis data</h1>
        </header>
        <EmptyState
          icon={FileCode2}
          title="Nothing to show yet"
          description="Start a new analysis from your repositories page."
          action={
            <Button variant="outline" onClick={() => navigate('/repositories')}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to repositories
            </Button>
          }
        />
      </div>
    );
  }

  const repoName = analysis.repositoryName || 'Unknown repository';
  const repoFullName = analysis.repositoryFullName || 'unknown/repo';
  const readiness = analysis.readinessScore ?? analysis.aiReport?.readinessScore ?? 0;
  const technologies = analysis.technologies ?? [];
  const dependencies = analysis.dependencies ?? [];
  const dataFlows = analysis.dataFlows ?? [];
  const risks = analysis.risks ?? [];
  const knowledgeGaps = analysis.knowledgeGaps ?? [];
  const importantFiles = analysis.importantFiles ?? [];
  const attackPoints = analysis.attackPoints ?? [];
  const metadata = analysis.metadata ?? {};

  return (
    <div className="mx-auto max-w-5xl space-y-8 animate-fade-in">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="caption text-text-subtle">Analysis</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="heading-3 truncate text-text">{repoName}</h1>
            <Badge variant="success" dot>
              Analysis complete
            </Badge>
          </div>
          <p className="body mt-1 truncate font-mono text-text-subtle">{repoFullName}</p>
        </div>
        <Button variant="outline" onClick={() => navigate('/repositories')}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to repositories
        </Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card variant="subtle" padding="sm" className="flex flex-col">
          <div className="flex items-center justify-between gap-3">
            <p className="caption text-text-subtle">Readiness</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500/10 text-brand-400 ring-1 ring-inset ring-brand-500/20">
              <Gauge className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="heading-3 mt-3 font-mono tabular-nums text-text">
            <CountUp to={readiness} duration={1.1} suffix="%" />
          </p>
          <Progress
            value={readiness}
            size="sm"
            tone={readiness >= 80 ? 'success' : 'brand'}
            className="mt-2"
            label="Readiness score"
          />
          <p className="body-sm mt-2 text-text-subtle">Interview readiness score</p>
        </Card>
        <MetricCard
          label="Technologies"
          value={technologies.length}
          hint="Detected in the codebase"
          icon={Layers}
        />
        <MetricCard
          label="Dependencies"
          value={dependencies.length}
          hint="Across manifests and lockfiles"
          icon={Package}
        />
        <MetricCard
          label="Files analyzed"
          value={metadata.filesAnalyzed ?? null}
          hint={
            metadata.filesSkipped != null
              ? `${metadata.filesSkipped} skipped`
              : 'Scanned during analysis'
          }
          icon={FileCode2}
        />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Card variant="default" className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Architecture overview</CardTitle>
              <CardDescription>How the codebase is organized.</CardDescription>
            </div>
            <Network className="h-5 w-5 text-brand-400" aria-hidden="true" />
          </CardHeader>
          <p className="body whitespace-pre-line text-text-muted">
            {analysis.architecture || 'No architecture summary was returned for this repository.'}
          </p>

          {technologies.length > 0 && (
            <div className="mt-5">
              <p className="caption text-text-subtle">Detected stack</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {technologies.slice(0, 12).map((tech) => (
                  <Badge key={tech} variant="outline" size="sm">
                    {tech}
                  </Badge>
                ))}
                {technologies.length > 12 && (
                  <Badge variant="neutral" size="sm">
                    +{technologies.length - 12} more
                  </Badge>
                )}
              </div>
            </div>
          )}

          {dataFlows.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <p className="caption text-text-subtle">Key data flows</p>
              <ul className="mt-2 space-y-1.5">
                {dataFlows.slice(0, 3).map((flow, index) => (
                  <li key={index} className="body-sm text-text-muted">
                    {flow}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card variant="default">
          <CardHeader>
            <div>
              <CardTitle>Coverage</CardTitle>
              <CardDescription>What the analysis mapped.</CardDescription>
            </div>
          </CardHeader>
          <ul className="divide-y divide-border">
            <CoverageRow icon={Workflow} label="Data flows" value={dataFlows.length} />
            <CoverageRow icon={ShieldAlert} label="Risks" value={risks.length} />
            <CoverageRow icon={HelpCircle} label="Knowledge gaps" value={knowledgeGaps.length} />
            <CoverageRow icon={FileCode2} label="Important files" value={importantFiles.length} />
            <CoverageRow icon={Target} label="Attack points" value={attackPoints.length} />
          </ul>
        </Card>
      </div>

      <Card variant="subtle" className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <CardTitle>Put this analysis to work</CardTitle>
          <CardDescription className="mt-1">
            Review the full X-Ray, build a preparation plan, or start a mock interview.
          </CardDescription>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Link to={`/repository/${id}/xray`} className="w-full sm:w-auto">
            <Button variant="outline" fullWidth>
              View full X-Ray
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
          <Link to={`/repository/${id}/prepare`} className="w-full sm:w-auto">
            <Button variant="secondary" fullWidth>
              Preparation plan
            </Button>
          </Link>
          <Link to={`/repository/${id}/defend`} className="w-full sm:w-auto">
            <Button fullWidth>
              <Target className="h-4 w-4" aria-hidden="true" />
              Mock interview
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default RepositoryAnalysisPage;
