import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FolderGit2, FileCode2, Clock, CheckCircle2, Target, BookOpen, Search } from 'lucide-react';
import api from '../../services/api';
import {
  Card, CardHeader, CardTitle, CardDescription,
  Badge, Progress, EmptyState, Input, Skeleton,
  Button, Tabs
} from '../../components/ui';
import { cn } from '../../utils/cn';

const statusTone = {
  completed: 'success',
  processing: 'warning',
  pending: 'default',
  failed: 'danger',
};

const statusLabel = {
  completed: 'Completed',
  processing: 'Analyzing',
  pending: 'Not analyzed',
  failed: 'Failed',
};

function AnalysisCard({ project }) {
  const { repository, analysis } = project;
  const isComplete = analysis?.analysisStatus === 'completed';
  const readinessScore = analysis?.aiReport?.readinessScore ?? analysis?.readinessScore ?? 0;

  const formattedDate = analysis?.updatedAt
    ? new Date(analysis.updatedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    : new Date(repository.updatedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <Card variant="default" hover className="flex flex-col">
      <div className="flex-1">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-text truncate">{repository.name}</h3>
          <Badge variant={isComplete ? 'success' : statusTone[analysis?.analysisStatus ?? 'pending']}>
            {isComplete ? 'Ready' : statusLabel[analysis?.analysisStatus ?? 'pending']}
          </Badge>
        </div>
        <p className="mb-4 line-clamp-2 text-sm text-text-muted">
          {repository.description ?? 'No description provided.'}
        </p>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {repository.language && <Badge variant="default">{repository.language}</Badge>}
          {isComplete && readinessScore > 0 && (
            <Badge variant="brand" className="gap-1">
              <CheckCircle2 className="h-3 w-3" />
              {readinessScore}% ready
            </Badge>
          )}
          <span className="inline-flex items-center gap-1 text-xs text-text-muted">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {isComplete ? 'Analyzed' : 'Updated'} {formattedDate}
          </span>
        </div>
        {isComplete && (
          <div className="mb-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-text-muted">Readiness</span>
              <span className="font-mono font-medium text-text">{readinessScore}%</span>
            </div>
            <Progress value={readinessScore} size="sm" tone={readinessScore >= 80 ? 'success' : readinessScore >= 60 ? 'warning' : 'danger'} />
          </div>
        )}
      </div>
      <div className="mt-auto border-t border-border pt-4 flex gap-2">
        {isComplete ? (
          <>
            <Link to={`/repository/${repository.id}/xray`} className="flex-1">
              <Button variant="outline" fullWidth size="sm">
                View Analysis
              </Button>
            </Link>
            <Link to={`/repository/${repository.id}/defend`} className="flex-1">
              <Button variant="secondary" fullWidth size="sm">
                <Target className="h-3.5 w-3.5 mr-1.5" /> Defend
              </Button>
            </Link>
            <Link to={`/repository/${repository.id}/prepare`} className="flex-1">
              <Button variant="outline" fullWidth size="sm">
                <BookOpen className="h-3.5 w-3.5 mr-1.5" /> Prepare
              </Button>
            </Link>
          </>
        ) : (
          <Link to={`/repository/${repository.id}/analyze`} className="flex-1">
            <Button fullWidth size="sm">
              <FileCode2 className="h-3.5 w-3.5 mr-1.5" /> Analyze
            </Button>
          </Link>
        )}
      </div>
    </Card>
  );
}

function AnalysisCardSkeleton() {
  return (
    <Card variant="default" className="flex flex-col">
      <div className="flex-1 space-y-4 p-6">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-6 w-28" />
        </div>
      </div>
      <div className="border-t border-border pt-4 flex gap-2">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    </Card>
  );
}

export function AnalysesPage() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: repositories = [], isLoading, error, refetch } = useQuery({
    queryKey: ['repositories'],
    queryFn: async () => {
      const res = await api.get('/api/repositories');
      return res.data;
    },
  });

  const { data: analysesData } = useQuery({
    queryKey: ['all-analyses', repositories.map(r => r.id).join(',')],
    queryFn: async () => {
      const results = await Promise.all(
        repositories.map(async (repo) => {
          try {
            const analysisRes = await api.get(`/api/repositories/${repo.id}/analysis`);
            return { repository: repo, analysis: analysisRes.data };
          } catch {
            return { repository: repo, analysis: null };
          }
        })
      );
      return results;
    },
    enabled: repositories.length > 0,
  });

  const projects = analysesData ?? [];

  const filtered = projects.filter((p) => {
    const matchesQuery = p.repository.name.toLowerCase().includes(query.trim().toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.analysis?.analysisStatus === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const completedCount = projects.filter((p) => p.analysis?.analysisStatus === 'completed').length;
  const processingCount = projects.filter((p) => p.analysis?.analysisStatus === 'processing').length;
  const pendingCount = projects.filter((p) => !p.analysis || p.analysis?.analysisStatus === 'pending').length;

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text">Analyses</h1>
            <p className="mt-1 text-sm text-text-muted">Loading your analyses&hellip;</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => <AnalysisCardSkeleton key={i} />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text">Analyses</h1>
            <p className="mt-1 text-sm text-text-muted">View and manage your project analyses.</p>
          </div>
        </div>
        <EmptyState
          icon={FileCode2}
          title="Unable to load analyses"
          description="Failed to load analyses. Please try again later."
          action={<Button variant="outline" onClick={() => void refetch()}>Retry</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Analyses</h1>
          <p className="mt-1 text-sm text-text-muted">View and manage your project analyses.</p>
        </div>
        <Link to="/repositories">
          <Button variant="secondary">
            <FolderGit2 className="h-4 w-4 mr-2" /> Browse Repositories
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card variant="subtle">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-text-muted">Completed</p>
              <p className="text-2xl font-bold text-text">{completedCount}</p>
            </div>
            <CheckCircle2 className="h-8 w-8 text-accent-500" />
          </div>
        </Card>
        <Card variant="subtle">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-text-muted">In Progress</p>
              <p className="text-2xl font-bold text-text">{processingCount}</p>
            </div>
            <Clock className="h-8 w-8 text-warning-500" />
          </div>
        </Card>
        <Card variant="subtle">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-text-muted">Pending</p>
              <p className="text-2xl font-bold text-text">{pendingCount}</p>
            </div>
            <Search className="h-8 w-8 text-text-muted" />
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          placeholder="Search analyses&hellip;"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="sm:w-72"
          leadingIcon={<Search className="h-4 w-4" />}
        />
        <Tabs
          tabs={[
            { value: 'all', label: 'All', badge: projects.length },
            { value: 'completed', label: 'Completed', badge: completedCount },
            { value: 'processing', label: 'In Progress', badge: processingCount },
            { value: 'pending', label: 'Pending', badge: pendingCount },
          ]}
          value={statusFilter}
          onChange={setStatusFilter}
          variant="pills"
          className="ml-auto"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileCode2}
          title={projects.length === 0 ? 'No analyses yet' : 'No matches'}
          description={
            projects.length === 0
              ? 'Analyze a repository to see results here.'
              : `No analyses match "${query}" with status "${statusFilter}".`
          }
          action={
            projects.length === 0 && (
              <Link to="/repositories">
                <Button variant="outline">Browse Repositories</Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => <AnalysisCard key={p.repository.id} project={p} />)}
        </div>
      )}
    </div>
  );
}

export default AnalysesPage;