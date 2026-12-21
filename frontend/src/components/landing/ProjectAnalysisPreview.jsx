import { CheckCircle2, GitBranch, Workflow, Database } from 'lucide-react';
import { Badge, Card, CardHeader, CardTitle, Progress } from '../ui';
import { cn } from '../../utils/cn';

/**
 * Static visual preview of the repository analysis output.
 * Shows the shape of the Product X-Ray without any real analysis logic.
 */
export function ProjectAnalysisPreview({ showCoverage = true, compact = false }) {
  return (
    <Card variant="elevated" padding={compact ? 'sm' : 'default'}>
      <CardHeader className={compact ? 'mb-3' : undefined}>
        <div>
          <CardTitle className={compact ? 'text-sm' : undefined}>Product X-Ray</CardTitle>
        </div>
        <Badge variant="outline" size={compact ? 'sm' : undefined}>
          Example
        </Badge>
      </CardHeader>

      <div className={compact ? 'space-y-3' : 'space-y-6'}>
        <div>
          <h4 className={cn('font-mono font-semibold uppercase tracking-wide text-text-muted', compact ? 'mb-1 text-[10px] max-xl:text-[11px]' : 'mb-2 text-xs')}>
            Detected Technologies
          </h4>
          <div className={cn('flex flex-wrap', compact ? 'gap-1.5' : 'gap-2')}>
            {['TypeScript', 'React', 'Node.js', 'Express', 'MongoDB', 'Tailwind CSS'].map((tech) => (
              <Badge key={tech} variant="outline" size={compact ? 'sm' : undefined}>
                {tech}
              </Badge>
            ))}
          </div>
        </div>

        <div>
          <h4 className={cn('font-mono font-semibold uppercase tracking-wide text-text-muted', compact ? 'mb-1 text-[10px] max-xl:text-[11px]' : 'mb-2 text-xs')}>
            Architecture
          </h4>
          <div className={cn('flex items-start gap-3 rounded-lg bg-bg-elevated', compact ? 'p-2.5 text-xs' : 'p-3 text-sm')}>
            <GitBranch className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
            <p>
              Full-stack application with a React frontend, an Express REST API,
              and a MongoDB data layer separated into clean service boundaries.
            </p>
          </div>
        </div>

        <div>
          <h4 className={cn('font-mono font-semibold uppercase tracking-wide text-text-muted', compact ? 'mb-1 text-[10px] max-xl:text-[11px]' : 'mb-2 text-xs')}>
            Data Flow
          </h4>
          <ol className={compact ? 'space-y-1.5' : 'space-y-2'}>
            {[
              { icon: Workflow, text: 'React Router renders the UI' },
              { icon: Workflow, text: 'TanStack Query calls the Express API' },
              { icon: Database, text: 'Mongoose persists models to MongoDB' },
            ].map((step, index) => (
              <li key={index} className={cn('flex items-center gap-3', compact ? 'text-xs' : 'text-sm')}>
                <step.icon className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                <span>{step.text}</span>
              </li>
            ))}
          </ol>
        </div>

        {showCoverage && (
          <div>
            <h4 className={cn('font-mono font-semibold uppercase tracking-wide text-text-muted', compact ? 'mb-1 text-[10px] max-xl:text-[11px]' : 'mb-2 text-xs')}>
              Knowledge Map Coverage
            </h4>
            <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
              {[
                { label: 'Architecture', value: 82 },
                { label: 'Authentication', value: 61 },
                { label: 'Data & Persistence', value: 74 },
                { label: 'Deployment & Scaling', value: 38 },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3 max-[380px]:flex-col max-[380px]:items-stretch max-[380px]:gap-1.5">
                  <span className={cn('shrink-0 text-text-muted max-[380px]:w-auto', compact ? 'w-32 text-xs' : 'w-40 text-sm')}>{item.label}</span>
                  <Progress value={item.value} size="sm" showLabel />
                </div>
              ))}
            </div>
          </div>
        )}
        <p className="flex items-center gap-1.5 text-xs text-text-muted">
          <CheckCircle2 className={cn('shrink-0 text-accent-500', compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} aria-hidden="true" />
          Based on your repo's code.
        </p>
      </div>
    </Card>
  );
}
