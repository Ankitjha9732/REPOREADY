import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  Clock,
  FileCode2,
  FolderGit2,
  Search,
  Target,
} from 'lucide-react';
import api from '../../services/api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Progress,
  Skeleton,
  Tabs,
} from '../../components/ui';
import CountUp from '../../components/reactbits/CountUp';
import { mapWithConcurrency } from '../../utils/concurrency';
import { unwrapAnalysisPayload } from '../../utils/analysisPayload';

const statusTone = {
  completed: 'success',
  processing: 'brand',
  pending: 'neutral',
  failed: 'danger',
};

const statusLabel = {
  completed: 'Completed',
  processing: 'Analyzing',
  pending: 'Not analyzed',
  failed: 'Failed',
};

function StatusCard({ label, value, icon: Icon, tone }) {
  return (
    <Card variant="subtle" padding="sm">
      <div className="flex items-center justify-between gap-3">
        <p className="caption text-text-subtle">{label}</p>
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-lg ring-1 ring-inset ${tone}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className="heading-3 mt-3 font-mono tabular-nums text-text">
        <CountUp to={value} duration={1} trigger="load" />
      </p>
    </Card>
  );
}

function AnalysisCard({ project }) {
  const { repository, analysis } = project;
  const status = analysis?.analysisStatus ?? 'pending';
  const isComplete = status === 'completed';
  const rawReadiness = analysis?.readinessScore ?? analysis?.aiReport?.readinessScore;
  const readiness = rawReadiness == null ? null : Math.min(100, Math.max(0, Number(rawReadiness)));

  const formattedDate = new Date(
    analysis?.updatedAt ?? repository.updatedAt
  ).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <Card variant="default" hover className="flex h-full flex-col">
      <div className="flex-1">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-bg-hover text-text-subtle ring-1 ring-inset ring-border">
            <FolderGit2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="heading-5 truncate text-text max-md:whitespace-normal max-md:break-words">{repository.name}</h3>
              <Badge variant={statusTone[status]} size="sm" dot className="shrink-0">
                {statusLabel[status]}
              </Badge>
            </div>
            <p className="body mt-1 line-clamp-2 text-text-muted">
              {repository.description ?? 'No description provided.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-text-subtle">
          {repository.language && (
            <Badge variant="outline" size="sm">{repository.language}</Badge>
          )}
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {isComplete ? 'Analyzed' : 'Updated'} {formattedDate}
          </span>
          {isComplete && readiness > 0 && (
            <span className="font-mono text-text">{readiness}% readiness</span>
          )}
        </div>

        {isComplete && readiness > 0 && (
          <div className="mt-4">
            <Progress
              value={readiness}
              size="sm"
              tone={readiness >= 80 ? 'success' : 'brand'}
              label={`${repository.name} readiness`}
            />
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-border pt-4">
        {isComplete ? (
          <div className="flex flex-col gap-2">
            <Link to={`/repository/${repository.id}/xray`}>
              <Button variant="outline" fullWidth size="sm">
                View analysis
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <div className="flex gap-2">
              <Link to={`/repository/${repository.id}/defend`} className="flex-1">
                <Button variant="secondary" fullWidth size="sm">
                  <Target className="h-3.5 w-3.5" aria-hidden="true" />
                  Defend
                </Button>
              </Link>
              <Link to={`/repository/${repository.id}/prepare`} className="flex-1">
                <Button variant="outline" fullWidth size="sm">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  Prepare
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <Link to={`/repository/${repository.id}/analyze`}>
            <Button fullWidth size="sm">
              <FileCode2 className="h-4 w-4" aria-hidden="true" />
              Analyze repository
            </Button>
          </Link>
        )}
      </div>
    </Card>
  );
}

function AnalysisCardSkeleton() {
  return (
    <Card variant="default" className="flex h-full flex-col">
      <div className="flex-1 space-y-4">
        <div className="flex items-start gap-3">
          <Skeleton className="h-10 w-10 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-28" />
        </div>
      </div>
      <div className="mt-5 space-y-2 border-t border-border pt-4">
        <Skeleton className="h-8 w-full" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      </div>
    </Card>
  );
}

export function AnalysesPage() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const {
    data: repositories = [],
    isLoading: reposLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['repositories'],
    queryFn: async () => {
      const res = await api.get('/api/repositories');
      return res.data;
    },
  });

  const { data: analysesData, isLoading: analysesLoading } = useQuery({
    queryKey: ['all-analyses', repositories.map(r => r.id).join(',')],
    queryFn: async () => {
      const analyzable = repositories.filter(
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
      return repositories.map((repo) => byId.get(repo.id) ?? { repository: repo, analysis: null });
    },
    enabled: repositories.length > 0,
  });

  const projects = analysesData ?? [];
  const loading = reposLoading || (repositories.length > 0 && analysesLoading);

  const filtered = projects.filter((project) => {
    const matchesQuery = project.repository.name
      .toLowerCase()
      .includes(query.trim().toLowerCase());
    const status = project.analysis?.analysisStatus ?? 'pending';
    const matchesStatus =
      statusFilter === 'all' ||
      status === statusFilter ||
      (statusFilter === 'pending' && !project.analysis);
    return matchesQuery && matchesStatus;
  });

  const completedCount = projects.filter((p) => p.analysis?.analysisStatus === 'completed').length;
  const processingCount = projects.filter((p) => p.analysis?.analysisStatus === 'processing').length;
  const pendingCount = projects.filter(
    (p) => !p.analysis || p.analysis.analysisStatus === 'pending'
  ).length;
  const hasFilters = query.trim() !== '' || statusFilter !== 'all';

  const clearFilters = () => {
    setQuery('');
    setStatusFilter('all');
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-3 h-8 w-56" />
          <Skeleton className="mt-2 h-4 w-80 max-w-full" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Card variant="subtle" padding="sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <Skeleton className="h-10 w-full lg:max-w-xs" />
            <Skeleton className="h-8 w-72 lg:ml-auto" />
          </div>
        </Card>
        <div className="grid grid-cols-1 gap-6 max-md:gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => <AnalysisCardSkeleton key={i} />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <p className="caption text-text-subtle">Analyses</p>
          <h1 className="heading-3 mt-1 text-text">Analyses</h1>
          <p className="body mt-1 text-text-muted">
            Browse analysis results across your repositories.
          </p>
        </div>
        <ErrorState
          title="Couldn't load analyses"
          message="We couldn't fetch your repositories. Check your connection and try again."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="caption text-text-subtle">Analyses</p>
          <h1 className="heading-3 mt-1 text-text">Analyses</h1>
          <p className="body mt-1 text-text-muted">
            Browse analysis results across your repositories.
          </p>
        </div>
        <Link to="/repositories">
          <Button variant="secondary">
            <FolderGit2 className="h-4 w-4" aria-hidden="true" />
            Browse repositories
          </Button>
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatusCard
          label="Completed"
          value={completedCount}
          icon={FileCode2}
          tone="bg-accent-500/10 text-accent-400 ring-accent-500/20"
        />
        <StatusCard
          label="In progress"
          value={processingCount}
          icon={Clock}
          tone="bg-brand-500/10 text-brand-400 ring-brand-500/20"
        />
        <StatusCard
          label="Not analyzed"
          value={pendingCount}
          icon={Search}
          tone="bg-bg-hover text-text-subtle ring-border"
        />
      </div>

      <Card variant="subtle" padding="sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="w-full lg:max-w-xs">
            <Input
              type="search"
              placeholder="Search analyses…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search analyses"
              leadingIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <Tabs
            tabs={[
              { value: 'all', label: 'All', badge: projects.length },
              { value: 'completed', label: 'Completed', badge: completedCount },
              { value: 'processing', label: 'In progress', badge: processingCount },
              { value: 'pending', label: 'Pending', badge: pendingCount },
            ]}
            value={statusFilter}
            onChange={setStatusFilter}
            variant="pills"
            className="lg:ml-auto"
          />
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="body-sm text-text-muted">
          {filtered.length === projects.length
            ? `${projects.length} ${projects.length === 1 ? 'analysis' : 'analyses'}`
            : `${filtered.length} of ${projects.length} analyses`}
        </p>
        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium link-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 touch-target"
          >
            Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        projects.length === 0 ? (
          <EmptyState
            icon={FileCode2}
            title="No analyses yet"
            description="Analyze a repository to see results here."
            action={
              <Link to="/repositories">
                <Button variant="outline">Browse repositories</Button>
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={Search}
            title="No matching analyses"
            description="No analyses match the current search or status filter."
            action={
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        )
      ) : (
        <div className="grid grid-cols-1 gap-6 max-md:gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => (
            <AnalysisCard key={project.repository.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
}

export default AnalysesPage;
