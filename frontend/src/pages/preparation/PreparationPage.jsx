import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Target,
  Clock,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Lightbulb,
} from 'lucide-react';
import api from '../../services/api';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  Badge,
  Progress,
} from '../../components/ui';
import { cn } from '../../utils/cn';

function StudyItemCard({ item, index, color, bg, border }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Card
      key={index}
      variant="flat"
      className={cn('border-l-4 transition-all', border, expanded && 'shadow-md')}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-start justify-between gap-4 p-4 text-left hover:bg-bg-hover/50 transition-colors"
        aria-expanded={expanded}
      >
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className={cn('mt-1 h-2 w-2 rounded-full shrink-0', color.replace('text-', 'bg-').replace('-400', '-500'))} />
          <div>
            <p className="font-medium text-text">{item.topic}</p>
            <p className="text-sm text-text-muted">{item.reason}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" size="sm">{item.priority}</Badge>
          <Badge variant="neutral" size="sm">{item.category}</Badge>
          {expanded ? <ChevronUp className="h-5 w-5 text-text-muted" /> : <ChevronDown className="h-5 w-5 text-text-muted" />}
        </div>
      </button>
      {expanded && (
        <div className="border-t border-border px-4 pb-4 bg-bg-elevated/30">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={cn('rounded-lg p-3', bg)}>
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium" style={{ color: color.replace('text-', '') }}>
                <Lightbulb className="h-3.5 w-3.5" />
                <span>Why This Matters</span>
              </div>
              <p className="text-sm" style={{ color: color.replace('text-', '').replace('-400', '-300') }}>
                Understanding <strong>{item.topic}</strong> is critical because {item.reason.toLowerCase()}. Interviewers often probe this area to assess your depth.
              </p>
            </div>
            <div className={cn('rounded-lg p-3', bg)}>
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium" style={{ color: color.replace('text-', '') }}>
                <BookOpen className="h-3.5 w-3.5" />
                <span>What to Study</span>
              </div>
              <ul className="space-y-1 text-sm" style={{ color: color.replace('text-', '').replace('-400', '-300') }}>
                <li>• Review the implementation in your codebase</li>
                <li>• Understand the patterns and trade-offs used</li>
                <li>• Be ready to discuss alternatives and improvements</li>
                <li>• Practice explaining it in 2 minutes</li>
              </ul>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-border/50">
            <h5 className="mb-2 text-sm font-medium text-text">Practice Questions</h5>
            <ul className="space-y-1 text-sm text-text-muted">
              <li>• "Walk me through how {item.topic.toLowerCase()} works in your project"</li>
              <li>• "What challenges did you face with {item.topic.toLowerCase()}?"</li>
              <li>• "Why did you choose this approach over alternatives?"</li>
              <li>• "How would you scale or improve this?"</li>
            </ul>
          </div>
        </div>
      )}
    </Card>
  );
}

function PreparationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hours, setHours] = useState(2);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/preparation/${id}/plan?hours=${hours}`);
        setPlan(res.data);
      } catch {
        // Plan not generated yet, show generator
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [id, hours]);

  const generatePlan = async () => {
    if (!id || generating) return;
    setGenerating(true);
    try {
      const res = await api.post(`/api/preparation/${id}/plan`, { hours });
      setPlan(res.data);
    } catch {
      setError('Unable to generate preparation plan.');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/15">
            <BookOpen className="h-6 w-6 text-brand-500" />
          </div>
          <p className="text-text-muted">Loading preparation plan&hellip;</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-danger-500" />
          <p className="text-danger-400">{error}</p>
          <Button variant="outline" onClick={() => navigate(`/repository/${id}/xray`)} className="mt-4">
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to X-Ray
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border/50 bg-bg/80 backdrop-blur-md px-4 sm:px-6 lg:px-8">
        <Button variant="ghost" size="icon" onClick={() => navigate(`/repository/${id}/xray`)}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="mb-1.5 flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-text">Preparation Plan</h1>
          </div>
          <p className="text-sm text-text-muted">Personalized study plan based on your repository analysis</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-4xl space-y-8">
          {!plan ? (
            <Card variant="elevated">
              <CardHeader>
                <CardTitle>Generate Your Plan</CardTitle>
                <CardDescription>
                  Tell us how much time you have and we&apos;ll create a prioritized study plan.
                </CardDescription>
              </CardHeader>
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-text mb-3">Available preparation time</label>
                  <div className="flex flex-wrap gap-3">
                    {[1, 2, 4, 8, 16].map((h) => (
                      <button
                        key={h}
                        onClick={() => setHours(h)}
                        className={cn(
                          'rounded-lg px-5 py-3 text-sm font-medium transition-all',
                          hours === h
                            ? 'bg-brand-600 text-white shadow-brand-500/20'
                            : 'bg-bg-elevated text-text-muted hover:bg-bg-hover hover:text-text border border-border'
                        )}
                      >
                        {h}h
                      </button>
                    ))}
                  </div>
                </div>
                <Button onClick={() => void generatePlan()} disabled={generating} size="lg" fullWidth>
                  {generating ? 'Generating Plan&hellip;' : 'Generate Plan'}
                </Button>
              </div>
            </Card>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <Card variant="subtle">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-danger-500/15">
                      <Target className="h-5 w-5 text-danger-500" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-text">{plan.mustKnow.length}</p>
                      <p className="text-xs text-text-muted">Must Know</p>
                    </div>
                  </div>
                </Card>
                <Card variant="subtle">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning-500/15">
                      <BookOpen className="h-5 w-5 text-warning-500" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-text">{plan.shouldKnow.length}</p>
                      <p className="text-xs text-text-muted">Should Know</p>
                    </div>
                  </div>
                </Card>
                <Card variant="subtle">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-500/15">
                      <Clock className="h-5 w-5 text-accent-500" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-text">{plan.advanced.length}</p>
                      <p className="text-xs text-text-muted">Advanced</p>
                    </div>
                  </div>
                </Card>
              </div>

              <div className="space-y-6">
                {plan.mustKnow.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-danger-500/15">
                        <Target className="h-5 w-5 text-danger-500" />
                      </div>
                      <div>
                        <h2 className="heading-4">Must Know</h2>
                        <p className="text-sm text-text-muted">Critical topics — you must be able to explain these confidently</p>
                      </div>
                    </div>
                    {plan.mustKnow.map((item, i) => (
                      <StudyItemCard
                        key={`must-${i}`}
                        item={item}
                        index={i}
                        color="text-danger-400"
                        bg="bg-danger-500/10"
                        border="border-danger-500/20"
                      />
                    ))}
                  </section>
                )}

                {plan.shouldKnow.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning-500/15">
                        <BookOpen className="h-5 w-5 text-warning-500" />
                      </div>
                      <div>
                        <h2 className="heading-4">Should Know</h2>
                        <p className="text-sm text-text-muted">Important for deeper understanding — strengthens your answers</p>
                      </div>
                    </div>
                    {plan.shouldKnow.map((item, i) => (
                      <StudyItemCard
                        key={`should-${i}`}
                        item={item}
                        index={i}
                        color="text-warning-400"
                        bg="bg-warning-500/10"
                        border="border-warning-500/20"
                      />
                    ))}
                  </section>
                )}

                {plan.advanced.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-500/15">
                        <ArrowRight className="h-5 w-5 text-accent-500" />
                      </div>
                      <div>
                        <h2 className="heading-4">Advanced</h2>
                        <p className="text-sm text-text-muted">For standing out — demonstrates systems thinking and maturity</p>
                      </div>
                    </div>
                    {plan.advanced.map((item, i) => (
                      <StudyItemCard
                        key={`adv-${i}`}
                        item={item}
                        index={i}
                        color="text-accent-400"
                        bg="bg-accent-500/10"
                        border="border-accent-500/20"
                      />
                    ))}
                  </section>
                )}
              </div>

              <div className="flex justify-center">
                <Link to={`/repository/${id}/defend`}>
                  <Button size="lg" fullWidth className="max-w-xs">
                    Start Interview Defense <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default PreparationPage;