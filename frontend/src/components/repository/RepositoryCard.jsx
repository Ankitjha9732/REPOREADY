import { Star, Eye, GitFork, Clock } from 'lucide-react';
import { Badge, Button, Card } from '../ui';
import { cn } from '../../utils/cn';

export function RepositoryCard({ repo, onClick }) {
  const formattedDate = new Date(repo.updatedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const handleClick = (e) => {
    if (onClick && !e.currentTarget.querySelector('button, a')) {
      onClick();
    }
  };

  return (
    <Card
      variant="default"
      hover
      onClick={handleClick}
      className="flex h-full flex-col cursor-pointer"
    >
      <div className="flex-1">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-base font-semibold text-text">{repo.name}</h2>
          <Badge variant={repo.visibility === 'private' ? 'neutral' : 'outline'}>
            {repo.visibility ?? 'public'}
          </Badge>
        </div>
        <p className="mb-4 line-clamp-2 text-sm text-text-muted">
          {repo.description ?? 'No description provided.'}
        </p>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {repo.language && <Badge variant="default">{repo.language}</Badge>}
          <span className="inline-flex items-center gap-1 text-xs text-text-muted">
            <Star className="h-3.5 w-3.5" aria-hidden="true" />
            {repo.stars.toLocaleString()}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-text-muted">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Updated {formattedDate}
          </span>
        </div>
      </div>
      <div className="mt-auto border-t border-border pt-4">
        <Button
          className="w-full"
          onClick={(e) => {
            e.stopPropagation();
            onClick?.();
          }}
        >
          <GitFork className="h-4 w-4" aria-hidden="true" />
          Analyze Repository
        </Button>
      </div>
    </Card>
  );
}

export default RepositoryCard;