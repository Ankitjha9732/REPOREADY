import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  FolderGit2,
  Lightbulb,
  Target,
  TrendingUp,
  Clock,
  BarChart3,
  CheckCircle2,
} from 'lucide-react';
import { Button, Card, CardHeader, CardTitle, CardDescription, Badge, Progress, EmptyState, Skeleton, SkeletonCard } from '../../components/ui';
import { cn } from '../../utils/cn';
import api from '../../services/api';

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

function StatCard({ label, value, hint, icon }) {
  return (
    <Card variant="subtle" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-text-muted">{label}</p>
        <div className="h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15 text-brand-500" aria-hidden="true">
          {icon}
        </div>
      </div>
      <div>
        <p className="text-3xl font-bold tracking-tight text-text">{value}</p>
      </div>
      <p className="text-xs text-text-muted">{hint}</p>
    </Card>
  );
}

function ProjectCard({ project }) {
  const { repository, analysis } = project;
  const isComplete = analysis?.analysisStatus === 'completed';
  const readinessScore = analysis?.aiReport?.readinessScore ?? analysis?.readinessScore ?? 0;

  const formattedDate = new Date(repository.updatedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <Card variant="default" hover className="flex flex-col">
      <div className="flex-1">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-text truncate">{repository.name}</h3>
          <Badge variant={repository.visibility === 'private' ? 'neutral' : 'outline'}>
            {repository.visibility ?? 'public'}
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
            Updated {formattedDate}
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
      <div className="mt-auto border-t border-border pt-4">
        {isComplete ? (
          <Link to={`/repository/${repository.id}/xray`} className="w-full">
            <Button variant="outline" fullWidth>
              View Analysis
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        ) : (
          <Link to={`/repository/${repository.id}/analyze`} className="w-full">
            <Button fullWidth>
              <FolderGit2 className="h-4 w-4" aria-hidden="true" />
              Analyze Repository
            </Button>
          </Link>
        )}
      </div>
    </Card>
  );
}

function ProjectCardSkeleton() {
  return (
    <Card variant="default" className="flex flex-col">
      <div className="flex-1 space-y-4">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-6 w-28" />
        </div>
      </div>
      <div className="border-t border-border pt-4">
        <Skeleton className="h-10 w-full" />
      </div>
    </Card>
  );
}

function QuickActionCard({ project }) {
  return (
    <Link to={`/repository/${project.repository.id}/defend`} className="flex items-start gap-3 rounded-lg p-3 text-text-muted transition-colors hover:bg-bg-hover hover:text-text">
      <Target className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" aria-hidden="true" />
      <div>
        <p className="font-medium text-text truncate">Defend {project.repository.name}</p>
        <p className="text-xs text-text-muted">Start mock interview</p>
      </div>
    </Link>
  );
}

