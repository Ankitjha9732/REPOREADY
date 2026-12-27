import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Code2,
  Layers,
  Lightbulb,
  RefreshCw,
  Send,
  Target,
  Zap,
} from 'lucide-react';
import api from '../../services/api';
import { unwrapAnalysisPayload } from '../../utils/analysisPayload';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageLoader,
  Progress,
  Textarea,
} from '../../components/ui';
import CountUp from '../../components/reactbits/CountUp';

const categoryIconMap = {
  fundamentals: BookOpen,
  'project-understanding': Target,
  'project-overview': Target,
  architecture: Layers,
  code: Code2,
  'technical-decisions': Lightbulb,
  challenges: AlertTriangle,
  advanced: Zap,
  'follow-up': RefreshCw,
};

const clampScore = (value) => Math.min(100, Math.max(0, Number(value) || 0));
const categoryLabel = (value) =>
  typeof value === 'string' && value ? value.replace(/-/g, ' ') : 'general';
const QUESTION_GENERATION_RETRIES = 6;

function getRequestError(error) {
  const response = error?.response;
  const data = response?.data;
  const status = response?.status;

  return {
    message:
      (typeof data?.error === 'string' && data.error) ||
      'Unable to start interview defense. Check your connection and try again.',
    code: typeof data?.code === 'string' ? data.code : '',
    retryable:
      typeof data?.retryable === 'boolean'
        ? data.retryable
        : !status || status >= 500,
  };
}

function waitForRetry(seconds) {
  const delaySeconds = Number.isFinite(seconds) ? Math.min(Math.max(seconds, 1), 5) : 2;
  return new Promise((resolve) => setTimeout(resolve, delaySeconds * 1000));
}

function QuestionCard({ question, answer, onAnswerChange, onSubmit, evaluating, error }) {
  const CategoryIcon = categoryIconMap[question.category] ?? BookOpen;
  const difficulty = Number(question.difficulty);
  const context = typeof question.context === 'string' ? question.context.trim() : '';
  const whyAsked = typeof question.whyAsked === 'string' ? question.whyAsked.trim() : '';
  const followUp = typeof question.followUp === 'string' ? question.followUp.trim() : '';
  const answerPoints = Array.isArray(question.expectedAnswerPoints)
    ? question.expectedAnswerPoints.filter((point) => typeof point === 'string' && point.trim())
    : [];
  const relevantFiles = Array.isArray(question.relevantFiles)
    ? question.relevantFiles.filter((file) => typeof file === 'string' && file.trim())
    : [];

  return (
    <Card variant="elevated" className="animate-fade-in">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" size="sm">
            <CategoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {categoryLabel(question.category)}
          </Badge>
          {Number.isFinite(difficulty) && (
            <Badge variant="neutral" size="sm">Difficulty {difficulty}/5</Badge>
          )}
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-truncate truncate text-text line-clamp-1 max-md:whitespace-normal max-md:line-clamp-none" style={{ fontSize: 'clamp(1.25rem, 5.5vw, 1.75rem)', lineHeight: '1.25' }}>{question.question}</h2>
          {context && (
            <div className="flex items-start gap-2 text-sm text-text-muted">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" aria-hidden="true" />
              <p className="min-w-0 break-words">{context}</p>
            </div>
          )}
          {(whyAsked || answerPoints.length > 0 || relevantFiles.length > 0 || followUp) && (
            <div className="rounded-lg border border-border bg-bg-elevated/50 p-3">
              {whyAsked && <p className="body-sm text-text-muted">{whyAsked}</p>}
              {answerPoints.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {answerPoints.map((point, index) => (
                    <li key={index} className="body-sm flex gap-2 text-text-muted">
                      <span aria-hidden="true">•</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              )}
              {relevantFiles.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {relevantFiles.map((file) => (
                    <code key={file} className="max-w-full break-all rounded bg-bg-hover px-1.5 py-0.5 font-mono text-[11px] text-text-muted">
                      {file}
                    </code>
                  ))}
                </div>
              )}
              {followUp && (
                <p className="body-sm mt-2 border-t border-border pt-2 text-text-subtle">
                  Follow-up: {followUp}
                </p>
              )}
            </div>
          )}
        </div>

        <Textarea
          label="Your answer"
          value={answer}
          onChange={(event) => onAnswerChange(event.target.value)}
          placeholder="Type your answer here…"
          rows={6}
          disabled={evaluating}
          className="min-h-[60px] min-w-0 text-sm max-xl:text-base text-text placeholder:text-text-subtle resize-y"
          hint="Reference real files, decisions, and trade-offs from your project."
        />

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-danger-500/30 bg-danger-500/10 p-3"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text--400" aria-hidden="true" />
            <p className="body-sm flex-1 text-text">{error}</p>
            <Button variant="ghost" size="sm" onClick={onSubmit}>
              Retry
            </Button>
          </div>
        )}

        <div className="flex justify-end">
          <Button
            onClick={onSubmit}
            isLoading={evaluating}
            disabled={!answer.trim() || evaluating}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Submit answer
          </Button>
        </div>
      </div>
    </Card>
  );
}

