import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  ChevronDown,
  CheckCircle2,
  FileCode2,
  GitBranch,
  Globe,
  HardDrive,
  Key,
  Layers,
  Search,
  Target,
  Workflow,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageLoader,
  Progress,
} from '../../components/ui';
import CountUp from '../../components/reactbits/CountUp';
import api from '../../services/api';
import { cn } from '../../utils/cn';

const asArray = (value) => (Array.isArray(value) ? value : []);
const asText = (value) => (typeof value === 'string' ? value.trim() : '');
const hasContent = (text) => Boolean(text) && !/^no\s+.*\s+detected/i.test(text);
const PROGRESS_POLL_TIMEOUT_MS = 10 * 60 * 1000;

function techFrom(value) {
  if (typeof value === 'string') {
    return { name: value.trim(), category: '', evidence: [] };
  }
  if (!value || typeof value !== 'object') {
    return { name: '', category: '', evidence: [] };
  }
  return {
    name: asText(value.name),
    category: asText(value.category),
    evidence: asArray(value.evidence).map(asText).filter(Boolean),
  };
}

function dependencyFrom(value) {
  if (typeof value === 'string') return value.trim();
  if (!value || typeof value !== 'object') return '';
  return [asText(value.name), asText(value.version)].filter(Boolean).join('@');
}

function fileFrom(value) {
  if (typeof value === 'string') return { path: value.trim(), reason: '' };
  if (!value || typeof value !== 'object') return { path: '', reason: '' };
  return { path: asText(value.path), reason: asText(value.reason) };
}

function flowFrom(value) {
  if (typeof value === 'string') return value.trim();
  if (!value || typeof value !== 'object') return '';
  const endpoints = [asText(value.from), asText(value.to)].filter(Boolean).join(' → ');
  const description = asText(value.description);
  return description ? `${endpoints}: ${description}` : endpoints;
}

function formatMapValue(value, depth = 0) {
  if (depth > 2) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.map((item) => formatMapValue(item, depth + 1)).filter(Boolean).join(', ');
  }
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .map(([key, item]) => `${key}: ${formatMapValue(item, depth + 1)}`)
      .filter(Boolean)
      .join('; ');
  }
  return value == null ? '' : String(value);
}

function Section({ id, title, icon: Icon, children }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-brand-400 ring-1 ring-inset ring-brand-500/20">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="heading-4 text-text">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function TextCard({ children }) {
  return (
    <Card variant="subtle">
      <p className="body whitespace-pre-line text-text-muted">{children}</p>
    </Card>
  );
}

