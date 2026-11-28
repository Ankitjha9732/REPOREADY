import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { FolderGit2, ArrowUpDown, ArrowUp, ArrowDown, Search, Filter, Loader2 } from 'lucide-react';
import api from '../../services/api';
import { RepositoryCard } from '../../components/repository/RepositoryCard';
import { EmptyState, Input, Badge, Button, Skeleton } from '../../components/ui';
import { cn } from '../../utils/cn';

function RepositoryCardSkeleton() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 p-6">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-6 w-28" />
        </div>
      </div>
      <div className="border-t border-border pt-4">
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}

export function RepositoryListPage() {
  const navigate = useNavigate();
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
      else if (sortKey === 'stars') cmp = a.stars - b.stars;
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return repos;
  }, [repositories, query, sortKey, sortDir, visibilityFilter, languageFilter]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text">Your repositories</h1>
            <p className="mt-1 text-sm text-text-muted">Loading repositories&hellip;</p>
          </div>
          <Skeleton className="h-10 w-72" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-4 w-px" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-20" />
        </div>
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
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
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text">Your repositories</h1>
            <p className="mt-1 text-sm text-text-muted">Select a repository to begin a project analysis.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <button className="rounded-lg px-3 py-1.5 text-xs font-medium text-text-muted">All</button>
            <button className="rounded-lg px-3 py-1.5 text-xs font-medium text-text-muted">Public</button>
            <button className="rounded-lg px-3 py-1.5 text-xs font-medium text-text-muted">Private</button>
          </div>
        </div>
        <EmptyState
          icon={FolderGit2}
          title="Unable to load repositories"
          description="Failed to load repositories. Please try again later."
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Retry
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Your repositories</h1>
          <p className="mt-1 text-sm text-text-muted">Select a repository to begin a project analysis.</p>
        </div>
        <Input
          type="search"
          placeholder="Search repositories&hellip;"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="sm:w-72"
          aria-label="Search repositories"
          leadingIcon={<Search className="h-4 w-4" />}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1" role="group" aria-label="Visibility filter">
          <button
            onClick={() => setVisibilityFilter('all')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
              visibilityFilter === 'all'
                ? 'bg-brand-500/15 text-brand-400 border border-brand-500/30'
                : 'text-text-muted hover:bg-bg-hover hover:text-text'
            )}
          >
            All
          </button>
          <button
            onClick={() => setVisibilityFilter('public')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
              visibilityFilter === 'public'
                ? 'bg-brand-500/15 text-brand-400 border border-brand-500/30'
                : 'text-text-muted hover:bg-bg-hover hover:text-text'
            )}
          >
            Public
          </button>
          <button
            onClick={() => setVisibilityFilter('private')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
              visibilityFilter === 'private'
                ? 'bg-brand-500/15 text-brand-400 border border-brand-500/30'
                : 'text-text-muted hover:bg-bg-hover hover:text-text'
            )}
          >
            Private
          </button>
        </div>

        {languages.length > 0 && (
          <>
            <div className="h-6 w-px bg-border" />
            <select
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              className="h-8 rounded-lg border border-border bg-bg-elevated px-3 py-1.5 text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              aria-label="Filter by language"
            >
              <option value="all">All Languages</option>
              {languages.map((lang) => (
                <option key={lang} value={lang}>{lang}</option>
              ))}
            </select>
          </>
        )}

        <div className="h-6 w-px bg-border" />

        <div className="flex items-center gap-1" role="group" aria-label="Sort options">
          <Button
            variant={sortKey === 'updatedAt' ? 'brand' : 'ghost'}
            size="sm"
            onClick={() => handleSort('updatedAt')}
            className="gap-1"
          >
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            Updated
            {sortKey === 'updatedAt' && (sortDir === 'desc' ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowUp className="h-3.5 w-3.5" />)}
          </Button>
          <Button
            variant={sortKey === 'name' ? 'brand' : 'ghost'}
            size="sm"
            onClick={() => handleSort('name')}
            className="gap-1"
          >
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            Name
            {sortKey === 'name' && (sortDir === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />)}
          </Button>
          <Button
            variant={sortKey === 'stars' ? 'brand' : 'ghost'}
            size="sm"
            onClick={() => handleSort('stars')}
            className="gap-1"
          >
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            Stars
            {sortKey === 'stars' && (sortDir === 'desc' ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowUp className="h-3.5 w-3.5" />)}
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderGit2}
          title={repositories.length === 0 ? 'No repositories found' : 'No matches'}
          description={
            repositories.length === 0
              ? 'No repositories are linked to your GitHub account yet. Connect a repository to start understanding it.'
              : `No repositories match "${query}". Try a different search.`
          }
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((repo) => (
            <RepositoryCard key={repo.id} repo={repo} onClick={() => navigate(`/repository/${repo.id}/analyze`)} />
          ))}
        </div>
      )}
    </div>
  );
}

export default RepositoryListPage;