function EvaluationCard({ evaluation, onNext, isLast }) {
  const score = clampScore(evaluation.score);
  const fields = [
    { label: 'Feedback', value: evaluation.feedback },
    { label: 'Suggested answer', value: evaluation.correctAnswer },
    { label: 'What this tests', value: evaluation.whatTested },
    { label: 'How to answer', value: evaluation.howToAnswer },
    { label: 'Possible follow-up', value: evaluation.followUp },
  ].filter((field) => typeof field.value === 'string' && field.value.trim());

  return (
    <Card variant="default" className="animate-fade-in">
      <div className="space-y-5 p-0 md:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-brand-400 ring-1 ring-inset ring-brand-500/20">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="caption text-text-subtle">Answer evaluated</p>
            <h2 className="heading-4 mt-1 text-text">Score {score}%</h2>
          </div>
        </div>

        <Progress value={score} size="sm" label="Answer score" />

        {fields.length > 0 && (
          <div className="divide-y divide-border">
            {fields.map((field) => (
              <div key={field.label} className="space-y-1 py-3 first:pt-0 last:pb-0">
                <p className="caption text-text-subtle">{field.label}</p>
                <p className="body whitespace-pre-line text-text-muted">{field.value}</p>
              </div>
            ))}
          </div>
        )}

        <Button onClick={onNext} fullWidth>
          {isLast ? 'View results' : 'Next question'}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </Card>
  );
}

