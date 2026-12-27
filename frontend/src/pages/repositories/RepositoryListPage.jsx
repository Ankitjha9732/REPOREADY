import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  FolderGit2,
  Lock,
  RefreshCw,
  Search,
} from 'lucide-react';
import api from '../../services/api';
import { API_BASE_URL } from '../../config/api';
import { RepositoryCard } from '../../components/repository/RepositoryCard';
import {
  Badge,
  Button,
  Card,
  Dropdown,
  EmptyState,
  ErrorState,
  Input,
  Skeleton,
} from '../../components/ui';
import { cn } from '../../utils/cn';

const sortOptions = [
  { key: 'updatedAt', dir: 'desc', short: 'Updated', label: 'Newest first' },
  { key: 'updatedAt', dir: 'asc', short: 'Updated', label: 'Oldest first' },
  { key: 'name', dir: 'asc', short: 'Name', label: 'Name: A–Z' },
  { key: 'name', dir: 'desc', short: 'Name', label: 'Name: Z–A' },
  { key: 'stars', dir: 'desc', short: 'Stars', label: 'Stars: high to low' },
  { key: 'stars', dir: 'asc', short: 'Stars', label: 'Stars: low to high' },
];

const visibilityOptions = [
  { value: 'all', label: 'All' },
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Private' },
];

function RepositoryCardSkeleton() {
  return (
    <Card variant="default" className="flex h-full flex-col">
      <div className="flex-1 space-y-4">
        <div className="flex items-start gap-3">
          <Skeleton className="h-10 w-10 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-6 w-28" />
        </div>
      </div>
      <Skeleton className="mt-5 h-10 w-full" />
    </Card>
  );
}

