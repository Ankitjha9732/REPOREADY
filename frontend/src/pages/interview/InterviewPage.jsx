import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Send, CheckCircle, XCircle, Lightbulb, ArrowRight, Bot, Target, AlertTriangle, RefreshCw, BookOpen, Layers, Code2, Zap, Target as TargetIcon } from 'lucide-react';
import api from '../../services/api';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  PageLoader,
  ErrorState,
  Badge,
  Progress,
  Textarea,
} from '../../components/ui';
import { cn } from '../../utils/cn';

const categoryIconMap = {
  fundamentals: BookOpen,
  'project-understanding': TargetIcon,
  architecture: Layers,
  code: Code2,
  'technical-decisions': Lightbulb,
  challenges: AlertTriangle,
  advanced: Zap,
  'follow-up': RefreshCw,
};

function ScoreBreakdown({ evaluations }) {
  if (evaluations.length === 0) return null;

  const avgScore = Math.round(evaluations.reduce((sum, e) => sum + e.score, 0) / evaluations.length);

  return (
    <Card variant="subtle">
      <CardHeader>
        <CardTitle>Score Breakdown</CardTitle>
      </CardHeader>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-text-muted">Average Score</span>
          <span className="text-xl font-bold text-text">{avgScore}%</span>
        </div>
        <Progress value={avgScore} tone={avgScore >= 70 ? 'success' : avgScore >= 50 ? 'warning' : 'danger'} size="md" />
      </div>
    </Card>
  );
}