function ResultsView({ interview, onRestart, onBack }) {
  const total = interview.questions.length;
  const answered = interview.totalAnswered;
  const average = answered > 0 ? Math.round(interview.score / answered) : 0;
  const score = clampScore(average);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="text-center">
        <p className="caption text-text-subtle">Session complete</p>
        <h2 className="heading-3 mt-1 text-text">Your results</h2>
        <p className="body mt-1 text-text-muted">
          You answered {answered} of {total} questions.
        </p>
      </div>

      <Card variant="elevated">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="caption text-text-subtle">Average score</p>
            <p className="heading-2 mt-1 font-mono tabular-nums text-text">
              <CountUp to={score} duration={1} suffix="%" />
            </p>
            <p className="body-sm mt-1 text-text-subtle">Based on {answered} answers</p>
          </div>
          <div className="relative h-28 w-28 shrink-0">
            <svg className="h-full w-full -rotate-90" aria-hidden="true" focusable="false">
              <circle
                cx="56"
                cy="56"
                r="50"
                className="text-bg-hover"
                stroke="currentColor"
                strokeWidth="8"
                fill="none"
              />
              <circle
                cx="56"
                cy="56"
                r="50"
                className="text-brand-500"
                stroke="currentColor"
                strokeWidth="8"
                strokeDasharray={314}
                strokeDashoffset={314 * (1 - score / 100)}
                strokeLinecap="round"
                fill="none"
                style={{ transition: 'stroke-dashoffset 1s ease-out' }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="heading-5 font-mono tabular-nums text-text">{score}%</span>
            </div>
          </div>
        </div>
      </Card>

      <Card variant="default">
        <div className="flex items-center justify-between gap-3">
          <h3 className="heading-5 text-text">Question review</h3>
          <Badge variant="outline" size="sm">{answered} answered</Badge>
        </div>
        <ul className="mt-4 divide-y divide-border">
          {interview.answers.map((item, index) => (
            <li key={index} className="space-y-2 py-4 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-text">{item.question}</p>
                <Badge variant="brand" size="sm">{clampScore(item.evaluation?.score)}%</Badge>
              </div>
              <div className="rounded-lg bg-bg-elevated p-3">
                <p className="caption text-text-subtle">Your answer</p>
                <p className="body mt-1 whitespace-pre-line text-text-muted">{item.answer}</p>
              </div>
              {item.evaluation?.feedback && (
                <p className="body text-text-muted">{item.evaluation.feedback}</p>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to X-Ray
        </Button>
        <Button onClick={onRestart}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </Button>
      </div>
    </div>
  );
}

export function InterviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loadInFlight = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [generationMessage, setGenerationMessage] = useState('Starting interview defense…');
  const [interview, setInterview] = useState(null);
  const [answer, setAnswer] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [currentEvaluation, setCurrentEvaluation] = useState(null);
  const [evaluationError, setEvaluationError] = useState(null);
  const [isComplete, setIsComplete] = useState(false);

  const load = useCallback(async () => {
    if (!id || loadInFlight.current) return;
    loadInFlight.current = true;
    setLoading(true);
    setError(null);
    setGenerationMessage('Checking repository analysis…');
    try {
      const res = await api.get(`/api/repositories/${id}/analysis`);
      const analysis = unwrapAnalysisPayload(res.data);
      if (!analysis || analysis.analysisStatus !== 'completed') {
        setError({
          message: ['queued', 'processing', 'pending'].includes(analysis?.analysisStatus)
            ? 'Repository analysis is still in progress.'
            : 'Analyze this repository before starting interview defense.',
          code: ['queued', 'processing', 'pending'].includes(analysis?.analysisStatus)
            ? 'ANALYSIS_IN_PROGRESS'
            : 'ANALYSIS_REQUIRED',
          retryable: ['queued', 'processing', 'pending'].includes(analysis?.analysisStatus),
        });
        return;
      }

      let qRes;
      for (let attempt = 0; attempt <= QUESTION_GENERATION_RETRIES; attempt += 1) {
        setGenerationMessage(
          attempt === 0 ? 'Loading cached interview questions…' : 'Generating interview questions…'
        );
        qRes = await api.post(`/api/interview/${id}/questions`, {
          category: 'project-overview',
          count: 10,
        });

        if (Array.isArray(qRes.data?.questions) && qRes.data.questions.length > 0) break;

        const code = qRes.data?.code;
        if (
          qRes.status !== 202 ||
          !qRes.data?.retryable ||
          !['ANALYSIS_IN_PROGRESS', 'INTERVIEW_QUESTIONS_GENERATING'].includes(code)
        ) {
          const apiError = new Error(qRes.data?.error || 'No interview questions are available.');
          apiError.response = qRes;
          throw apiError;
        }

        if (attempt === QUESTION_GENERATION_RETRIES) {
          const pendingError = new Error(qRes.data.error);
          pendingError.response = {
            status: 503,
            data: {
              error: qRes.data.error,
              code,
              retryable: true,
            },
          };
          throw pendingError;
        }

        setGenerationMessage(
          code === 'ANALYSIS_IN_PROGRESS'
            ? 'Waiting for repository analysis to finish…'
            : 'Another request is generating questions…'
        );
        await waitForRetry(Number(qRes.headers?.['retry-after']));
      }

      setInterview({
        questions: qRes.data.questions ?? [],
        currentIndex: 0,
        answers: [],
        score: 0,
        totalAnswered: 0,
      });
      setAnswer('');
      setCurrentEvaluation(null);
      setEvaluationError(null);
      setIsComplete(false);
    } catch (requestError) {
      setError(getRequestError(requestError));
    } finally {
      loadInFlight.current = false;
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const goBack = useCallback(() => {
    navigate(`/repository/${id}/xray`);
  }, [id, navigate]);

  const submitAnswer = useCallback(async () => {
    const text = answer.trim();
    if (!text || !interview || evaluating) return;
    setEvaluating(true);
    setEvaluationError(null);
    try {
      const res = await api.post(`/api/interview/${id}/evaluate`, {
        question: interview.questions[interview.currentIndex]?.question,
        answer: text,
        category: interview.questions[interview.currentIndex]?.category,
        technologies: [],
      });
      setCurrentEvaluation(res.data);
    } catch {
      setEvaluationError("We couldn't evaluate this answer. Check your connection and try again.");
    } finally {
      setEvaluating(false);
    }
  }, [answer, interview, evaluating, id]);

  const nextQuestion = useCallback(() => {
    if (!interview || !currentEvaluation) return;
    const updated = {
      ...interview,
      answers: [
        ...interview.answers,
        {
          question: interview.questions[interview.currentIndex]?.question ?? '',
          answer,
          evaluation: currentEvaluation,
        },
      ],
      score: interview.score + clampScore(currentEvaluation.score),
      totalAnswered: interview.totalAnswered + 1,
      currentIndex: interview.currentIndex + 1,
    };
    setInterview(updated);
    setAnswer('');
    setCurrentEvaluation(null);
    setEvaluationError(null);
    setIsComplete(updated.currentIndex >= updated.questions.length);
  }, [interview, currentEvaluation, answer]);

  const restartInterview = () => {
    setInterview({
      ...interview,
      currentIndex: 0,
      answers: [],
      score: 0,
      totalAnswered: 0,
    });
    setAnswer('');
    setCurrentEvaluation(null);
    setEvaluationError(null);
    setIsComplete(false);
  };

  if (loading) return <PageLoader label={generationMessage} />;

  if (error) {
    return (
      <ErrorState
        title="Unable to start interview"
        message={error.message}
        onRetry={error.retryable ? () => void load() : undefined}
        action={
          <div className="flex flex-col items-center gap-3">
            {error.code && (
              <p className="text-xs text-text-subtle" role="status">
                Error code: {error.code}
              </p>
            )}
            <Button variant="outline" onClick={goBack}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to X-Ray
            </Button>
          </div>
        }
      />
    );
  }

  if (!interview) return null;

  if (interview.questions.length === 0) {
    return (
      <EmptyState
        icon={Target}
        title="No questions available"
        description="Questions could not be generated for this repository. Review the X-Ray report and try again."
        action={
          <Button variant="outline" onClick={goBack}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to X-Ray
          </Button>
        }
      />
    );
  }

  const total = interview.questions.length;
  const answered = interview.totalAnswered;
  const average = answered > 0 ? Math.round(interview.score / answered) : 0;
  const progress = (interview.currentIndex / total) * 100;
  const currentQuestion = interview.questions[interview.currentIndex];

  const renderContent = () => {
    if (isComplete) {
      return (
        <ResultsView interview={interview} onRestart={restartInterview} onBack={goBack} />
      );
    }
    if (currentEvaluation) {
      return (
        <EvaluationCard
          evaluation={currentEvaluation}
          onNext={nextQuestion}
          isLast={interview.currentIndex + 1 >= total}
        />
      );
    }
    if (currentQuestion) {
      return (
        <QuestionCard
          question={currentQuestion}
          answer={answer}
          onAnswerChange={setAnswer}
          onSubmit={() => void submitAnswer()}
          evaluating={evaluating}
          error={evaluationError}
        />
      );
    }
    return null;
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="caption text-text-subtle">Project defense</p>
          <h1 className="heading-3 mt-1 text-text">
            {isComplete ? 'Session complete' : 'Interview defense'}
          </h1>
          <p className="body mt-1 text-text-muted">
            Answer project-specific questions and review each evaluation.
          </p>
        </div>
        <Button variant="outline" onClick={goBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to X-Ray
        </Button>
      </header>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-bg-elevated px-4 py-3">
        <div className="flex items-center gap-3">
          <Bot className="h-5 w-5 text-brand-400" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium text-text">
              {isComplete ? 'All questions answered' : `Question ${interview.currentIndex + 1} of ${total}`}
            </p>
            <p className="body-sm text-text-subtle">
              {categoryLabel(currentQuestion?.category)}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-mono text-sm font-semibold text-text">{average}% avg</p>
          <p className="body-sm text-text-subtle">{answered} answered</p>
        </div>
      </div>

      <Progress value={progress} size="sm" label="Interview progress" />

      {renderContent()}
    </div>
  );
}

export default InterviewPage;
