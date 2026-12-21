import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  FolderGit2,
  Layers,
  Lightbulb,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Skeleton,
  SkeletonCard,
} from '../../components/ui';
import CountUp from '../../components/reactbits/CountUp';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';
import { mapWithConcurrency } from '../../utils/concurrency';
import { unwrapAnalysisPayload } from '../../utils/analysisPayload';

const statusTone = {
  completed: 'success',
  processing: 'warning',
  pending: 'neutral',
  failed: 'danger',
};

const statusLabel = {
  completed: 'Completed',
  processing: 'Analyzing',
  pending: 'Not analyzed',
  failed: 'Failed',
};

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function StatCard({ label, value, suffix, hint, icon: Icon }) {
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
          <CountUp to={value} duration={1.1} suffix={suffix} />
        )}
      </p>
      <p className="body-sm mt-1 text-text-subtle">{hint}</p>
    </Card>
  );
}

function RepositoryRow({ repository, project }) {
  const status = project?.analysis?.analysisStatus ?? 'pending';
  const readinessScore = project?.analysis?.aiReport?.readinessScore ?? project?.analysis?.readinessScore ?? 0;
  const isComplete = status === 'completed';
  const href = isComplete
    ? `/repository/${repository.id}/xray`
    : `/repository/${repository.id}/analyze`;

  return (
    <li>
      <Link
        to={href}
        className="group -mx-3 flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bg-hover text-text-subtle ring-1 ring-inset ring-border transition-colors group-hover:text-brand-300">
          <FolderGit2 className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium text-text">{repository.name}</p>
            <Badge variant={statusTone[status]} size="sm" dot>
              {statusLabel[status]}
            </Badge>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-subtle">
            {repository.language && <span>{repository.language}</span>}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {formatDate(repository.updatedAt)}
            </span>
            {isComplete && readinessScore > 0 && <span>{readinessScore}% ready</span>}
          </div>
        </div>
        <ArrowUpRight
          className="h-4 w-4 shrink-0 text-text-subtle opacity-0 transition-opacity group-hover:opacity-100 max-lg:opacity-100"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}

function NextStepCard({ step }) {
  const Icon = step.icon;
  return (
    <Card
      variant="default"
      className="relative overflow-hidden border-brand-500/20 bg-gradient-to-br from-brand-500/[0.08] via-bg-card to-bg-card"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300 ring-1 ring-inset ring-brand-500/30">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="caption text-brand-300">Next step</p>
            <h2 className="heading-5 mt-1 text-text">{step.title}</h2>
            <p className="body mt-1 max-w-xl text-text-muted">{step.description}</p>
          </div>
        </div>
        <Link to={step.to} className="shrink-0">
          <Button>
            {step.cta}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      </div>
    </Card>
  );
}

function QuickActions({ projects }) {
  const completed = projects.filter((project) => project.analysis?.analysisStatus === 'completed');

  return (
    <Card variant="default">
      <CardHeader>
        <div>
          <CardTitle>Quick actions</CardTitle>
          <CardDescription>Jump into interview prep.</CardDescription>
        </div>
        <Lightbulb className="h-5 w-5 text-brand-400" aria-hidden="true" />
      </CardHeader>
      {completed.length === 0 ? (
        <p className="body text-text-muted">Analyze a repository to unlock mock interviews.</p>
      ) : (
        <ul className="space-y-1">
          {completed.slice(0, 3).map((project) => (
            <li key={project.repository.id}>
              <Link
                to={`/repository/${project.repository.id}/defend`}
                className="group -mx-3 flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-bg-hover text-text-subtle ring-1 ring-inset ring-border transition-colors group-hover:text-brand-300">
                  <Target className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">Defend {project.repository.name}</p>
                  <p className="text-xs text-text-subtle">Mock interview</p>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-text-subtle transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 border-t border-border pt-4">
        <Link
          to="/preparation"
          className="group inline-flex items-center gap-2 text-sm font-medium link-muted touch-target"
        >
          Open preparation plan
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-3 h-8 w-64" />
        <Skeleton className="mt-2 h-4 w-80 max-w-full" />
      </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-28" />
          <div className="grid grid-cols-1 gap-6 max-md:gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SkeletonCard className="h-72" />
        </div>
        <SkeletonCard className="h-72" />
      </div>
    </div>
  );
}

export function Dashboard() {
  const { user } = useAuth();

  const {
    data: repositories = [],
    isLoading: reposLoading,
    isError: reposError,
    refetch: refetchRepositories,
  } = useQuery({
    queryKey: ['repositories'],
    queryFn: async () => {
      const res = await api.get('/api/repositories');
      return res.data;
    },
  });

  const { data: analysesData, isLoading: analysesLoading } = useQuery({
    queryKey: ['dashboard-analyses', repositories.map(r => r.id).join(',')],
    queryFn: async () => {
      const targets = repositories.slice(0, 20);
      const analyzable = targets.filter(
        (repo) => repo.analysisStatus !== 'not_analyzed' && repo.analysisStatus !== 'unknown'
      );
      const fetched = await mapWithConcurrency(analyzable, 3, async (repo) => {
        try {
          const analysisRes = await api.get(`/api/repositories/${repo.id}/analysis`);
          return { repository: repo, analysis: unwrapAnalysisPayload(analysisRes.data) };
        } catch {
          return { repository: repo, analysis: null };
        }
      });
      const byId = new Map(fetched.map((item) => [item.repository.id, item]));
      return targets.map((repo) => byId.get(repo.id) ?? { repository: repo, analysis: null });
    },
    enabled: repositories.length > 0,
  });

  const projects = analysesData ?? [];
  const loading = reposLoading || analysesLoading;

  const completedCount = projects.filter((p) => p.analysis?.analysisStatus === 'completed').length;
  const totalTech = new Set(projects.flatMap((p) => p.analysis?.technologies ?? [])).size;
  const totalDeps = projects.reduce((sum, p) => sum + (p.analysis?.dependencies.length ?? 0), 0);
  const avgReadiness = completedCount > 0
    ? Math.round(projects.filter(p => p.analysis?.analysisStatus === 'completed').reduce((sum, p) => sum + (p.analysis?.aiReport?.readinessScore ?? p.analysis?.readinessScore ?? 0), 0) / completedCount)
    : 0;

  const projectById = new Map(projects.map((project) => [project.repository.id, project]));
  const recentRepositories = [...repositories]
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .slice(0, 5);
  const completedProjects = projects.filter((p) => p.analysis?.analysisStatus === 'completed');
  const firstRepository = recentRepositories[0] ?? repositories[0];

  const nextStep = repositories.length === 0
    ? {
        icon: FolderGit2,
        title: 'Connect your repositories',
        description: 'Sync your GitHub account to see your projects and start understanding your code.',
        to: '/repositories',
        cta: 'Browse repositories',
      }
    : completedProjects.length === 0
      ? {
          icon: BarChart3,
          title: `Analyze ${firstRepository?.name ?? 'your first repository'}`,
          description: 'Run a deep analysis to map the architecture, dependencies, and interview talking points.',
          to: `/repository/${firstRepository?.id}/analyze`,
          cta: 'Start analysis',
        }
      : {
          icon: Target,
          title: `Defend ${completedProjects[0].repository.name}`,
          description: 'Practice explaining your architecture and trade-offs with a mock interview.',
          to: `/repository/${completedProjects[0].repository.id}/defend`,
          cta: 'Start mock interview',
        };

  if (reposError) {
    return (
      <div className="space-y-8 animate-fade-in">
        <div>
          <p className="caption text-text-subtle">Overview</p>
          <h1 className="heading-3 mt-1 text-text">Welcome back</h1>
          <p className="body mt-1 text-text-muted">Track analysis coverage and jump into your next defense.</p>
        </div>
        <ErrorState
          title="Couldn't load your dashboard"
          message="We couldn't fetch your repositories. Check your connection and try again."
          onRetry={() => refetchRepositories()}
        />
      </div>
    );
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="caption text-text-subtle">Overview</p>
          <h1 className="heading-3 mt-1 text-text">
            {user?.username ? `Welcome back, ${user.username}` : 'Welcome back'}
          </h1>
          <p className="body mt-1 text-text-muted">
            Track analysis coverage and jump into your next defense.
          </p>
        </div>
        <Link to="/repositories" className="inline-flex items-center gap-2">
          <Button variant="secondary">
            <FolderGit2 className="h-4 w-4" aria-hidden="true" />
            Manage repositories
          </Button>
        </Link>
      </header>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Projects analyzed"
          value={completedCount}
          hint="Completed analyses"
          icon={BarChart3}
        />
        <StatCard
          label="Technologies"
          value={totalTech}
          hint="Detected in analyses"
          icon={Layers}
        />
        <StatCard
          label="Dependencies"
          value={totalDeps}
          hint="Identified across projects"
          icon={FolderGit2}
        />
        <StatCard
          label="Avg readiness"
          value={completedCount > 0 ? avgReadiness : null}
          suffix="%"
          hint={completedCount > 0 ? 'Mean interview readiness' : 'Analyze a project first'}
          icon={TrendingUp}
        />
      </div>

      <NextStepCard step={nextStep} />

        <div className="grid grid-cols-1 items-start gap-6 max-md:gap-4 lg:grid-cols-3">
        <Card variant="default" className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Recent repositories</CardTitle>
              <CardDescription>Analysis status across your latest projects.</CardDescription>
            </div>
            <Link to="/repositories" className="shrink-0 text-xs font-medium link-muted touch-target">
              View all
            </Link>
          </CardHeader>
          {recentRepositories.length === 0 ? (
            <EmptyState
              size="sm"
              icon={FolderGit2}
              title="No repositories yet"
              description="Connect your GitHub repositories to start analyzing your projects."
              action={
                <Link to="/repositories">
                  <Button variant="outline" size="sm">Browse repositories</Button>
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-border">
              {recentRepositories.map((repository) => (
                <RepositoryRow
                  key={repository.id}
                  repository={repository}
                  project={projectById.get(repository.id)}
                />
              ))}
            </ul>
          )}
        </Card>

        <QuickActions projects={projects} />
      </div>

      {completedCount > 0 && (
        <Card variant="subtle" className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-brand-400 ring-1 ring-inset ring-brand-500/20">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <CardTitle>Keep the momentum going</CardTitle>
              <CardDescription className="mt-1">
                You have {completedCount} analyzed {completedCount === 1 ? 'project' : 'projects'} ready to practice.
              </CardDescription>
            </div>
          </div>
          <Link to={`/repository/${completedProjects[0].repository.id}/defend`}>
            <Button variant="outline">
              Practice now
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </Card>
      )}
    </div>
  );
}

export default Dashboard;
