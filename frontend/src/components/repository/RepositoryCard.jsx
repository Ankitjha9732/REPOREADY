import { Link } from 'react-router-dom';
import { Star, Clock, FolderGit2, ArrowRight } from 'lucide-react';
import { Badge, Card, buttonVariants } from '../ui';
import { cn } from '../../utils/cn';

export function RepositoryCard({ repo }) {
  const formattedDate = new Date(repo.updatedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <Link
      to={`/repository/${repo.id}/analyze`}
      className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
    >
      <Card variant="default" hover className="flex h-full flex-col">
        <div className="flex-1">
          <div className="mb-4 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-bg-hover text-text-subtle ring-1 ring-inset ring-border transition-colors group-hover:text-brand-300">
              <FolderGit2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h2 className="heading-5 truncate text-text">{repo.name}</h2>
                <Badge variant={repo.visibility === 'private' ? 'neutral' : 'outline'} className="shrink-0">
                  {repo.visibility ?? 'public'}
                </Badge>
              </div>
              <p className="body mt-1 line-clamp-2 text-text-muted">
                {repo.description ?? 'No description provided.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-text-subtle">
            {repo.language && (
              <Badge variant="outline" size="sm">
                {repo.language}
              </Badge>
            )}
            <span className="inline-flex items-center gap-1">
              <Star className="h-3.5 w-3.5" aria-hidden="true" />
              {(repo.stars ?? 0).toLocaleString()}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Updated {formattedDate}
            </span>
          </div>
        </div>

        <span className={cn(buttonVariants({ variant: 'secondary', fullWidth: true }), 'mt-5')}>
          Analyze repository
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </Card>
    </Link>
  );
}

export default RepositoryCard;
