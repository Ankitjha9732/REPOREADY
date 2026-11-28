import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileCode2,
  AlertCircle,
  Clock,
  LogOut,
  Search,
  ServerCrash,
  XCircle,
  GitBranch,
  Target,
} from 'lucide-react';
import { Button, Card, CardHeader, CardTitle, Badge, Progress, Skeleton } from '../../components/ui';
import api from '../../services/api';
import { cn } from '../../utils/cn';

const pipelineSteps = [
  { id: 'connected', label: 'Repository Connected', description: 'GitHub OAuth & repository access verified', icon: GitBranch },
  { id: 'structure', label: 'Structure Analyzed', description: 'File tree, dependency graph, entry points', icon: FileCode2 },
  { id: 'tech', label: 'Tech Stack Detected', description: 'Languages, frameworks, tools, runtime', icon: FileCode2 },
  { id: 'architecture', label: 'Architecture Mapped', description: 'Layers, patterns, data flows, boundaries', icon: FileCode2 },
  { id: 'files', label: 'Key Files Analyzed', description: 'Configs, schemas, routes, services, components', icon: FileCode2 },
  { id: 'prep', label: 'Interview Prep Generated', description: 'Questions, gaps, attack points, walkthrough', icon: FileCode2 },
  { id: 'complete', label: 'Final Report Ready', description: 'Complete technical documentation', icon: CheckCircle2 },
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

function PipelineStep({
  step,
  status,
  isCurrent,
}) {
  const Icon = step.icon;
  const statusConfig = {
    complete: { bg: 'bg-accent-500', border: 'border-accent-500', text: 'text-accent-500', icon: CheckCircle2 },
    current: { bg: 'bg-brand-500', border: 'border-brand-500', text: 'text-brand-500', icon: null },
    pending: { bg: 'bg-bg-elevated', border: 'border-border', text: 'text-text-muted', icon: null },
    error: { bg: 'bg-danger-500', border: 'border-danger-500', text: 'text-danger-500', icon: AlertCircle },
  };
  const cfg = statusConfig[status];

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, delay: pipelineSteps.indexOf(step) * 0.08 }}
      className="flex items-start gap-4 relative"
    >
      <div className="relative flex h-12 w-12 items-center justify-center rounded-xl shrink-0 z-10 transition-all duration-300">
        <div
          className={cn(
            'flex h-full w-full items-center justify-center rounded-xl border-2 transition-all duration-300',
            cfg.bg,
            cfg.border
          )}
        >
          {status === 'current' ? (
            <div className="h-6 w-6 animate-pulse-soft rounded-full bg-white/30" aria-hidden="true" />
          ) : status === 'complete' ? (
            <CheckCircle2 className="h-6 w-6 text-white" aria-hidden="true" />
          ) : status === 'error' ? (
            <AlertCircle className="h-6 w-6 text-white" aria-hidden="true" />
          ) : (
            <Icon className={cn('h-6 w-6 transition-colors', cfg.text)} aria-hidden="true" />
          )}
        </div>
        {isCurrent && (
          <motion.div
            className="absolute -inset-1 rounded-xl border-2 border-brand-500/50"
            animate={{ boxShadow: ['0 0 0 0 rgba(99,102,241,0.4)', '0 0 0 8px rgba(99,102,241,0)', '0 0 0 0 rgba(99,102,241,0.4)'] }}
            transition={{ duration: 2, repeat: Infinity }}
            aria-hidden="true"
          />
        )}
      </div>
      <div className="pt-1 flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h4 className={cn('font-semibold transition-colors', status === 'complete' || status === 'current' ? 'text-text' : 'text-text-muted')}>
            {step.label}
          </h4>
          {status === 'current' && (
            <Badge variant="brand" size="sm">In Progress</Badge>
          )}
          {status === 'error' && <Badge variant="danger" size="sm">Failed</Badge>}
        </div>
        <p className="mt-1 text-sm text-text-muted">{step.description}</p>
      </div>
    </motion.div>
  );
}

