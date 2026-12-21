import { ListChecks, MessageSquareText, Target } from 'lucide-react';
import { Badge, Card, CardHeader, CardTitle, Progress } from '../ui';

/**
 * Static visual preview of the interview defense experience.
 * Shows a sample question, a scored answer, and readiness tracking.
 */
export function InterviewPreview() {
  return (
    <Card variant="elevated">
      <CardHeader>
        <div>
          <CardTitle>Project Defense</CardTitle>
        </div>
        <Badge variant="outline">Example</Badge>
      </CardHeader>

      <div className="space-y-6">
        <div className="rounded-lg border border-border bg-bg-elevated p-4">
          <div className="mb-2 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wide text-text-muted">
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            Question
          </div>
          <p className="text-sm font-medium text-text">
            “Walk me through what happens when a user clicks “Continue with
            GitHub” — from the button press to the user landing on the dashboard.”
          </p>
        </div>

        <div className="rounded-lg border border-border p-4">
          <div className="mb-2 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wide text-text-muted">
            <Target className="h-4 w-4" aria-hidden="true" />
            Evaluated response
          </div>
          <p className="text-sm text-text">
            Covers the OAuth redirect, callback, token exchange, session, and
            profile fetch — but misses failure handling.
          </p>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-text">Answer quality</span>
            <span className="font-semibold tabular-nums text-text">72 / 100</span>
          </div>
          <Progress value={72} tone="success" size="md" />
        </div>

        <div className="rounded-lg bg-bg-elevated p-4">
          <div className="mb-3 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wide text-text-muted">
            <ListChecks className="h-4 w-4" aria-hidden="true" />
            Interview readiness
          </div>
          <div className="space-y-2.5">
            {[
              { label: 'OAuth & session flow', value: 68 },
              { label: 'API design decisions', value: 81 },
              { label: 'Database modeling', value: 59 },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3 max-[380px]:flex-col max-[380px]:items-stretch max-[380px]:gap-1.5">
                <span className="w-44 shrink-0 text-sm text-text-muted max-[380px]:w-auto">{item.label}</span>
                <Progress value={item.value} size="sm" showLabel />
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}