export function RepositoryListPage() {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('updatedAt');
  const [sortDir, setSortDir] = useState('desc');
  const [visibilityFilter, setVisibilityFilter] = useState('all');
  const [languageFilter, setLanguageFilter] = useState('all');

  const { data: repositories = [], isLoading, error, refetch } = useQuery({
    queryKey: ['repositories'],
    queryFn: async () => {
      const res = await api.get('/api/repositories');
      return res.data;
    },
  });

  const languages = useMemo(() => {
    const langs = repositories.map((r) => r.language).filter((l) => Boolean(l));
    return [...new Set(langs)].sort();
  }, [repositories]);

  const hasPrivateRepos = useMemo(
    () => repositories.some((repo) => repo.visibility === 'private'),
    [repositories]
  );

  const enablePrivateRepos = () => {
    window.location.href = `${API_BASE_URL}/api/auth/github/login?scope=private`;
  };

  const filtered = useMemo(() => {
    let repos = repositories.filter((repo) =>
      repo.name.toLowerCase().includes(query.trim().toLowerCase())
    );

    if (visibilityFilter !== 'all') {
      repos = repos.filter((repo) => repo.visibility === visibilityFilter);
    }

    if (languageFilter !== 'all') {
      repos = repos.filter((repo) => repo.language === languageFilter);
    }

    repos.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortKey === 'updatedAt') cmp = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      else if (sortKey === 'stars') cmp = (a.stars ?? 0) - (b.stars ?? 0);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return repos;
  }, [repositories, query, sortKey, sortDir, visibilityFilter, languageFilter]);

  const activeSort = sortOptions.find(
    (option) => option.key === sortKey && option.dir === sortDir
  ) ?? sortOptions[0];
  const hasActiveFilters =
    query.trim() !== '' || visibilityFilter !== 'all' || languageFilter !== 'all';

  const resetFilters = () => {
    setQuery('');
    setVisibilityFilter('all');
    setLanguageFilter('all');
  };

  const sortItems = sortOptions.map((option) => {
    const active = option.key === sortKey && option.dir === sortDir;
    return {
      label: option.label,
      selected: active,
      icon: active ? (
        <Check className="h-4 w-4 text-brand-400" />
      ) : (
        <span className="block h-4 w-4" />
      ),
      onClick: () => {
        setSortKey(option.key);
        setSortDir(option.dir);
      },
    };
  });

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-3 h-8 w-64" />
          <Skeleton className="mt-2 h-4 w-96 max-w-full" />
        </div>
        <Card variant="subtle" padding="sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <Skeleton className="h-10 w-full lg:max-w-xs" />
            <div className="flex gap-2 lg:ml-auto">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-8 w-28" />
            </div>
          </div>
        </Card>
        <Skeleton className="h-4 w-40" />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <RepositoryCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <p className="caption text-text-subtle">Repositories</p>
          <h1 className="heading-3 mt-1 text-text">Your repositories</h1>
          <p className="body mt-1 text-text-muted">
            Select a repository to run a deep analysis and build your knowledge map.
          </p>
        </div>
        <ErrorState
          title="Couldn't load repositories"
          message="We couldn't fetch your GitHub repositories. Check your connection and try again."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="caption text-text-subtle">Repositories</p>
          <h1 className="heading-3 mt-1 text-text">Your repositories</h1>
          <p className="body mt-1 text-text-muted">
            Select a repository to run a deep analysis and build your knowledge map.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Badge variant="neutral" size="lg">
            {repositories.length} linked
          </Badge>
          {!hasPrivateRepos && (
            <Button
              variant="outline"
              size="sm"
              onClick={enablePrivateRepos}
              title="Re-authorize with GitHub to include private repositories"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Enable private repos
            </Button>
          )}
        </div>
      </header>

      <Card variant="subtle" padding="sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="w-full lg:max-w-xs">
            <Input
              type="search"
              placeholder="Search repositories…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search repositories"
              leadingIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
            <div
              className="inline-flex items-center rounded-lg border border-border bg-bg-elevated p-0.5 max-md:flex max-md:w-full max-md:p-1"
              role="group"
              aria-label="Filter by visibility"
            >
              {visibilityOptions.map((option) => {
                const active = visibilityFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setVisibilityFilter(option.value)}
                    aria-pressed={active}
                    className={cn(
                      'h-7 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 touch-target max-md:h-11 max-md:flex-1 max-md:px-2 max-md:text-sm',
                      active
                        ? 'bg-brand-500/15 text-brand-300'
                        : 'text-text-muted hover:bg-bg-hover hover:text-text'
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            {languages.length > 0 && (
              <select
                value={languageFilter}
                onChange={(e) => setLanguageFilter(e.target.value)}
                className="h-11 min-w-[8.5rem] cursor-pointer rounded-lg border border-border bg-bg-elevated px-3 text-sm font-medium text-text transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 max-md:min-w-0 max-md:flex-1"
                aria-label="Filter by language"
              >
                <option value="all">All languages</option>
                {languages.map((lang) => (
                  <option key={lang} value={lang}>{lang}</option>
                ))}
              </select>
            )}

            <Dropdown
              align="end"
              trigger={
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Sort repositories, currently ${activeSort.short}: ${activeSort.label}`}
                >
                  <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  {activeSort.short}
                  {sortDir === 'asc' ? (
                    <ArrowUp className="h-3.5 w-3.5 text-text-subtle" aria-hidden="true" />
                  ) : (
                    <ArrowDown className="h-3.5 w-3.5 text-text-subtle" aria-hidden="true" />
                  )}
                </Button>
              }
              items={sortItems}
            />
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="body-sm text-text-muted">
          {filtered.length === repositories.length
            ? `${repositories.length} ${repositories.length === 1 ? 'repository' : 'repositories'}`
            : `${filtered.length} of ${repositories.length} repositories`}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium link-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 touch-target"
          >
            Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        repositories.length === 0 ? (
          <EmptyState
            icon={FolderGit2}
            title="No repositories yet"
            description="No repositories are linked to your GitHub account yet. They appear here automatically once available."
            action={
              <Button variant="outline" onClick={() => void refetch()}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Refresh
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Search}
            title="No matching repositories"
            description={
              query.trim()
                ? `No repositories match "${query.trim()}". Try a different search or clear your filters.`
                : 'No repositories match the selected filters. Try a different combination.'
            }
            action={
              <Button variant="outline" onClick={resetFilters}>
                Clear filters
              </Button>
            }
          />
        )
      ) : (
        <div className="grid grid-cols-1 gap-5 max-md:gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((repo) => (
            <RepositoryCard key={repo.id} repo={repo} />
          ))}
        </div>
      )}
    </div>
  );
}

export default RepositoryListPage;