function PipelineSkeleton() {
  return (
    <div className="space-y-8">
      {pipelineSteps.map((step, index) => (
        <div key={step.id} className="flex items-start gap-4">
          <Skeleton className="h-12 w-12 rounded-xl shrink-0" />
          <div className="pt-1 flex-1 space-y-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RepositoryAnalysisPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [errorInfo, setErrorInfo] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);

  const loadAnalysis = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setErrorInfo(null);
    setCurrentStep(0);
    try {
      const response = await api.post(`/api/repositories/${id}/analyze`);
      setAnalysis(response.data);
      setCurrentStep(pipelineSteps.length - 1);
    } catch (err) {
      console.error('Failed to analyze repository:', err);
      const errorDisplay = getErrorDisplay(err);
      setError(errorDisplay.message);
      setErrorInfo(errorDisplay);
      setCurrentStep(pipelineSteps.findIndex(s => s.id === 'error') >= 0 ? pipelineSteps.length - 1 : 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnalysis();
  }, [id]);

  if (loading && !analysis) {
    return (
      <div className="min-h-[70vh] px-4 py-8 animate-fade-in">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-text">Analyzing Repository</h1>
              <p className="mt-1 text-sm text-text-muted">This may take a moment while we analyze the codebase.</p>
            </div>
          </div>
          <Card variant="default">
            <CardHeader>
              <CardTitle>Analysis Progress</CardTitle>
            </CardHeader>
            <PipelineSkeleton />
          </Card>
        </div>
      </div>
    );
  }

  if (error) {
    const ErrorIcon = errorInfo?.code === 'GITHUB_RATE_LIMITED' ? Clock
      : errorInfo?.code === 'GITHUB_AUTH_EXPIRED' ? LogOut
      : errorInfo?.code === 'REPO_NOT_FOUND' ? Search
      : errorInfo?.code === 'AI_PROVIDER_UNAVAILABLE' ? ServerCrash
      : AlertCircle;

    const iconBg = errorInfo?.code === 'GITHUB_RATE_LIMITED' ? 'bg-warning-500/15 text-warning-500 border-warning-500/30'
      : errorInfo?.code === 'GITHUB_AUTH_EXPIRED' ? 'bg-danger-500/15 text-danger-500 border-danger-500/30'
      : errorInfo?.code === 'REPO_NOT_FOUND' ? 'bg-text-muted/15 text-text-muted border-text-muted/30'
      : errorInfo?.code === 'AI_PROVIDER_UNAVAILABLE' ? 'bg-brand-500/15 text-brand-400 border-brand-500/30'
      : 'bg-danger-500/15 text-danger-500 border-danger-500/30';

    return (
      <div className="min-h-[70vh] px-4 py-8 animate-fade-in">
        <div className="max-w-2xl mx-auto">
          <Card variant="default" className="text-center py-12">
            <div className={cn('mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl border-2', iconBg)}>
              <ErrorIcon className="h-7 w-7" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-text">
              {errorInfo?.code === 'GITHUB_RATE_LIMITED' ? 'Rate limit exceeded'
                : errorInfo?.code === 'GITHUB_AUTH_EXPIRED' ? 'Authentication expired'
                : errorInfo?.code === 'REPO_NOT_FOUND' ? 'Repository not found'
                : errorInfo?.code === 'AI_PROVIDER_UNAVAILABLE' ? 'AI service unavailable'
                : 'Unable to analyze repository'}
            </h2>
            <p className="mt-2 text-sm text-text-muted">{error}</p>
            <div className="mt-6 flex justify-center gap-3">
              {errorInfo?.code === 'GITHUB_AUTH_EXPIRED' && (
                <Button variant="outline" onClick={() => navigate('/login')}>
                  <LogOut className="h-4 w-4 mr-2" aria-hidden="true" /> Log in again
                </Button>
              )}
              {errorInfo?.code !== 'GITHUB_AUTH_EXPIRED' && (
                <Button variant="outline" onClick={() => navigate('/repositories')}>
                  <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" /> Back to repositories
                </Button>
              )}
              <Button onClick={loadAnalysis}>Retry Analysis</Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="min-h-[70vh] px-4 py-8 animate-fade-in">
        <div className="max-w-2xl mx-auto">
          <Card variant="default" className="text-center py-12">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-bg-elevated border-2 border-border">
              <FileCode2 className="h-7 w-7 text-text-muted" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-text">No analysis data available</h2>
            <p className="mt-2 text-sm text-text-muted">Start a new analysis from your repositories page.</p>
            <Button variant="outline" onClick={() => navigate('/repositories')} className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" /> Back to repositories
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  const repoName = analysis.repositoryName || 'Unknown';
  const repoFullName = analysis.repositoryFullName || 'unknown/repo';
  const isComplete = analysis.analysisStatus === 'completed';
  const completedSteps = isComplete ? pipelineSteps.length : Math.min(currentStep + 1, pipelineSteps.length - 1);

  return (
    <div className="min-h-[70vh] px-4 py-8 animate-fade-in">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-text">Project Analysis: {repoName}</h1>
            <p className="text-sm text-text-muted truncate max-w-xs">{repoFullName}</p>
            <Badge variant={isComplete ? 'success' : 'warning'}>
              {isComplete ? 'Analysis Complete' : 'Analyzing...'}
            </Badge>
          </div>
          <Button variant="outline" onClick={() => navigate('/repositories')}>
            <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
            Back to repositories
          </Button>
        </div>

        <Card variant="default">
          <CardHeader>
            <CardTitle>Analysis Pipeline</CardTitle>
            <div className="mt-2 flex items-center gap-4 text-sm text-text-muted">
              <span>{completedSteps} of {pipelineSteps.length} steps completed</span>
              <Progress value={(completedSteps / pipelineSteps.length) * 100} size="sm" showLabel className="w-48" />
            </div>
          </CardHeader>
          <div className="relative pl-8 border-l border-border/50">
            {pipelineSteps.map((step, index) => {
              let status = 'pending';
              if (index < completedSteps) status = 'complete';
              else if (index === completedSteps && !isComplete) status = 'current';
              else if (error && index === completedSteps) status = 'error';
              return (
                <PipelineStep key={step.id} step={step} status={status} isCurrent={status === 'current'} />
              );
            })}
          </div>
        </Card>

        {isComplete && (
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <Link to={`/repository/${id}/xray`}>
              <Button variant="outline" fullWidth>
                View Full Analysis
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to={`/repository/${id}/prepare`}>
              <Button variant="secondary" fullWidth>
                Preparation Plan
              </Button>
            </Link>
            <Link to={`/repository/${id}/defend`}>
              <Button fullWidth>
                <Target className="h-4 w-4 mr-2" aria-hidden="true" />
                Mock Interview
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default RepositoryAnalysisPage;