export function Dashboard() {
  const [projects, setProjects] = useState([]);

  const { data: repositories = [], isLoading: reposLoading } = useQuery({
    queryKey: ['repositories'],
    queryFn: async () => {
      const res = await api.get('/api/repositories');
      return res.data;
    },
  });

  const { data: analysesData, isLoading: analysesLoading } = useQuery({
    queryKey: ['dashboard-analyses', repositories.map(r => r.id).join(',')],
    queryFn: async () => {
      const results = await Promise.all(
        repositories.slice(0, 20).map(async (repo) => {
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

  useEffect(() => {
    if (analysesData) setProjects(analysesData);
  }, [analysesData]);

  const loading = reposLoading || analysesLoading;

  const completedCount = projects.filter((p) => p.analysis?.analysisStatus === 'completed').length;
  const totalTech = new Set(projects.flatMap((p) => p.analysis?.technologies ?? [])).size;
  const totalDeps = projects.reduce((sum, p) => sum + (p.analysis?.dependencies.length ?? 0), 0);
  const avgReadiness = completedCount > 0
    ? Math.round(projects.filter(p => p.analysis?.analysisStatus === 'completed').reduce((sum, p) => sum + (p.analysis?.aiReport?.readinessScore ?? p.analysis?.readinessScore ?? 0), 0) / completedCount)
    : 0;

  if (loading) {
    return (
      <div className="space-y-8 animate-fade-in">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text">Welcome back</h1>
            <p className="mt-1 text-sm text-text-muted">Loading your dashboard&hellip;</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-20" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <SkeletonCard className="h-64" />
          </div>
          <SkeletonCard className="h-64" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Welcome back</h1>
          <p className="mt-1 text-sm text-text-muted">Continue building your understanding and interview readiness.</p>
        </div>
        <Link to="/repositories" className="inline-flex items-center gap-2">
          <Button variant="secondary">
            <FolderGit2 className="h-4 w-4" aria-hidden="true" />
            Manage repositories
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Projects Analyzed"
          value={String(completedCount)}
          hint="across your repositories"
          icon={<BarChart3 className="h-5 w-5" />}
        />
        <StatCard
          label="Technologies"
          value={String(totalTech)}
          hint="detected across projects"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <StatCard
          label="Dependencies"
          value={String(totalDeps)}
          hint="identified"
          icon={<FolderGit2 className="h-5 w-5" />}
        />
        <StatCard
          label="Avg Readiness"
          value={completedCount > 0 ? `${avgReadiness}%` : '—'}
          hint={completedCount > 0 ? 'interview readiness score' : 'analyze a project first'}
          icon={<TrendingUp className="h-5 w-5" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card variant="default" className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Your Projects</CardTitle>
                <CardDescription>Analysis status and readiness at a glance.</CardDescription>
              </div>
              <TrendingUp className="h-5 w-5 text-brand-500" aria-hidden="true" />
            </div>
          </CardHeader>
          {projects.length === 0 ? (
            <EmptyState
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
              {projects.map((p) => (
                <li key={p.repository.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-medium text-text">{p.repository.name}</p>
                      <Badge variant={statusTone[p.analysis?.analysisStatus ?? 'pending']}>
                        {statusLabel[p.analysis?.analysisStatus ?? 'pending']}
                      </Badge>
                    </div>
                    <p className="mt-1 flex flex-wrap gap-1">
                      {(p.analysis?.technologies ?? []).slice(0, 4).map((tech) => (
                        <Badge key={tech} variant="outline" size="sm">{tech}</Badge>
                      ))}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {p.analysis ? (
                      <Link to={`/repository/${p.repository.id}/xray`}>
                        <Button variant="outline" size="sm">View Analysis</Button>
                      </Link>
                    ) : (
                      <Link to={`/repository/${p.repository.id}/analyze`}>
                        <Button size="sm">Analyze</Button>
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card variant="default">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>Jump straight to interview prep.</CardDescription>
              </div>
              <Lightbulb className="h-5 w-5 text-warning-500" aria-hidden="true" />
            </div>
          </CardHeader>
          <div className="space-y-3">
            {projects.filter((p) => p.analysis?.analysisStatus === 'completed').slice(0, 3).map((p) => (
              <QuickActionCard key={p.repository.id} project={p} />
            ))}
            {projects.filter((p) => p.analysis?.analysisStatus === 'completed').length === 0 && (
              <p className="text-sm text-text-muted text-center py-4">Analyze a repository first to start interview preparation.</p>
            )}
          </div>
        </Card>
      </div>

      <Card variant="subtle" className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <CardTitle>Continue Preparation</CardTitle>
          <CardDescription className="mt-1">Your next best step: pick a project and start your defense.</CardDescription>
        </div>
        {projects.filter((p) => p.analysis?.analysisStatus === 'completed').length > 0 ? (
          <Link to={`/repository/${projects.find((p) => p.analysis?.analysisStatus === 'completed').repository.id}/defend`}>
            <Button>
              Start Mock Interview
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        ) : (
          <Link to="/repositories">
            <Button>Analyze a Repository <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>
          </Link>
        )}
      </Card>
    </div>
  );
}

export default Dashboard;