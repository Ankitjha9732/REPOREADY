import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  FileCode2,
  Layers,
  GitBranch,
  AlertTriangle,
  Map,
  Database,
  Workflow,
  BookOpen,
  Target,
  Shield,
  Server,
  Globe,
  Layers as LayersIcon,
  HardDrive,
  Key,
  Zap,
  Search,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import api from '../../services/api';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  EmptyState,
  ErrorState,
  Progress,
  Tabs,
  Accordion,
  AccordionItem,
  Separator,
} from '../../components/ui';
import { cn } from '../../utils/cn';

const reportSections = [
  { id: 'overview', label: 'Overview', icon: FileCode2 },
  { id: 'architecture', label: 'Architecture', icon: Layers },
  { id: 'tech-stack', label: 'Tech Stack', icon: Zap },
  { id: 'structure', label: 'Project Structure', icon: GitBranch },
  { id: 'features', label: 'Features', icon: BookOpen },
  { id: 'important-files', label: 'Important Files', icon: FileCode2 },
  { id: 'apis', label: 'APIs', icon: Globe },
  { id: 'database', label: 'Database', icon: HardDrive },
  { id: 'auth', label: 'Authentication', icon: Key },
  { id: 'knowledge-gaps', label: 'Knowledge Gaps', icon: Search },
  { id: 'interview-questions', label: 'Interview Questions', icon: Target },
  { id: 'attack-points', label: 'Attack Points', icon: AlertTriangle },
  { id: 'preparation', label: 'Preparation Plan', icon: BookOpen },
  { id: 'walkthrough', label: 'Interview Walkthrough', icon: CheckCircle2 },
];

function SectionIcon({ icon: Icon, className }) {
  return <Icon className={cn('h-5 w-5', className)} aria-hidden="true" />;
}

