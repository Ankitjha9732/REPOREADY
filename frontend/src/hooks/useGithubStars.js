import { useEffect, useMemo, useState } from 'react';

const CACHE_PREFIX = 'repoready:github-stars:';
const CACHE_TTL = 10 * 60 * 1000;

const parseRepo = (href) => {
  const match = /^https?:\/\/github\.com\/([^/]+)\/([^/?#]+)/i.exec(href ?? '');
  if (!match) return null;
  return `${match[1]}/${match[2].replace(/\.git$/i, '')}`;
};

const readCache = (key) => {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return undefined;
    const cached = JSON.parse(raw);
    if (typeof cached?.count !== 'number' || Date.now() - cached.at > CACHE_TTL) return undefined;
    return cached.count;
  } catch {
    return undefined;
  }
};

const writeCache = (key, count) => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify({ count, at: Date.now() }));
  } catch {
    return;
  }
};

export function useGithubStars(githubHref) {
  const repo = useMemo(() => parseRepo(githubHref), [githubHref]);
  const cacheKey = repo ? `${CACHE_PREFIX}${repo}` : null;
  const [stars, setStars] = useState(() => (cacheKey ? readCache(cacheKey) : undefined));

  useEffect(() => {
    if (!repo || !cacheKey) return undefined;

    const cached = readCache(cacheKey);
    if (cached !== undefined) {
      setStars(cached);
      return undefined;
    }

    const controller = new AbortController();
    fetch(`https://api.github.com/repos/${repo}`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (typeof data?.stargazers_count !== 'number') return;
        setStars(data.stargazers_count);
        writeCache(cacheKey, data.stargazers_count);
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, [cacheKey, repo]);

  return stars;
}