function QuestionCard({ question, onAnswerChange, onSubmit, answer, evaluating, disabled }) {
  const CategoryIcon = categoryIconMap[question.category] || BookOpen;

  return (
    <Card variant="elevated">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Badge variant="brand" size="sm">
            <CategoryIcon className="h-3 w-3 mr-1" />
            {question.category.replace('-', ' ')}
          </Badge>
          <Badge variant="outline" size="sm">Difficulty {question.difficulty}/5</Badge>
        </div>
        <CardTitle className="text-base">{question.question}</CardTitle>
        {question.context && (
          <div className="mt-2 flex items-center gap-2 text-xs text-text-muted">
            <Lightbulb className="h-3.5 w-3.5" />
            <span>{question.context}</span>
          </div>
        )}
      </CardHeader>
      <div className="p-4 pt-0">
        <Textarea
          value={answer}
          onChange={(e) => onAnswerChange(e.target.value)}
          placeholder="Type your answer here&hellip;"
          rows={6}
          disabled={disabled || evaluating}
          className="font-mono text-sm"
        />
        <div className="mt-4 flex justify-end">
          <Button
            onClick={onSubmit}
            disabled={!answer.trim() || evaluating || disabled}
            size="lg"
          >
            {evaluating ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Evaluating&hellip;
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Submit Answer
              </>
            )}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function EvaluationCard({ evaluation, onNext, isLast }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className="space-y-4"
      >
        <Card variant={evaluation.score >= 70 ? 'default' : evaluation.score >= 50 ? 'default' : 'default'} className={cn(
          'border-l-4',
          evaluation.score >= 70 && 'border-accent-500',
          evaluation.score >= 50 && evaluation.score < 70 && 'border-warning-500',
          evaluation.score < 50 && 'border-danger-500'
        )}>
          <div className="p-4">
            <div className="flex items-start gap-3">
              {evaluation.score >= 70 ? (
                <CheckCircle className="mt-0.5 h-6 w-6 shrink-0 text-accent-500" />
              ) : (
                <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-danger-500" />
              )}
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-text">Score: {evaluation.score}%</span>
                  <Badge variant={
                    evaluation.score >= 70 ? 'success' :
                    evaluation.score >= 50 ? 'warning' : 'danger'
                  } size="sm">
                    {evaluation.score >= 70 ? 'Strong' : evaluation.score >= 50 ? 'Partial' : 'Needs Work'}
                  </Badge>
                </div>
                <p className="mt-2 text-text-muted">{evaluation.feedback}</p>
              </div>
            </div>

            {evaluation.correctAnswer && (
              <div className="mt-4 rounded-lg bg-accent-500/10 p-4 border border-accent-500/20">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium text-accent-400">
                  <Lightbulb className="h-4 w-4" />
                  <span>Suggested Answer</span>
                </div>
                <p className="text-sm text-accent-300 font-mono">{evaluation.correctAnswer}</p>
              </div>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {evaluation.whatTested && (
                <div className="rounded-lg bg-brand-500/10 p-3 border border-brand-500/20">
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-brand-400">
                    <Target className="h-3.5 w-3.5" />
                    <span>What Interviewer Tests</span>
                  </div>
                  <p className="text-sm text-brand-300">{evaluation.whatTested}</p>
                </div>
              )}
              {evaluation.howToAnswer && (
                <div className="rounded-lg bg-warning-500/10 p-3 border border-warning-500/20">
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-warning-400">
                    <CheckCircle className="h-3.5 w-3.5" />
                    <span>How to Answer</span>
                  </div>
                  <p className="text-sm text-warning-300">{evaluation.howToAnswer}</p>
                </div>
              )}
            </div>

            {evaluation.followUp && (
              <div className="mt-4 rounded-lg bg-brand-500/10 p-3 border border-brand-500/20">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-brand-400">
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Possible Follow-up</span>
                </div>
                <p className="text-sm text-brand-300">{evaluation.followUp}</p>
              </div>
            )}
          </div>
        </Card>

        <Button onClick={onNext} size="lg" fullWidth className="mt-4">
          {isLast ? 'View Results' : 'Next Question'}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </motion.div>
    </AnimatePresence>
  );
}

function ResultsView({ interview, onRestart, onBack }) {
  const avgScore = interview.totalAnswered > 0
    ? Math.round(interview.score / interview.totalAnswered)
    : 0;

  const evaluations = interview.answers.map(a => a.evaluation);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className="space-y-6"
      >
        <div className="text-center">
          <h1 className="text-2xl font-bold text-text">Interview Complete</h1>
          <p className="mt-2 text-sm text-text-muted">Here&apos;s how you did</p>
        </div>

        <Card variant="elevated">
          <CardHeader>
            <CardTitle>Your Score</CardTitle>
          </CardHeader>
          <div className="space-y-4">
            <div className="text-center">
              <div className="relative h-32 w-32 mx-auto">
                <svg className="h-full w-full -rotate-90" aria-hidden="true" focusable="false">
                  <circle cx="64" cy="64" r="58" className="text-border" stroke="currentColor" strokeWidth="8" fill="none" />
                  <circle
                    cx="64"
                    cy="64"
                    r="58"
                    className={cn(
                      'transition-all duration-1000',
                      avgScore >= 70 ? 'text-accent-500' : avgScore >= 50 ? 'text-warning-500' : 'text-danger-500'
                    )}
                    stroke="currentColor"
                    strokeWidth="8"
                    strokeDasharray={364}
                    strokeDashoffset={364 * (1 - avgScore / 100)}
                    strokeLinecap="round"
                    fill="none"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-4xl font-bold text-text">{avgScore}%</span>
                </div>
              </div>
              <p className="mt-4 text-sm text-text-muted">Based on {interview.totalAnswered} questions</p>
              <p className={cn('mt-2 font-medium', avgScore >= 70 ? 'text-accent-400' : avgScore >= 50 ? 'text-warning-400' : 'text-danger-400')}>
                {avgScore >= 70 ? 'Excellent — Interview Ready' : avgScore >= 50 ? 'Good — Needs Polish' : 'Needs Significant Preparation'}
              </p>
            </div>
          </div>
        </Card>

        <ScoreBreakdown evaluations={evaluations} />

        <Card variant="default">
          <CardHeader>
            <CardTitle>Question Review</CardTitle>
          </CardHeader>
          <div className="space-y-4">
            {interview.answers.map((a, i) => (
              <div key={i} className="rounded-lg border border-border p-4">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-text">{a.question}</p>
                  <Badge variant={a.evaluation.score >= 70 ? 'success' : a.evaluation.score >= 50 ? 'warning' : 'danger'}>
                    {a.evaluation.score}%
                  </Badge>
                </div>
                <p className="mb-2 text-xs text-text-muted">Your answer: {a.answer}</p>
                <p className="text-xs text-text-muted">{a.evaluation.feedback}</p>
              </div>
            ))}
          </div>
        </Card>

        <div className="flex justify-center gap-3">
          <Link to={`/repository/${interview.answers[0]?.question ? '' : ''}`} onClick={onBack}>
            <Button variant="outline" onClick={onBack}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to X-Ray
            </Button>
          </Link>
          <Button onClick={onRestart} size="lg">
            <RefreshCw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export function InterviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [interview, setInterview] = useState(null);
  const [answer, setAnswer] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [currentEvaluation, setCurrentEvaluation] = useState(null);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/repositories/${id}/analysis`);
        if (res.data.analysisStatus !== 'completed') {
          setError('Repository must be analyzed before starting interview defense.');
          return;
        }
        const qRes = await api.post(`/api/interview/${id}/questions`, {
          category: 'project-overview',
          count: 10,
        });
        setInterview({
          questions: qRes.data.questions,
          currentIndex: 0,
          answers: [],
          score: 0,
          totalAnswered: 0,
        });
      } catch {
        setError('Unable to start interview defense. Try again later.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [id]);

  const submitAnswer = useCallback(async (answerText) => {
    if (!answerText.trim() || !interview || evaluating) return;
    setEvaluating(true);
    try {
      const res = await api.post(`/api/interview/${id}/evaluate`, {
        question: interview.questions[interview.currentIndex]?.question,
        answer: answerText.trim(),
        category: interview.questions[interview.currentIndex]?.category,
        technologies: [],
      });
      setCurrentEvaluation(res.data);
    } catch {
      setCurrentEvaluation({
        score: 50,
        feedback: 'Unable to evaluate answer. Moving to next question.',
        whatTested: 'Error in evaluation',
        howToAnswer: 'Try to provide more specific technical details from your codebase.',
      });
    } finally {
      setEvaluating(false);
    }
  }, [interview, evaluating, id]);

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
      score: interview.score + currentEvaluation.score,
      totalAnswered: interview.totalAnswered + 1,
      currentIndex: interview.currentIndex + 1,
    };
    setInterview(updated);
    setAnswer('');
    setCurrentEvaluation(null);

    if (updated.currentIndex >= updated.questions.length) {
      setIsComplete(true);
    }
  }, [interview, currentEvaluation, answer]);

  const handleAnswerChange = (value) => {
    setAnswer(value);
  };

  const restartInterview = () => {
    setInterview({
      ...interview,
      currentIndex: 0,
      answers: [],
      score: 0,
      totalAnswered: 0,
    });
    setIsComplete(false);
  };

  const goBack = () => {
    navigate(`/repository/${id}/xray`);
  };

  if (loading) return <PageLoader label="Starting interview defense&hellip;" />;
  if (error) {
    return (
      <ErrorState
        title="Unable to start interview"
        message={error}
        action={
          <Button variant="outline" onClick={goBack}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to X-Ray
          </Button>
        }
      />
    );
  }
  if (!interview) return null;

  const currentQ = interview.questions[interview.currentIndex];
  const avgScore = interview.totalAnswered > 0
    ? Math.round(interview.score / interview.totalAnswered)
    : 0;

  const renderContent = () => {
    if (isComplete) {
      return <ResultsView interview={interview} onRestart={restartInterview} onBack={goBack} />;
    }
    if (currentEvaluation) {
      return (
        <EvaluationCard
          evaluation={currentEvaluation}
          onNext={nextQuestion}
          isLast={interview.currentIndex + 1 >= interview.questions.length}
        />
      );
    }
    if (currentQ) {
      return (
        <QuestionCard
          question={currentQ}
          onAnswerChange={handleAnswerChange}
          onSubmit={() => void submitAnswer()}
          answer={answer}
          evaluating={evaluating}
          disabled={isComplete}
        />
      );
    }
    return null;
  };

  return (
    <div className="flex h-full flex-col">
      <div className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border/50 bg-bg/80 backdrop-blur-md px-4 sm:px-6 lg:px-8">
        <Button variant="ghost" size="icon" onClick={goBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-3">
          <Bot className="h-5 w-5 text-brand-500" />
          <div>
            <h1 className="text-lg font-bold text-text">Project Defense</h1>
            <p className="text-xs text-text-muted">Question {interview.currentIndex + 1} of {interview.questions.length}</p>
          </div>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-4 text-sm">
          <div className="text-right">
            <p className="font-semibold text-text">{avgScore}% avg</p>
            <p className="text-xs text-text-muted">{interview.totalAnswered} answered</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-3xl space-y-6">
          <Progress
            value={((interview.currentIndex) / interview.questions.length) * 100}
            size="sm"
            className="mb-4"
          />

          {renderContent()}
        </div>
      </div>
    </div>
  );
}

export default InterviewPage;