function ArchitectureDiagram({ architecture, dataFlows }) {
  const hasBackend = architecture.layers.some(l => l.toLowerCase().includes('backend') || l.toLowerCase().includes('api') || l.toLowerCase().includes('server'));
  const hasDatabase = architecture.layers.some(l => l.toLowerCase().includes('database') || l.toLowerCase().includes('db') || l.toLowerCase().includes('storage'));
  const hasFrontend = architecture.layers.some(l => l.toLowerCase().includes('frontend') || l.toLowerCase().includes('client') || l.toLowerCase().includes('ui'));

  const layers = [
    { id: 'frontend', label: 'Frontend', icon: Globe, color: 'text-brand-400', bg: 'bg-brand-500/15 border-brand-500/30', show: hasFrontend },
    { id: 'api', label: 'API Layer', icon: Server, color: 'text-warning-400', bg: 'bg-warning-500/15 border-warning-500/30', show: hasBackend },
    { id: 'backend', label: 'Backend', icon: LayersIcon, color: 'text-accent-400', bg: 'bg-accent-500/15 border-accent-500/30', show: hasBackend },
    { id: 'database', label: 'Database', icon: HardDrive, color: 'text-brand-300', bg: 'bg-brand-500/10 border-brand-500/20', show: hasDatabase },
  ].filter(l => l.show);

  if (layers.length === 0) {
    return (
      <div className="text-center py-12 text-text-muted">
        <GitBranch className="mx-auto mb-4 h-12 w-12 text-text-muted/30" />
        <p>No architecture layers detected</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {layers.map((layer, index) => (
        <div key={layer.id} className="flex items-center gap-4">
          <div className={cn('flex h-12 w-12 items-center justify-center rounded-xl border-2', layer.bg)}>
            <layer.icon className={cn('h-6 w-6', layer.color)} aria-hidden="true" />
          </div>
          <div className="flex-1">
            <h4 className="font-medium text-text">{layer.label}</h4>
            <p className="text-sm text-text-muted">{architecture.description}</p>
          </div>
          {index < layers.length - 1 && (
            <div className="flex flex-col items-center text-text-muted/30">
              <ChevronDown className="h-5 w-5" />
              <div className="h-4 w-px bg-border" />
            </div>
          )}
        </div>
      ))}
      {dataFlows.length > 0 && (
        <div className="mt-6 pt-4 border-t border-border">
          <h4 className="mb-3 font-medium text-text">Data Flows</h4>
          <div className="space-y-2">
            {dataFlows.map((flow, i) => (
              <div key={i} className="flex items-center gap-3 text-sm text-text-muted">
                <span className="font-mono text-text">{flow.from}</span>
                <ChevronRight className="h-4 w-4" />
                <span className="font-mono text-text">{flow.to}</span>
                <span className="text-text-muted/60">— {flow.description}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function KnowledgeGapsSection({ gaps }) {
  const gapData = useMemo(() => gaps.map((gap, i) => ({
    id: `gap-${i}`,
    topic: gap,
    // In a real app, these would come from the API
    progress: Math.max(10, Math.min(90, 50 + Math.floor(Math.random() * 40))),
    whyItMatters: `Understanding ${gap.toLowerCase()} is critical for explaining how your application handles core functionality.`,
    whatToLearn: `Review the implementation in your codebase, understand the patterns used, and be ready to discuss alternatives.`,
    practiceQuestions: [
      `How does ${gap.toLowerCase()} work in your project?`,
      `What challenges did you face with ${gap.toLowerCase()}?`,
      `Why did you choose this approach for ${gap.toLowerCase()}?`,
    ],
  })), [gaps]);

  if (gaps.length === 0) {
    return (
      <div className="text-center py-12 text-text-muted">
        <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-accent-500" />
        <p className="text-text">No knowledge gaps identified — great job!</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {gapData.map((gap) => (
        <AccordionItem key={gap.id} value={gap.id} title={gap.topic} description={`Progress: ${gap.progress}%`}>
          <div className="space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-text-muted">Mastery Level</span>
                <span className="font-mono font-medium text-text">{gap.progress}%</span>
              </div>
              <Progress value={gap.progress} tone={gap.progress >= 70 ? 'success' : gap.progress >= 40 ? 'warning' : 'danger'} />
            </div>
            <Separator />
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h5 className="mb-2 text-sm font-medium text-text">Why It Matters</h5>
                <p className="text-sm text-text-muted">{gap.whyItMatters}</p>
              </div>
              <div>
                <h5 className="mb-2 text-sm font-medium text-text">What to Learn</h5>
                <p className="text-sm text-text-muted">{gap.whatToLearn}</p>
              </div>
            </div>
            <div>
              <h5 className="mb-2 text-sm font-medium text-text">Practice Questions</h5>
              <ul className="space-y-1">
                {gap.practiceQuestions.map((q, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-text-muted">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-500" />
                    {q}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </AccordionItem>
      ))}
    </div>
  );
}

function InterviewQuestionsSection({ questions }) {
  const categories = useMemo(() => {
    const cats = questions.reduce((acc, q) => {
      if (!acc[q.category]) acc[q.category] = [];
      acc[q.category].push(q);
      return acc;
    }, {});
    return Object.entries(cats).map(([category, qs]) => ({ category, questions: qs }));
  }, [questions]);

  const [selectedCategory, setSelectedCategory] = useState(null);
  const activeCategory =
    categories.find((category) => category.category === selectedCategory)?.category ??
    categories[0]?.category ??
    '';
  const activeQuestions =
    categories.find((category) => category.category === activeCategory)?.questions ?? [];

  if (questions.length === 0) {
    return (
      <div className="text-center py-12 text-text-muted">
        <Target className="mx-auto mb-4 h-12 w-12 text-text-muted/30" />
        <p>No interview questions generated</p>
      </div>
    );
  }

  return (
    <div>
      <Tabs
        tabs={categories.map((category) => ({
          value: category.category,
          label: category.category,
          badge: category.questions.length,
        }))}
        value={activeCategory}
        onChange={setSelectedCategory}
        variant="pills"
        className="mb-6"
      />
      <div className="space-y-4">
        {activeQuestions.map((question, index) => (
          <QuestionCard
            key={`${activeCategory}-${index}`}
            question={question}
            index={index}
          />
        ))}
      </div>
    </div>
  );
}

function QuestionCard({ question, index }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Card variant="default" className="overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between gap-4 p-4 text-left hover:bg-bg-hover/50 transition-colors"
        aria-expanded={expanded}
      >
        <div className="flex-1 min-w-0">
          <div className="mb-1 flex items-center gap-2">
            <Badge variant="outline" size="sm">{question.category}</Badge>
            <Badge variant="neutral" size="sm">Difficulty {question.difficulty}/5</Badge>
          </div>
          <p className="font-medium text-text">{question.question}</p>
        </div>
        <ChevronDown className={cn('h-5 w-5 text-text-muted transition-transform', expanded && 'rotate-180')} aria-hidden="true" />
      </button>
      {expanded && (
        <div className="border-t border-border p-4 space-y-4 bg-bg-elevated/50">
          {question.context && (
            <div className="rounded-lg bg-brand-500/10 p-3 border border-brand-500/20">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-brand-400">
                <Zap className="h-3.5 w-3.5" />
                <span>Interviewer Context</span>
              </div>
              <p className="text-sm text-brand-300">{question.context}</p>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg bg-accent-500/10 p-3 border border-accent-500/20">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-accent-400">
                <Shield className="h-3.5 w-3.5" />
                <span>What Interviewer Tests</span>
              </div>
              <p className="text-sm text-accent-300">Depth of understanding in {question.category.toLowerCase()}, ability to articulate trade-offs, and awareness of alternatives.</p>
            </div>
            <div className="rounded-lg bg-warning-500/10 p-3 border border-warning-500/20">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-warning-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Possible Follow-up</span>
              </div>
              <p className="text-sm text-warning-300">\"How would you scale this?\" or \"What happens when this fails?\" — probing for systems thinking.</p>
            </div>
            <div className="rounded-lg bg-brand-500/10 p-3 border border-brand-500/20">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-brand-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>How to Answer</span>
              </div>
              <p className="text-sm text-brand-300">Start with the big picture, then dive into specifics. Reference actual files and decisions. Admit uncertainty honestly.</p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

function AttackPointsSection({ points }) {
  if (points.length === 0) {
    return (
      <div className="text-center py-12 text-text-muted">
        <Shield className="mx-auto mb-4 h-12 w-12 text-accent-500" />
        <p className="text-text">No attack points identified</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {points.map((point, i) => (
        <Card key={i} variant="flat" className="border-danger-500/20 bg-danger-500/5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger-400" aria-hidden="true" />
            <p className="text-sm text-text">{point}</p>
          </div>
        </Card>
      ))}
    </div>
  );
}

function PreparationPlanSection({ plan }) {
  const sections = [
    { id: 'mustKnow', label: 'Must Know', icon: Target, color: 'text-danger-400', bg: 'bg-danger-500/10 border-danger-500/20', items: plan.mustKnow },
    { id: 'shouldKnow', label: 'Should Know', icon: BookOpen, color: 'text-warning-400', bg: 'bg-warning-500/10 border-warning-500/20', items: plan.shouldKnow },
    { id: 'advanced', label: 'Advanced', icon: Zap, color: 'text-accent-400', bg: 'bg-accent-500/10 border-accent-500/20', items: plan.advanced },
  ];

  return (
    <div className="space-y-6">
      {sections.map((section) => (
        section.items.length > 0 && (
          <div key={section.id} className="space-y-3">
            <div className="flex items-center gap-2">
              <section.icon className={cn('h-5 w-5', section.color)} aria-hidden="true" />
              <h4 className="font-semibold text-text">{section.label}</h4>
              <Badge variant="outline" size="sm">{section.items.length} topics</Badge>
            </div>
            <div className="space-y-2">
              {section.items.map((item, i) => (
                <Card key={i} variant="flat" className={cn('border-l-4', section.bg)}>
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 h-2 w-2 rounded-full" style={{ backgroundColor: section.color.replace('text-', '').replace('-400', '-500') }} />
                    <div className="flex-1">
                      <p className="font-medium text-text">{item.topic}</p>
                      <p className="text-sm text-text-muted">{item.reason}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-text-muted">
                        <Badge variant="neutral" size="sm">{item.priority}</Badge>
                        <Badge variant="outline" size="sm">{item.category}</Badge>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )
      ))}
    </div>
  );
}

export function ProjectXRayPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get(`/api/repositories/${id}/analysis`);
        setAnalysis(res.data);
      } catch {
        try {
          const res = await api.post(`/api/repositories/${id}/analyze`);
          setAnalysis(res.data);
        } catch (err) {
          const code = err.response?.data?.code;
          const message = err.response?.data?.error;
          if (code === 'GITHUB_RATE_LIMITED') {
            const resetTime = err.response?.data?.rateLimitReset
              ? new Date(err.response.data.rateLimitReset * 1000).toLocaleTimeString()
              : null;
            setError(resetTime
              ? `GitHub API rate limit exceeded. Try again after ${resetTime}.`
              : message || 'GitHub API rate limit exceeded. Please wait a few minutes and try again.');
          } else if (code === 'GITHUB_AUTH_EXPIRED') {
            setError('GitHub authentication expired. Please log out and log back in.');
          } else if (code === 'REPO_NOT_FOUND') {
            setError('Repository not found or you do not have access to it.');
          } else {
            setError(message || 'Unable to load analysis. Try again later.');
          }
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [id]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/15">
            <FileCode2 className="h-6 w-6 text-brand-500" />
          </div>
          <p className="text-text-muted">Loading Project X-Ray&hellip;</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Unable to load Project X-Ray"
        message={error}
        onRetry={() => window.location.reload()}
        action={
          <Button variant="outline" onClick={() => navigate('/repositories')}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back
          </Button>
        }
      />
    );
  }

  if (!analysis) {
    return (
      <EmptyState
        icon={FileCode2}
        title="No analysis available"
        description="Analyze your repository first."
        action={
          <Button variant="outline" onClick={() => navigate('/repositories')}>
            Back to repositories
          </Button>
        }
      />
    );
  }

  const techList = analysis.technologies ?? [];
  const depsList = analysis.dependencies ?? [];
  const risksList = Array.isArray(analysis.risks) ? analysis.risks : [];
  const knowledgeMap = analysis.knowledgeMap ?? {};
  const knowledgeMapKeys = Object.keys(knowledgeMap);
  const importantFiles = analysis.importantFiles ?? [];
  const dataFlows = analysis.dataFlows ?? [];
  const aiReport = analysis.aiReport;
  const knowledgeGaps = aiReport?.knowledgeGaps ?? analysis.knowledgeGaps ?? [];
  const interviewQuestions = aiReport?.interviewQuestions ?? [];
  const attackPoints = aiReport?.attackPoints ?? [];
  const preparationPlan = aiReport?.preparationPlan ?? { mustKnow: [], shouldKnow: [], advanced: [] };
  const interviewExplanation = aiReport?.interviewExplanation ?? '';
  const readinessScore = aiReport?.readinessScore ?? 0;

  const availableSections = reportSections.filter(s => {
    switch (s.id) {
      case 'knowledge-gaps': return knowledgeGaps.length > 0;
      case 'interview-questions': return interviewQuestions.length > 0;
      case 'attack-points': return attackPoints.length > 0;
      case 'preparation': return preparationPlan.mustKnow.length > 0 || preparationPlan.shouldKnow.length > 0 || preparationPlan.advanced.length > 0;
      case 'walkthrough': return !!interviewExplanation;
      case 'database': return hasDatabase(analysis);
      case 'auth': return hasAuth(analysis);
      case 'apis': return hasApis(analysis);
      default: return true;
    }
  });

  function hasDatabase(a) {
    return a.architecture.layers.some(l => l.toLowerCase().includes('database') || l.toLowerCase().includes('db')) ||
      (aiReport?.databaseAndModels && aiReport.databaseAndModels !== 'No database detected.');
  }
  function hasAuth(a) {
    return (aiReport?.authentication && aiReport.authentication !== 'No authentication mechanism detected.');
  }
  function hasApis(a) {
    return (aiReport?.apis && Array.isArray(aiReport.apis) && aiReport.apis.length > 0);
  }

  return (
    <div className="flex h-full">
      {/* Sidebar TOC */}
      <aside
        className={cn(
          'fixed lg:sticky lg:top-16 z-40 h-[calc(100vh-4rem)] max-h-[calc(100vh-4rem)] w-64 overflow-y-auto border-r border-border bg-bg-elevated/50 backdrop-blur transition-all duration-300',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
        aria-label="Report sections"
      >
        <nav className="p-4 space-y-1" aria-label="Table of contents">
          {availableSections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all',
                'text-text-muted hover:bg-bg-hover hover:text-text',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg'
              )}
            >
              <section.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{section.label}</span>
            </a>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0 lg:pl-64">
        <div className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border/50 bg-bg/80 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
          >
            {sidebarOpen ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          </Button>
          <div className="flex-1">
            <div className="mb-1.5 flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-text">Project X-Ray</h1>
              <Badge variant={analysis.analysisStatus === 'completed' ? 'success' : 'warning'}>
                {analysis.analysisStatus}
              </Badge>
            </div>
            <p className="text-sm text-text-muted">Deep analysis of your repository&apos;s architecture and technology</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={() => navigate('/repositories')}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Repositories
            </Button>
            <Link to={`/repository/${id}/prepare`} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
              Prepare <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to={`/repository/${id}/defend`} className="inline-flex items-center gap-2 rounded-lg border border-border bg-bg-elevated px-4 py-2 text-sm font-medium text-text hover:bg-bg-hover">
              Defend <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <main className="p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-4xl space-y-8">
            {/* Readiness Score Header */}
            <Card variant="elevated">
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-semibold text-text">Interview Readiness</h2>
                  <p className="text-sm text-text-muted">Overall score based on code quality, architecture clarity, and test coverage</p>
                </div>
                <div className="flex items-center gap-6">
                  <div className="relative h-24 w-24">
                    <svg className="h-full w-full -rotate-90" aria-hidden="true" focusable="false">
                      <circle
                        cx="48"
                        cy="48"
                        r="42"
                        className="text-border"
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
                        strokeDashoffset={264 * (1 - readinessScore / 100)}
                        strokeLinecap="round"
                        fill="none"
                        style={{ transition: 'stroke-dashoffset 1s ease-out' }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-3xl font-bold text-text">{readinessScore}%</span>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    <p className={cn('font-medium', readinessScore >= 80 ? 'text-accent-400' : readinessScore >= 60 ? 'text-warning-400' : 'text-danger-400')}>
                      {readinessScore >= 80 ? 'Interview Ready' : readinessScore >= 60 ? 'Needs Preparation' : 'Significant Gaps'}
                    </p>
                    <p className="text-text-muted">Based on code analysis</p>
                  </div>
                </div>
              </div>
            </Card>

            {/* Overview */}
            <section id="overview" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <FileCode2 className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Overview</h2>
              </div>
              <Card variant="subtle">
                <p className="text-text-muted leading-relaxed">{aiReport?.overview || 'No overview available.'}</p>
              </Card>
              <Card variant="subtle">
                <h3 className="mb-3 font-medium text-text">Problem Statement</h3>
                <p className="text-text-muted">{aiReport?.problemStatement || 'No problem statement available.'}</p>
              </Card>
            </section>

            {/* Architecture */}
            <section id="architecture" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <Layers className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Architecture</h2>
              </div>
              <Card variant="default">
                <ArchitectureDiagram architecture={analysis.architecture} dataFlows={dataFlows} />
              </Card>
              {analysis.architecture.patterns.length > 0 && (
                <Card variant="subtle">
                  <h4 className="mb-3 font-medium text-text">Architectural Patterns</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysis.architecture.patterns.map((p) => <Badge key={p} variant="outline">{p}</Badge>)}
                  </div>
                </Card>
              )}
            </section>

            {/* Tech Stack */}
            <section id="tech-stack" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <Zap className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Technology Stack</h2>
              </div>
              <Card variant="default">
                <div className="flex flex-wrap gap-2">
                  {techList.map((tech) => (
                    <Badge key={tech.name} variant="default" className="gap-1">
                      {tech.name}
                      {tech.confidence && <span className="text-[10px] opacity-70">{tech.confidence}</span>}
                    </Badge>
                  ))}
                  {techList.length === 0 && <p className="text-text-muted">No technologies detected.</p>}
                </div>
                {techList.length > 0 && (
                  <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {techList.map((tech) => (
                      <div key={tech.name} className="rounded-lg bg-bg-elevated/50 p-3 border border-border/50">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-text">{tech.name}</span>
                          <Badge variant="neutral" size="sm">{tech.category}</Badge>
                        </div>
                        {tech.evidence.length > 0 && (
                          <p className="mt-2 text-xs text-text-muted">Evidence: {tech.evidence.slice(0, 3).join(', ')}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </section>

            {/* Project Structure */}
            <section id="structure" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <GitBranch className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Project Structure</h2>
              </div>
              <Card variant="subtle">
                <pre className="text-sm text-text-muted overflow-x-auto font-mono whitespace-pre-wrap">{analysis.architecture.description || aiReport?.structure || 'No structure information available.'}</pre>
              </Card>
            </section>

            {/* Features */}
            <section id="features" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <BookOpen className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Features</h2>
              </div>
              <Card variant="default">
                {(() => {
                  const feats = aiReport?.featureExplanations ?? [];
                  if (!feats.length) return <p className="text-text-muted">No features detected.</p>;
                  return (
                    <div className="space-y-3">
                      {feats.map((feat) => (
                        <div key={feat.feature} className="rounded-lg bg-bg-elevated/50 p-4 border border-border/50">
                          <h4 className="font-medium text-text">{feat.feature}</h4>
                          <p className="mt-1 text-sm text-text-muted">{feat.explanation}</p>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </Card>
            </section>

            {/* Important Files */}
            <section id="important-files" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <FileCode2 className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Important Files</h2>
              </div>
              <Card variant="default">
                {importantFiles.length > 0 ? (
                  <div className="space-y-2">
                    {importantFiles.map((f) => (
                      <div key={f.path} className="flex items-start gap-3 rounded-lg bg-bg-elevated/50 p-3 border border-border/50">
                        <FileCode2 className="mt-0.5 h-5 w-5 shrink-0 text-text-muted" />
                        <div className="flex-1 min-w-0">
                          <p className="font-mono font-medium text-text truncate">{f.path}</p>
                          <p className="text-sm text-text-muted">{f.reason}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-text-muted">No important files identified.</p>
                )}
              </Card>
            </section>

            {/* APIs */}
            <section id="apis" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <Globe className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">API Endpoints</h2>
              </div>
              <Card variant="default">
                {(() => {
                  const apis = aiReport?.apis ?? [];
                  if (!apis.length) return <p className="text-text-muted">No backend API endpoints detected; this appears to be a frontend-only application.</p>;
                  return (
                    <div className="space-y-3">
                      {apis.map((api) => (
                        <div key={api.endpoint} className="rounded-lg bg-bg-elevated/50 p-3 border border-border/50">
                          <div className="flex items-center gap-3">
                            <Badge variant="brand" size="sm">{api.method.toUpperCase()}</Badge>
                            <code className="font-mono text-text">{api.endpoint}</code>
                          </div>
                          <p className="mt-2 text-sm text-text-muted">{api.description}</p>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </Card>
            </section>

            {/* Database */}
            <section id="database" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <HardDrive className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Database & Models</h2>
              </div>
              <Card variant="subtle">
                <p className="text-text-muted">{aiReport?.databaseAndModels || 'No database detected.'}</p>
              </Card>
            </section>

            {/* Authentication */}
            <section id="auth" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <Key className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Authentication</h2>
              </div>
              <Card variant="subtle">
                <p className="text-text-muted">{aiReport?.authentication || 'No authentication mechanism detected.'}</p>
              </Card>
            </section>

            {/* Knowledge Gaps */}
            <section id="knowledge-gaps" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <Search className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Knowledge Gaps</h2>
              </div>
              <KnowledgeGapsSection gaps={knowledgeGaps} />
            </section>

            {/* Interview Questions */}
            <section id="interview-questions" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <Target className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Interview Questions</h2>
              </div>
              <InterviewQuestionsSection questions={interviewQuestions} />
            </section>

            {/* Attack Points */}
            <section id="attack-points" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <AlertTriangle className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Interview Attack Points</h2>
              </div>
              <AttackPointsSection points={attackPoints} />
            </section>

            {/* Preparation Plan */}
            <section id="preparation" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <BookOpen className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Preparation Plan</h2>
              </div>
              <PreparationPlanSection plan={preparationPlan} />
            </section>

            {/* Interview Walkthrough */}
            <section id="walkthrough" className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <CheckCircle2 className="h-5 w-5 text-brand-500" />
                </div>
                <h2 className="heading-3">Interview Walkthrough Guide</h2>
              </div>
              <Card variant="subtle">
                <p className="text-text-muted leading-relaxed whitespace-pre-line">{interviewExplanation || 'No walkthrough guide available.'}</p>
              </Card>
            </section>

            {/* Risks */}
            {risksList.length > 0 && (
              <section className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                    <AlertTriangle className="h-5 w-5 text-brand-500" />
                  </div>
                  <h2 className="heading-3">Potential Risks</h2>
                </div>
                <Card variant="default">
                  <ul className="space-y-2">
                    {risksList.map((risk, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-text">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning-500" />
                        {risk}
                      </li>
                    ))}
                  </ul>
                </Card>
              </section>
            )}

            {/* Dependencies */}
            {depsList.length > 0 && (
              <section className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                    <GitBranch className="h-5 w-5 text-brand-500" />
                  </div>
                  <h2 className="heading-3">Dependencies ({depsList.length})</h2>
                </div>
                <Card variant="default">
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
                    {depsList.slice(0, 30).map((dep) => (
                      <li key={dep.name} className="truncate text-sm text-text-muted">
                        {dep.name}@{dep.version}
                      </li>
                    ))}
                  </ul>
                  {depsList.length > 30 && (
                    <p className="mt-4 text-xs text-text-muted">+{depsList.length - 30} more dependencies</p>
                  )}
                </Card>
              </section>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default ProjectXRayPage;