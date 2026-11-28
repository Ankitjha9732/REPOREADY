import { CheckCircle2, GitBranch, Workflow, Database } from 'lucide-react';
import { Badge, Card, CardHeader, CardTitle, Progress } from '../ui';

/**
 * Static visual preview of the repository analysis output.
 * Shows the shape of the Product X-Ray without any real analysis logic.
 */
export function ProjectAnalysisPreview({ showCoverage = true }) {
  return (
    <Card variant="elevated">
      <CardHeader>
        <div>
          <CardTitle>Product X-Ray</CardTitle>
          <p className="mt-1 text-sm text-text-muted">
            A sample breakdown of what RepoReady produces for any connected
            repository.
          </p>
        </div>
        <Badge variant="outline">Example</Badge>
      </CardHeader>

      <div className="space-y-6">
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
            Detected Technologies
          </h4>
          <div className="flex flex-wrap gap-2">
            {['TypeScript', 'React', 'Node.js', 'Express', 'MongoDB', 'Tailwind CSS'].map(
              (tech) => (
                <Badge key={tech} variant="outline">
                  {tech}
                </Badge>
              )
            )}
          </div>
        </div>

        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
            Architecture
          </h4>
          <div className="flex items-start gap-3 rounded-lg bg-bg-elevated p-3 text-sm text-text">
            <GitBranch className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
            <p>
              Full-stack application with a React frontend, an Express REST API,
              and a MongoDB data layer separated into clean service boundaries.
            </p>
          </div>
        </div>

        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
            Data Flow
          </h4>
          <ol className="space-y-2">
            {[
              { icon: Workflow, text: 'Browser renders UI via React Router' },
              { icon: Workflow, text: 'TanStack Query calls the Express REST API' },
              { icon: Workflow, text: 'Express validates input with Zod before handling' },
              { icon: Database, text: 'Mongoose persists domain models to MongoDB' },
            ].map((step, index) => (
              <li key={index} className="flex items-center gap-3 text-sm text-text">
                <step.icon className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                <span>{step.text}</span>
              </li>
            ))}
          </ol>
        </div>

        {showCoverage && (
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
              Knowledge Map Coverage
            </h4>
            <div className="space-y-2.5">
              {[
                { label: 'Architecture', value: 82 },
                { label: 'Authentication', value: 61 },
                { label: 'Data & Persistence', value: 74 },
                { label: 'Deployment & Scaling', value: 38 },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3">
                  <span className="w-40 shrink-0 text-sm text-text-muted">{item.label}</span>
                  <Progress value={item.value} size="sm" showLabel />
                </div>
              ))}
            </div>
          </div>
        )}
        <p className="flex items-center gap-1.5 text-xs text-text-muted">
          <CheckCircle2 className="h-3.5 w-3.5 text-accent-500" aria-hidden="true" />
          Every claim is grounded in your actual code, not inferred from a chat.
        </p>
      </div>
    </Card>
  );
}