import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  RefreshCw,
  Target,
  Zap,
} from 'lucide-react';
import api from '../../services/api';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  EmptyState,
  ErrorState,
  PageLoader,
} from '../../components/ui';
import CountUp from '../../components/reactbits/CountUp';
import { cn } from '../../utils/cn';

const asArray = (value) => (Array.isArray(value) ? value : []);
const timeOptions = [1, 2, 4, 8, 16];

function CountCard({ label, value, icon: Icon, tone }) {
  return (
    <Card variant="subtle" padding="sm">
      <div className="flex items-center justify-between gap-3">
        <p className="caption text-text-subtle">{label}</p>
        <span
          className={cn(
            'flex h-9 w-9 items-center justify-center rounded-lg ring-1 ring-inset',
            tone
          )}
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

function StudyItem({ item }) {
  return (
    <Card variant="flat" className="border-l-2 border-brand-500/40">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-text">{item?.topic ?? 'Untitled topic'}</p>
          {item?.reason && <p className="body-sm mt-1 text-text-muted">{item.reason}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          {item?.priority && <Badge variant="neutral" size="sm">{item.priority}</Badge>}
          {item?.category && <Badge variant="outline" size="sm">{item.category}</Badge>}
        </div>
      </div>
    </Card>
  );
}

function PreparationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState(null);
  const [hours, setHours] = useState(2);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setLoadError(null);
    setPlan(null);
    try {
      const res = await api.get(`/api/preparation/${id}/plan?hours=${hours}`);
      setPlan(res.data);
    } catch (err) {
      if (err.response?.status !== 404) {
        setLoadError(err.response?.data?.error || 'Unable to load preparation plan.');
      }
    } finally {
      setLoading(false);
    }
  }, [id, hours]);

  useEffect(() => {
    void load();
  }, [load]);

  const generatePlan = async () => {
    if (!id || generating) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      const res = await api.post(`/api/preparation/${id}/plan`, { hours });
      setPlan(res.data);
    } catch (err) {
      setGenerateError(err.response?.data?.error || 'Unable to generate preparation plan.');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return <PageLoader label="Loading preparation plan…" />;
  }

  if (loadError) {
    return (
      <ErrorState
        title="Couldn't load preparation plan"
        message={loadError}
        onRetry={() => void load()}
        action={
          <Button variant="outline" onClick={() => navigate(`/repository/${id}/xray`)}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to X-Ray
          </Button>
        }
      />
    );
  }

  const groups = [
    {
      key: 'must-know',
      label: 'Must know',
      description: 'Critical topics to explain confidently.',
      icon: Target,
      tone: 'bg-brand-500/10 text-brand-300 ring-brand-500/20',
      items: asArray(plan?.mustKnow),
    },
    {
      key: 'should-know',
      label: 'Should know',
      description: 'Important for deeper, stronger answers.',
      icon: BookOpen,
      tone: 'bg-brand-500/10 text-brand-400 ring-brand-500/20',
      items: asArray(plan?.shouldKnow),
    },
    {
      key: 'advanced',
      label: 'Advanced',
      description: 'Topics that demonstrate deeper systems thinking.',
      icon: Zap,
      tone: 'bg-bg-hover text-text-muted ring-border',
      items: asArray(plan?.advanced),
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-8 animate-fade-in">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="caption text-text-subtle">Preparation</p>
          <h1 className="heading-3 mt-1 text-text">Preparation plan</h1>
          <p className="body mt-1 text-text-muted">
            Prioritized topics based on your repository analysis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => navigate(`/repository/${id}/xray`)}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to X-Ray
          </Button>
          <Link to={`/repository/${id}/defend`}>
            <Button>
              <Target className="h-4 w-4" aria-hidden="true" />
              Mock interview
            </Button>
          </Link>
        </div>
      </header>

      <Card variant="default">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <CardTitle>Plan settings</CardTitle>
            <CardDescription>
              Choose how much time you have. Changing it reloads your plan.
            </CardDescription>
            <div
              className="mt-4 flex flex-wrap gap-2"
              role="group"
              aria-label="Preparation time"
            >
              {timeOptions.map((option) => {
                const active = hours === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setHours(option)}
                    aria-pressed={active}
                    className={cn(
                      'h-9 rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 touch-target max-md:h-11 max-md:px-5',
                      active
                        ? 'bg-brand-600 text-white shadow-sm shadow-brand-500/20'
                        : 'border border-border bg-bg-elevated text-text-muted hover:bg-bg-hover hover:text-text'
                    )}
                  >
                    {option}h
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            {plan?.estimatedTime && (
              <p className="body-sm text-text-muted">{plan.estimatedTime}</p>
            )}
            {plan?.targetRole && (
              <Badge variant="outline" size="sm">{plan.targetRole}</Badge>
            )}
            <Button onClick={generatePlan} isLoading={generating}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {plan ? 'Regenerate plan' : 'Generate plan'}
            </Button>
          </div>
        </div>
        {generateError && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-3 rounded-lg border border-danger-500/30 bg-danger-500/10 p-3"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger-400" aria-hidden="true" />
            <p className="body-sm flex-1 text-text">{generateError}</p>
            <Button variant="ghost" size="sm" onClick={generatePlan}>
              Retry
            </Button>
          </div>
        )}
      </Card>

      {!plan ? (
        <EmptyState
          icon={Clock}
          title="No plan generated yet"
          description="Generate a prioritized study plan for the selected preparation time."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {groups.map((group) => (
              <CountCard
                key={group.key}
                label={group.label}
                value={group.items.length}
                icon={group.icon}
                tone={group.tone}
              />
            ))}
          </div>

          <div className="space-y-8">
            {groups
              .filter((group) => group.items.length > 0)
              .map((group) => (
                <section key={group.key} className="space-y-4">
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset',
                        group.tone
                      )}
                    >
                      <group.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="heading-4 text-text">{group.label}</h2>
                      <p className="body-sm text-text-subtle">{group.description}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {group.items.map((item, index) => (
                      <StudyItem key={`${group.key}-${index}`} item={item} />
                    ))}
                  </div>
                </section>
              ))}
          </div>

          <Card variant="subtle" className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Ready to practice?</CardTitle>
              <CardDescription className="mt-1">
                Use these topics to focus your project defense.
              </CardDescription>
            </div>
            <Link to={`/repository/${id}/defend`}>
              <Button>
                Start mock interview
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </Card>
        </>
      )}
    </div>
  );
}

export default PreparationPage;