function BulletList({ items, icon: Icon, tone = 'text-brand-400' }) {
  return (
    <Card variant="default">
      <ul className="space-y-3">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-3">
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', tone)} aria-hidden="true" />
            <span className="body text-text">{item}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function QuestionCard({ question }) {
  const [open, setOpen] = useState(false);
  const text = asText(question.question);
  const context = asText(question.context);
  const whyAsked = asText(question.whyAsked);
  const followUp = asText(question.followUp);
  const answerPoints = asArray(question.expectedAnswerPoints).map(asText).filter(Boolean);
  const relevantFiles = asArray(question.relevantFiles).map(asText).filter(Boolean);
  const difficulty = Number(question.difficulty);
  const category = asText(question.category);

  return (
    <Card variant="default" className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-bg-hover/50"
      >
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {category && <Badge variant="outline" size="sm">{category}</Badge>}
            {Number.isFinite(difficulty) && (
              <Badge variant="neutral" size="sm">Difficulty {difficulty}/5</Badge>
            )}
          </div>
          <p className="text-sm font-medium text-text">{text}</p>
        </div>
        <ChevronDown
          className={cn('h-5 w-5 shrink-0 text-text-muted transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>
      {open && (context || whyAsked || answerPoints.length || relevantFiles.length || followUp) && (
        <div className="border-t border-border bg-bg-elevated/50 p-4">
          <div className="space-y-3">
            {context && (
              <div>
                <p className="caption text-text-subtle">Context</p>
                <p className="body-sm mt-1 text-text-muted">{context}</p>
              </div>
            )}
            {whyAsked && (
              <div>
                <p className="caption text-text-subtle">Why it is asked</p>
                <p className="body-sm mt-1 text-text-muted">{whyAsked}</p>
              </div>
            )}
            {answerPoints.length > 0 && (
              <div>
                <p className="caption text-text-subtle">Expected answer points</p>
                <ul className="mt-1 space-y-1">
                  {answerPoints.map((point, index) => (
                    <li key={index} className="body-sm flex gap-2 text-text-muted">
                      <span aria-hidden="true">•</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {relevantFiles.length > 0 && (
              <div>
                <p className="caption text-text-subtle">Relevant files</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {relevantFiles.map((file) => (
                    <code key={file} className="max-w-full break-all rounded bg-bg-hover px-1.5 py-0.5 font-mono text-[11px] text-text-muted">
                      {file}
                    </code>
                  ))}
                </div>
              </div>
            )}
            {followUp && (
              <div>
                <p className="caption text-text-subtle">Follow-up</p>
                <p className="body-sm mt-1 text-text-muted">{followUp}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

export function ProjectXRayPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notAnalyzed, setNotAnalyzed] = useState(false);
  const [stale, setStale] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setNotAnalyzed(false);
    setStale(false);
    try {
      const response = await api.get(`/api/repositories/${id}/analysis`);
      const payload = response.data;
      const nextAnalysis = payload?.analysis ?? payload;
      const status = payload?.status ?? payload?.analysisStatus;
      if (status === 'stale') {
        setAnalysis(null);
        setStale(true);
        return;
      }
      if (!nextAnalysis || status === 'not_analyzed') {
        setAnalysis(null);
        setNotAnalyzed(true);
        return;
      }
      setAnalysis(nextAnalysis);
    } catch (err) {
      const status = err.response?.status;
      const code = err.response?.data?.code;
      const message = err.response?.data?.error;
      if (status === 404) {
        setError('Repository not found or you do not have access to it.');
      } else if (code === 'GITHUB_RATE_LIMITED') {
        const resetTime = err.response?.data?.rateLimitReset
          ? new Date(err.response.data.rateLimitReset * 1000).toLocaleTimeString()
          : null;
        setError(
          resetTime
            ? `GitHub API rate limit exceeded. Try again after ${resetTime}.`
            : message || 'GitHub API rate limit exceeded. Please wait a few minutes and try again.'
        );
      } else if (code === 'GITHUB_AUTH_EXPIRED') {
        setError('GitHub authentication expired. Please log out and log back in.');
      } else if (status === 503) {
        setError(message || 'Analysis service is temporarily unavailable. Please try again later.');
      } else {
        setError(message || 'Unable to load analysis. Try again later.');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const progressStatus = asText(analysis?.analysisStatus);
  useEffect(() => {
    if (!['processing', 'pending'].includes(progressStatus)) return;
    let cancelled = false;
    let timer = null;
    const startedAt = Date.now();
    let delay = 3000;

    const poll = async () => {
      if (cancelled || Date.now() - startedAt >= PROGRESS_POLL_TIMEOUT_MS) return;
      try {
        const response = await api.get(`/api/repositories/${id}/analysis`);
        if (cancelled) return;
        const payload = response.data;
        const nextAnalysis = payload?.analysis ?? payload;
        const status = payload?.status ?? payload?.analysisStatus;
        if (nextAnalysis && status !== 'not_analyzed') setAnalysis(nextAnalysis);
        if (status === 'stale') {
          setAnalysis(null);
          setStale(true);
        }
        if (status === 'completed' || status === 'failed' || status === 'retryable' || status === 'stale') return;
      } catch {
        // Keep the current X-Ray result visible if a progress refresh fails.
      }
      if (cancelled || Date.now() - startedAt >= PROGRESS_POLL_TIMEOUT_MS) return;
      timer = window.setTimeout(() => {
        delay = Math.min(Math.round(delay * 1.5), 10000);
        void poll();
      }, delay);
    };

    timer = window.setTimeout(() => void poll(), delay);
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [progressStatus, id]);

  if (loading) {
    return <PageLoader label="Loading Project X-Ray…" />;
  }

  if (error) {
    return (
      <ErrorState
        title="Unable to load Project X-Ray"
        message={error}
        onRetry={() => void load()}
        action={
          <Button variant="outline" onClick={() => navigate('/repositories')}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to repositories
          </Button>
        }
      />
    );
  }

  if (stale) {
    return (
      <EmptyState
        icon={GitBranch}
        title="Repository changed"
        description="The repository has a newer commit. Run a fresh analysis to replace this X-Ray."
        action={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={() => navigate(`/repository/${id}/analyze`)}>
              Analyze latest commit
            </Button>
            <Button variant="outline" onClick={() => navigate('/repositories')}>
              Back to repositories
            </Button>
          </div>
        }
      />
    );
  }

  if (notAnalyzed || !analysis) {
    return (
      <EmptyState
        icon={FileCode2}
        title="No analysis available"
        description="Run an analysis to generate the Project X-Ray for this repository."
        action={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={() => navigate(`/repository/${id}/analyze`)}>
              Analyze repository
            </Button>
            <Button variant="outline" onClick={() => navigate('/repositories')}>
              Back to repositories
            </Button>
          </div>
        }
      />
    );
  }

  const aiReport =
    analysis.aiReport && typeof analysis.aiReport === 'object' ? analysis.aiReport : {};
  const repositoryName = asText(analysis.repositoryName) || 'Project X-Ray';
  const repositoryFullName = asText(analysis.repositoryFullName);
  const status = asText(analysis.analysisStatus) || 'unknown';
  const statusVariant =
    status === 'completed'
      ? 'success'
      : status === 'failed'
        ? 'danger'
        : status === 'processing'
          ? 'warning'
          : 'neutral';

  const rawReadiness = analysis.readinessScore ?? aiReport.readinessScore;
  const readinessValue = rawReadiness == null ? null : Number(rawReadiness);
  const readinessScore = Number.isFinite(readinessValue)
    ? Math.min(100, Math.max(0, readinessValue))
    : null;

  const architectureText =
    typeof analysis.architecture === 'string'
      ? analysis.architecture.trim()
      : asText(analysis.architecture?.description);
  const frontendArchitecture = asText(aiReport.frontendArchitecture);
  const backendArchitecture = asText(aiReport.backendArchitecture);
  const overview = asText(aiReport.overview);
  const problemStatement = asText(aiReport.problemStatement);
  const applicationFlow = asText(aiReport.applicationFlow);
  const structure = asText(aiReport.structure);
  const databaseText = asText(aiReport.databaseAndModels);
  const authText = asText(aiReport.authentication);
  const walkthrough = asText(aiReport.interviewExplanation);

  const technologies = asArray(analysis.technologies).map(techFrom).filter((tech) => tech.name);
  const dependencies = asArray(analysis.dependencies)
    .map(dependencyFrom)
    .filter(Boolean);
  const dataFlows = asArray(analysis.dataFlows).map(flowFrom).filter(Boolean);
  const importantFiles = asArray(analysis.importantFiles).map(fileFrom).filter((file) => file.path);
  const risks = asArray(analysis.risks).map(asText).filter(Boolean);
  const knowledgeGaps = asArray(
    aiReport.knowledgeGaps?.length ? aiReport.knowledgeGaps : analysis.knowledgeGaps
  )
    .map(asText)
    .filter(Boolean);
  const attackPoints = asArray(
    aiReport.attackPoints?.length ? aiReport.attackPoints : analysis.attackPoints
  )
    .map(asText)
    .filter(Boolean);
  const questions = asArray(aiReport.interviewQuestions).filter((question) =>
    asText(question?.question)
  );
  const features = asArray(aiReport.featureExplanations).filter((feature) =>
    asText(feature?.feature)
  );
  const apis = asArray(aiReport.apis).filter((api) => asText(api?.endpoint));
  const knowledgeMap =
    analysis.knowledgeMap && typeof analysis.knowledgeMap === 'object' && !Array.isArray(analysis.knowledgeMap)
      ? analysis.knowledgeMap
      : {};
  const knowledgeMapEntries = Object.entries(knowledgeMap);
  const preparationPlan =
    aiReport.preparationPlan && typeof aiReport.preparationPlan === 'object'
      ? aiReport.preparationPlan
      : {};
  const preparationGroups = [
    { label: 'Must know', icon: Target, tone: 'text-brand-300', items: asArray(preparationPlan.mustKnow) },
    { label: 'Should know', icon: BookOpen, tone: 'text-brand-400', items: asArray(preparationPlan.shouldKnow) },
    { label: 'Advanced', icon: Zap, tone: 'text-text-subtle', items: asArray(preparationPlan.advanced) },
  ];

  const sectionDefs = [
    {
      id: 'overview',
      label: 'Overview',
      icon: FileCode2,
      show: Boolean(overview || problemStatement || applicationFlow),
      content: (
        <div className="space-y-4">
          {overview && <TextCard>{overview}</TextCard>}
          {problemStatement && <TextCard>{problemStatement}</TextCard>}
          {applicationFlow && (
            <Card variant="subtle">
              <p className="caption text-text-subtle">Application flow</p>
              <p className="body mt-2 whitespace-pre-line text-text-muted">{applicationFlow}</p>
            </Card>
          )}
        </div>
      ),
    },
    {
      id: 'architecture',
      label: 'Architecture',
      icon: Layers,
      show: Boolean(architectureText || frontendArchitecture || backendArchitecture || dataFlows.length),
      content: (
        <div className="space-y-4">
          {architectureText && <TextCard>{architectureText}</TextCard>}
          {(frontendArchitecture || backendArchitecture) && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {hasContent(frontendArchitecture) && (
                <Card variant="subtle">
                  <p className="caption text-text-subtle">Frontend</p>
                  <p className="body mt-2 whitespace-pre-line text-text-muted">{frontendArchitecture}</p>
                </Card>
              )}
              {hasContent(backendArchitecture) && (
                <Card variant="subtle">
                  <p className="caption text-text-subtle">Backend</p>
                  <p className="body mt-2 whitespace-pre-line text-text-muted">{backendArchitecture}</p>
                </Card>
              )}
            </div>
          )}
          {dataFlows.length > 0 && (
            <Card variant="default">
              <p className="caption text-text-subtle">Data flows</p>
              <ul className="mt-3 space-y-2">
                {dataFlows.map((flow, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <Workflow className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" aria-hidden="true" />
                    <span className="body-sm text-text-muted">{flow}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      ),
    },
    {
      id: 'tech-stack',
      label: 'Technology stack',
      icon: Zap,
      show: technologies.length > 0,
      content: (
        <Card variant="default">
          <div className="flex flex-wrap gap-2">
            {technologies.map((tech) => (
              <Badge key={tech.name} variant="outline" size="sm">
                {tech.name}
                {tech.category && <span className="text-text-subtle">· {tech.category}</span>}
              </Badge>
            ))}
          </div>
          {technologies.some((tech) => tech.evidence.length > 0) && (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {technologies
                .filter((tech) => tech.evidence.length > 0)
                .map((tech) => (
                  <li key={tech.name} className="rounded-lg border border-border bg-bg-elevated/50 p-3">
                    <p className="text-sm font-medium text-text">{tech.name}</p>
                    <p className="body-sm mt-1 text-text-subtle">
                      Evidence: {tech.evidence.slice(0, 3).join(', ')}
                    </p>
                  </li>
                ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      id: 'structure',
      label: 'Project structure',
      icon: GitBranch,
      show: Boolean(structure),
      content: <TextCard>{structure}</TextCard>,
    },
    {
      id: 'features',
      label: 'Features',
      icon: BookOpen,
      show: features.length > 0,
      content: (
        <div className="space-y-3">
          {features.map((feature, index) => (
            <Card key={index} variant="subtle">
              <p className="text-sm font-medium text-text">{asText(feature.feature)}</p>
              {asText(feature.explanation) && (
                <p className="body mt-1 text-text-muted">{asText(feature.explanation)}</p>
              )}
            </Card>
          ))}
        </div>
      ),
    },
    {
      id: 'important-files',
      label: 'Important files',
      icon: FileCode2,
      show: importantFiles.length > 0,
      content: (
        <Card variant="default">
          <ul className="space-y-2">
            {importantFiles.map((file) => (
              <li key={file.path} className="flex items-start gap-3 rounded-lg bg-bg-elevated/50 p-3">
                <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate font-mono text-sm text-text">{file.path}</p>
                  {file.reason && <p className="body-sm mt-1 text-text-muted">{file.reason}</p>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ),
    },
    {
      id: 'apis',
      label: 'API endpoints',
      icon: Globe,
      show: apis.length > 0,
      content: (
        <Card variant="default">
          <ul className="space-y-3">
            {apis.map((api, index) => (
              <li key={index} className="rounded-lg border border-border bg-bg-elevated/50 p-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge variant="brand" size="sm">{asText(api.method).toUpperCase() || 'ENDPOINT'}</Badge>
                  <code className="font-mono text-sm text-text">{asText(api.endpoint)}</code>
                </div>
                {asText(api.description) && (
                  <p className="body-sm mt-2 text-text-muted">{asText(api.description)}</p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ),
    },
    {
      id: 'database',
      label: 'Database & models',
      icon: HardDrive,
      show: hasContent(databaseText),
      content: <TextCard>{databaseText}</TextCard>,
    },
    {
      id: 'auth',
      label: 'Authentication',
      icon: Key,
      show: hasContent(authText),
      content: <TextCard>{authText}</TextCard>,
    },
    {
      id: 'knowledge-map',
      label: 'Knowledge map',
      icon: Workflow,
      show: knowledgeMapEntries.length > 0,
      content: (
        <Card variant="default">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            {knowledgeMapEntries.map(([key, value]) => (
              <div key={key} className="border-b border-border/60 pb-3 last:border-0">
                <dt className="caption text-text-subtle">{key.replace(/([A-Z])/g, ' $1')}</dt>
                <dd className="body mt-1 text-text-muted">{formatMapValue(value) || '—'}</dd>
              </div>
            ))}
          </dl>
        </Card>
      ),
    },
    {
      id: 'knowledge-gaps',
      label: 'Knowledge gaps',
      icon: Search,
      show: knowledgeGaps.length > 0,
      content: <BulletList items={knowledgeGaps} icon={Search} tone="text-brand-400" />,
    },
    {
      id: 'interview-questions',
      label: 'Interview questions',
      icon: Target,
      show: questions.length > 0,
      content: (
        <div className="space-y-3">
          {questions.map((question, index) => (
            <QuestionCard key={index} question={question} />
          ))}
        </div>
      ),
    },
    {
      id: 'attack-points',
      label: 'Attack points',
      icon: AlertTriangle,
      show: attackPoints.length > 0,
      content: (
        <BulletList
          items={attackPoints}
          icon={AlertTriangle}
          tone="text-warning-400"
        />
      ),
    },
    {
      id: 'preparation',
      label: 'Preparation plan',
      icon: BookOpen,
      show: preparationGroups.some((group) => group.items.length > 0),
      content: (
        <div className="space-y-6">
          {preparationGroups
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <div key={group.label} className="space-y-3">
                <div className="flex items-center gap-2">
                  <group.icon className={cn('h-5 w-5', group.tone)} aria-hidden="true" />
                  <h3 className="heading-5 text-text">{group.label}</h3>
                  <Badge variant="outline" size="sm">{group.items.length} topics</Badge>
                </div>
                <div className="space-y-2">
                  {group.items.map((item, index) => (
                    <Card key={index} variant="flat" className="border-l-2 border-brand-500/50">
                      <p className="text-sm font-medium text-text">
                        {asText(item?.topic) || 'Untitled topic'}
                      </p>
                      {asText(item?.reason) && (
                        <p className="body-sm mt-1 text-text-muted">{asText(item.reason)}</p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-2">
                        {asText(item?.priority) && (
                          <Badge variant="neutral" size="sm">{asText(item.priority)}</Badge>
                        )}
                        {asText(item?.category) && (
                          <Badge variant="outline" size="sm">{asText(item.category)}</Badge>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
        </div>
      ),
    },
    {
      id: 'walkthrough',
      label: 'Interview walkthrough',
      icon: CheckCircle2,
      show: Boolean(walkthrough),
      content: <TextCard>{walkthrough}</TextCard>,
    },
    {
      id: 'risks',
      label: 'Potential risks',
      icon: AlertTriangle,
      show: risks.length > 0,
      content: <BulletList items={risks} icon={AlertTriangle} tone="text-warning-400" />,
    },
    {
      id: 'dependencies',
      label: `Dependencies (${dependencies.length})`,
      icon: GitBranch,
      show: dependencies.length > 0,
      content: (
        <Card variant="default">
          <ul className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {dependencies.slice(0, 60).map((dependency, index) => (
              <li key={index} className="truncate font-mono text-xs text-text-muted">
                {dependency}
              </li>
            ))}
          </ul>
          {dependencies.length > 60 && (
            <p className="body-sm mt-4 text-text-subtle">
              +{dependencies.length - 60} more dependencies
            </p>
          )}
        </Card>
      ),
    },
  ].filter((section) => section.show);

  return (
    <div className="space-y-8 animate-fade-in">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <p className="caption text-text-subtle">Analysis / X-Ray</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="heading-3 text-text">{repositoryName}</h1>
            <Badge variant={statusVariant} dot>{status}</Badge>
          </div>
          {repositoryFullName && (
            <p className="body mt-1 truncate font-mono text-text-subtle">{repositoryFullName}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => navigate('/repositories')}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Repositories
          </Button>
          <Link to={`/repository/${id}/prepare`}>
            <Button variant="secondary">Preparation plan</Button>
          </Link>
          <Link to={`/repository/${id}/defend`}>
            <Button>
              <Target className="h-4 w-4" aria-hidden="true" />
              Mock interview
            </Button>
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <aside className="hidden lg:block" aria-label="Report sections">
          <nav className="sticky top-24 rounded-xl border border-border bg-bg-card p-3">
            <p className="caption px-2 pb-2 text-text-subtle">On this page</p>
            <ul className="space-y-0.5">
              {sectionDefs.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-text-muted transition-colors hover:bg-bg-hover hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 touch-target"
                  >
                    <section.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{section.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <div className="min-w-0 space-y-8">
          <details className="rounded-xl border border-border bg-bg-card p-3 lg:hidden">
            <summary className="cursor-pointer text-sm font-medium text-text touch-target">On this page</summary>
            <nav className="mt-3 flex flex-wrap gap-2" aria-label="Report sections mobile">
              {sectionDefs.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="rounded-lg border border-border bg-bg-elevated px-2.5 py-1.5 text-xs text-text-muted touch-target max-md:flex max-md:min-h-11 max-md:items-center max-md:justify-center max-md:px-3 max-md:text-sm"
                >
                  {section.label}
                </a>
              ))}
            </nav>
          </details>

          <Card variant="elevated">
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
              <div>
                <p className="caption text-text-subtle">Interview readiness</p>
                <h2 className="heading-4 mt-1 text-text">Project understanding score</h2>
                <p className="body mt-1 max-w-md text-text-muted">
                  {asText(analysis.readinessExplanation) ||
                    'Derived from repository-specific evidence for structure, configuration, testing, and implementation quality.'}
                </p>
              </div>
              <div className="flex items-center gap-5">
                <div className="relative h-24 w-24 shrink-0">
                  <svg className="h-full w-full -rotate-90" aria-hidden="true" focusable="false">
                    <circle
                      cx="48"
                      cy="48"
                      r="42"
                      className="text-bg-hover"
                      stroke="currentColor"
                      strokeWidth="6"
                      fill="none"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r="42"
                      className="text-brand-500"
                      stroke="currentColor"
                      strokeWidth="6"
                      strokeDasharray={264}
                      strokeDashoffset={
                        readinessScore == null
                          ? 264
                          : 264 * (1 - readinessScore / 100)
                      }
                      strokeLinecap="round"
                      fill="none"
                      style={{ transition: 'stroke-dashoffset 1s ease-out' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="heading-4 font-mono tabular-nums text-text">
                      {readinessScore == null ? (
                        <span className="text-sm text-text-subtle">
                          {status === 'processing' ? 'Calculating' : 'Unavailable'}
                        </span>
                      ) : (
                        <CountUp to={readinessScore} duration={1} suffix="%" />
                      )}
                    </span>
                  </div>
                </div>
                <div className="hidden sm:block">
                  {readinessScore == null ? (
                    <p className="body-sm text-text-subtle">
                      {status === 'processing' ? 'Score calculating…' : 'Score unavailable'}
                    </p>
                  ) : (
                    <>
                      <Progress
                        value={readinessScore}
                        size="sm"
                        tone="brand"
                        className="w-32"
                        label="Readiness"
                      />
                      <p className="body-sm mt-2 text-text-subtle">Out of 100</p>
                    </>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {sectionDefs.map((section) => (
            <Section key={section.id} id={section.id} title={section.label} icon={section.icon}>
              {section.content}
            </Section>
          ))}
        </div>
      </div>
    </div>
  );
}

export default ProjectXRayPage;
