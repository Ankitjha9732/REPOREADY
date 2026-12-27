/**
 * GitHub API service with optimized tree-based fetching, caching, and retry logic.
 *
 * Key optimizations:
 * - Uses Git Trees API (1 request for entire repo tree) instead of recursive Contents API
 * - In-memory file content cache avoids duplicate fetches during one analysis
 * - Concurrency-limited parallel file fetching
 * - Exponential backoff retry for transient failures (429, 5xx, network)
 * - Proper rate limit detection from response headers
 */

export const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.next',
  '.nuxt',
  '.cache',
  'vendor',
  '.venv',
  'venv',
  '__pycache__',
  '.terraform',
  '.gradle',
  'target',
  'bin',
  'obj',
  '.idea',
  '.vscode',
  'tmp',
  'temp',
  '.turbo',
  '.parcel-cache',
  'public',
  'static',
  'assets',
  'images',
  'fonts',
  // credential / key material directories
  '.aws',
  '.ssh',
  '.gnupg',
  '.docker',
  '.kube',
]);

export const IGNORED_FILES = new Set([
  '.env',
  '.env.local',
  '.env.development',
  '.env.production',
  '.env.test',
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'Gemfile.lock',
  'Cargo.lock',
  'go.sum',
  'composer.lock',
  'poetry.lock',
  '.DS_Store',
  'Thumbs.db',
  '.gitignore',
  '.gitattributes',
  '.editorconfig',
  'LICENSE',
  'LICENSE.md',
  'LICENSE.txt',
  'CHANGELOG.md',
  'CHANGELOG',
  'CONTRIBUTING.md',
  'CONTRIBUTING',
  '.npmrc',
  '.nvmrc',
  '.node-version',
  'tsconfig.tsbuildinfo',
]);

export const IGNORED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.ico',
  '.svg',
  '.webp',
  '.avif',
  '.mp3',
  '.mp4',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.otf',
  '.pdf',
  '.zip',
  '.tar',
  '.gz',
  '.rar',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.bin',
  '.min.js',
  '.min.css',
  '.map',
  '.lock',
  '.wasm',
  '.pyc',
  '.pyo',
  '.class',
  '.o',
  '.obj',
]);

const MAX_FILE_SIZE_KB = 500;
const MAX_FILES_TO_FETCH = 200;
const MAX_TREE_ENTRIES = 20000;
const MAX_TOTAL_CONTENT_BYTES = 5 * 1024 * 1024; // 5 MB per analysis
const MAX_CONCURRENT_REQUESTS = 10;
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY_MS = 1000;
const GITHUB_REQUEST_TIMEOUT_MS = 20000;

const IGNORED_FILES_LOWER = new Set(
  Array.from(IGNORED_FILES, (name) => name.toLowerCase())
);
const IGNORED_DIRS_LOWER = new Set(
  Array.from(IGNORED_DIRS, (name) => name.toLowerCase())
);

// File patterns that must never be sent to a third-party AI provider.
const SENSITIVE_EXTENSIONS = new Set([
  '.pem',
  '.key',
  '.p12',
  '.pfx',
  '.jks',
  '.keystore',
  '.crt',
  '.csr',
  '.der',
  '.pkcs12',
  '.ovpn',
]);

const SENSITIVE_EXACT_NAMES = new Set([
  '.env',
  '.npmrc',
  '.pypirc',
  '.netrc',
  '.htpasswd',
  '.git-credentials',
  'credentials',
  'credentials.json',
  'secrets',
  'secrets.json',
  'secrets.yml',
  'secrets.yaml',
  'id_rsa',
  'id_dsa',
  'id_ecdsa',
  'id_ed25519',
]);

const SAFE_ENV_EXAMPLES = new Set([
  '.env.example',
  '.env.sample',
  '.env.template',
  '.env.dist',
  '.env.example.local',
]);

export function isSensitiveFileName(name) {
  const lower = String(name).toLowerCase();

  if (SAFE_ENV_EXAMPLES.has(lower)) return false;
  if (SENSITIVE_EXACT_NAMES.has(lower)) return true;
  if (lower.startsWith('.env.') || lower.startsWith('.env-')) return true;
  if (/^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/.test(lower)) return true;
  if (/^(service[-_]?account|gcp[-_]?key|firebase[-_]?adminsdk).*\.json$/.test(lower)) return true;

  const dotIndex = lower.lastIndexOf('.');
  const ext = dotIndex >= 0 ? lower.slice(dotIndex) : '';
  if (SENSITIVE_EXTENSIONS.has(ext)) return true;

  return false;
}

// Fallback static token intentionally removed: every GitHub request must use
// the authenticated user's own token.
function isRateLimitError(error) {
  return error instanceof Error && 'status' in error && (error.status === 403 || error.status === 429);
}

export function shouldIncludeFile(name, size) {
  const lower = String(name).toLowerCase();
  if (IGNORED_FILES_LOWER.has(lower)) return false;
  if (isSensitiveFileName(name)) return false;
  const dotIndex = lower.lastIndexOf('.');
  const ext = dotIndex >= 0 ? lower.slice(dotIndex) : '';
  if (ext && IGNORED_EXTENSIONS.has(ext)) return false;
  // Multi-dot minified suffixes are not a plain extension match.
  if (lower.endsWith('.min.js') || lower.endsWith('.min.css')) return false;
  if (size && size > MAX_FILE_SIZE_KB * 1024) return false;
  return true;
}

export function shouldIncludeDir(name) {
  return !IGNORED_DIRS_LOWER.has(String(name).toLowerCase());
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelay(attempt, response) {
  const retryAfter = response?.headers.get('retry-after');
  if (retryAfter) {
    const seconds = parseInt(retryAfter, 10);
    if (!isNaN(seconds)) return seconds * 1000;
  }
  return INITIAL_RETRY_DELAY_MS * Math.pow(2, attempt);
}

function getRateLimitInfo(response) {
  const remaining = response.headers.get('x-ratelimit-remaining');
  const reset = response.headers.get('x-ratelimit-reset');
  return {
    remaining: remaining !== null ? Number(remaining) : null,
    reset: reset !== null ? Number(reset) : null,
  };
}

function createRateLimitError(response, fallbackMessage) {
  const { remaining, reset } = getRateLimitInfo(response);
  const resetTime = reset ? new Date(reset * 1000).toLocaleTimeString() : 'unknown time';
  const err = new Error(
    `GitHub API rate limit exceeded. Resets at ${resetTime}. ${fallbackMessage}`
  );
  err.rateLimitReset = reset ?? undefined;
  err.rateLimitRemaining = remaining;
  err.status = response.status;
  return err;
}

/**
 * Fetch with retry for transient failures.
 * Does NOT retry on: 401, 403 (non-rate-limit), 404, or other permanent errors.
 */
async function fetchWithRetry(
  url,
  options,
  fallbackMessage,
  maxRetries = MAX_RETRIES
) {
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GITHUB_REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });

      // Check for rate limiting
      if (response.status === 403 || response.status === 429) {
        const { remaining } = getRateLimitInfo(response);
        const isRateLimit = remaining === 0 || response.status === 429;

        if (isRateLimit) {
          if (attempt < maxRetries) {
            const delay = getRetryDelay(attempt, response);
            console.warn(
              `[GitHubService] Rate limited (attempt ${attempt + 1}/${maxRetries + 1}). Retrying in ${delay}ms...`
            );
            await sleep(delay);
            continue;
          }
          throw createRateLimitError(response, fallbackMessage);
        }
      }

      // Non-rate-limit 403/401/404 — don't retry
      if (response.status === 401 || response.status === 403 || response.status === 404) {
        const err = new Error(`GitHub API error ${response.status}: ${fallbackMessage}`);
        err.status = response.status;
        throw err;
      }

      // Transient server errors — retry
      if (response.status >= 500 && attempt < maxRetries) {
        const delay = getRetryDelay(attempt, response);
        console.warn(
          `[GitHubService] Server error ${response.status} (attempt ${attempt + 1}/${maxRetries + 1}). Retrying in ${delay}ms...`
        );
        await sleep(delay);
        continue;
      }

      return response;
    } catch (err) {
      if (err instanceof Error && 'status' in err) {
        throw err; // Already classified errors (rate limit, auth, etc.)
      }

      lastError = err instanceof Error ? err : new Error(String(err));

      // Network/timeout errors — retry
      if (attempt < maxRetries) {
        const delay = getRetryDelay(attempt);
        console.warn(
          `[GitHubService] Network error (attempt ${attempt + 1}/${maxRetries + 1}): ${lastError.message}. Retrying in ${delay}ms...`
        );
        await sleep(delay);
        continue;
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw lastError || new Error(`GitHub API request failed after ${maxRetries + 1} attempts: ${fallbackMessage}`);
}

function getAuthHeaders(token) {
  const tokenToUse = typeof token === 'string' ? token.trim() : '';
  if (!tokenToUse) {
    throw new Error('Missing GitHub access token for this request');
  }
  return {
    Authorization: `token ${tokenToUse}`,
    Accept: 'application/vnd.github.v3+json',
  };
}

/**
 * Run async tasks with concurrency limit.
 */
async function runWithConcurrency(tasks, concurrency) {
  const results = [];
  const executing = new Set();

  for (const task of tasks) {
    const p = task()
      .then((value) => {
        results.push({ status: 'fulfilled', value });
      })
      .catch((reason) => {
        results.push({ status: 'rejected', reason });
      })
      .finally(() => {
        executing.delete(p);
      });

    executing.add(p);

    if (executing.size >= concurrency) {
      await Promise.race(executing);
    }
  }

  await Promise.all(executing);
  return results;
}

export class GitHubService {
  // ─── Low-level API methods ─────────────────────────────────────────

  static async getRepositoryDetails(accessToken, repoFullName) {
    const response = await fetchWithRetry(
      `https://api.github.com/repos/${repoFullName}`,
      { headers: getAuthHeaders(accessToken) },
      `Failed to fetch repository ${repoFullName}`
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch repository ${repoFullName}: ${response.statusText}`);
    }
    const repo = await response.json();
    const commitSha = repo.default_branch
      ? await this.getBranchSha(accessToken, repo.full_name, repo.default_branch)
      : '';
    return {
      githubRepoId: Number(repo.id),
      fullName: repo.full_name,
      owner: typeof repo.owner?.login === 'string' ? repo.owner.login : '',
      name: repo.name,
      defaultBranch: repo.default_branch,
      commitSha,
    };
  }

  static async getRepository(accessToken, repoId) {
    const response = await fetchWithRetry(
      `https://api.github.com/repositories/${repoId}`,
      { headers: getAuthHeaders(accessToken) },
      `Failed to fetch repository ${repoId}`
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch repository ${repoId}: ${response.statusText}`);
    }

    const repo = await response.json();
    return {
      fullName: repo.full_name,
      name: repo.name,
      defaultBranch: repo.default_branch,
      commitSha: repo.default_branch
        ? await this.getBranchSha(accessToken, repo.full_name, repo.default_branch)
        : '',
    };
  }

  static async getBranchSha(accessToken, repoFullName, branch) {
    const response = await fetchWithRetry(
      `https://api.github.com/repos/${repoFullName}/branches/${encodeURIComponent(branch)}`,
      { headers: getAuthHeaders(accessToken) },
      `Failed to fetch branch ${branch} for ${repoFullName}`
    );
    if (!response.ok) return '';
    const data = await response.json();
    return typeof data?.commit?.sha === 'string' ? data.commit.sha : '';
  }

  static async getRepositories(accessToken) {
    const response = await fetchWithRetry(
      'https://api.github.com/user/repos?per_page=100&sort=updated',
      { headers: getAuthHeaders(accessToken) },
      'Failed to fetch repositories'
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch repositories: ${response.statusText}`);
    }

    return await response.json();
  }

  // ─── Tree-based optimized fetching ─────────────────────────────────

  /**
   * Fetch the entire repository tree in ONE request using the Git Trees API.
   * Falls back to recursive Contents API only if the tree is truncated (very large repos).
   *
   * Returns:
   * - tree: structured TreeNode hierarchy for the UI
   * - importantFiles: flat list of config files detected during filtering
   * - allFilePaths: flat list of all included file paths
   * - filesAnalyzed: count of files included
   * - filesSkipped: count of files skipped (ignored dirs/extensions/size)
   */
  static async getFilteredTree(
    accessToken,
    repoFullName,
    maxFiles = MAX_FILES_TO_FETCH
  ) {
    const importantFiles = [];
    const allFilePaths = [];
    let filesSkipped = 0;
    let fileCount = 0;

    // Step 1: Get default branch SHA (1 request)
    const repoResponse = await fetchWithRetry(
      `https://api.github.com/repos/${repoFullName}`,
      { headers: getAuthHeaders(accessToken) },
      `Failed to fetch repository info for ${repoFullName}`
    );

    if (!repoResponse.ok) {
      throw new Error(`Failed to fetch repository ${repoFullName}: ${repoResponse.statusText}`);
    }

    const repoData = await repoResponse.json();
    const defaultBranch = repoData.default_branch;

    // Step 2: Get the full tree recursively (1 request)
    const treeResponse = await fetchWithRetry(
      `https://api.github.com/repos/${repoFullName}/git/trees/${defaultBranch}?recursive=1`,
      { headers: getAuthHeaders(accessToken) },
      `Failed to fetch file tree for ${repoFullName}`
    );

    if (!treeResponse.ok) {
      throw new Error(`Failed to fetch file tree for ${repoFullName}: ${treeResponse.statusText}`);
    }

    const treeData = await treeResponse.json();

    // If tree is truncated, fall back to recursive Contents API
    if (treeData.truncated) {
      console.warn(
        `[GitHubService] Tree for ${repoFullName} is truncated, falling back to recursive fetch`
      );
      return this.getFilteredTreeRecursive(accessToken, repoFullName, maxFiles);
    }

    // Step 3: Filter files locally (no API calls)
    const pathSegments = {};

    const treeEntries = Array.isArray(treeData.tree) ? treeData.tree : [];
    if (treeEntries.length > MAX_TREE_ENTRIES) {
      console.warn(
        `[GitHubService] ${repoFullName}: tree has ${treeEntries.length} entries; processing first ${MAX_TREE_ENTRIES}`
      );
    }

    for (const entry of treeEntries.slice(0, MAX_TREE_ENTRIES)) {
      if (entry.type !== 'blob') continue;

      const parts = entry.path.split('/');
      const fileName = parts[parts.length - 1] || '';

      // Check if any parent directory is ignored
      let skip = false;
      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        if (part && !shouldIncludeDir(part)) {
          skip = true;
          break;
        }
      }
      if (skip) {
        filesSkipped++;
        continue;
      }

      // Check if file should be included
      if (!shouldIncludeFile(fileName, entry.size ?? null)) {
        filesSkipped++;
        continue;
      }

      if (fileCount >= maxFiles) {
        filesSkipped++;
        continue;
      }

      fileCount++;
      allFilePaths.push(entry.path);

      if (isImportantFile(fileName)) {
        importantFiles.push(entry.path);
      }

      // Build tree structure
      let currentLevel = pathSegments;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i] || '';
        const pathSoFar = parts.slice(0, i + 1).join('/');
        const isLast = i === parts.length - 1;

        if (isLast) {
          currentLevel[pathSoFar] = {
            path: entry.path,
            name: part,
            type: 'file',
            size: entry.size ?? null,
          };
        } else {
          const existing = currentLevel[pathSoFar];
          if (!existing) {
            currentLevel[pathSoFar] = {
              path: pathSoFar,
              name: part,
              type: 'dir',
              children: [],
            };
          }
          const node = currentLevel[pathSoFar];
          if (node) {
            const children = node.children;
            if (Array.isArray(children)) {
              currentLevel = children.reduce((acc, child) => {
                acc[child.path] = child;
                return acc;
              }, {});
            }
          }
        }
      }
    }

    const tree = this.buildTreeArray(pathSegments);

    console.log(
      `[GitHubService] ${repoFullName}: ${fileCount} files analyzed, ${filesSkipped} skipped, ${importantFiles.length} important`
    );

    return { tree, importantFiles, allFilePaths, filesAnalyzed: fileCount, filesSkipped };
  }

  /**
   * Fallback: recursively fetch directory contents when tree API truncates.
   */
  static async getFilteredTreeRecursive(accessToken, repoFullName, maxFiles) {
    const importantFiles = [];
    const allFilePaths = [];
    let filesSkipped = 0;
    let fileCount = 0;
    const MAX_TREE_DEPTH = 8;

    const fetchDir = async (path, depth) => {
      if (depth > MAX_TREE_DEPTH || fileCount >= maxFiles) return [];

      try {
        const response = await fetchWithRetry(
          `https://api.github.com/repos/${repoFullName}/contents/${path}`,
          { headers: getAuthHeaders(accessToken) },
          `Failed to fetch contents of ${repoFullName}/${path}`
        );

        if (!response.ok) return [];

        const contents = await response.json();

        if (!Array.isArray(contents)) return [];

        const nodes = [];

        for (const entry of contents) {
          if (fileCount >= maxFiles) break;

          if (entry.type === 'dir') {
            if (!shouldIncludeDir(entry.name)) {
              filesSkipped++;
              continue;
            }
            const children = await fetchDir(entry.path, depth + 1);
            if (children.length > 0) {
              nodes.push({ path: entry.path, name: entry.name, type: 'dir', children });
            }
          } else if (entry.type === 'file') {
            if (!shouldIncludeFile(entry.name, entry.size)) {
              filesSkipped++;
              continue;
            }
            fileCount++;
            allFilePaths.push(entry.path);
            nodes.push({ path: entry.path, name: entry.name, type: 'file', size: entry.size ?? null });

            if (isImportantFile(entry.name)) {
              importantFiles.push(entry.path);
            }
          }
        }

        return nodes;
      } catch (err) {
        if (isRateLimitError(err)) throw err;
        return [];
      }
    };

    const rootNodes = await fetchDir('', 0);

    return {
      tree: rootNodes,
      importantFiles,
      allFilePaths,
      filesAnalyzed: fileCount,
      filesSkipped,
    };
  }

  /**
   * Fetch file contents with caching and concurrency control.
   * Files are fetched in batches of MAX_CONCURRENT_REQUESTS.
   * Already-fetched files are returned from cache.
   */
  static async getFileContents(
    accessToken,
    repoFullName,
    filePaths,
    cache
  ) {
    const contents = cache || new Map();
    const limitedPaths = filePaths.slice(0, MAX_FILES_TO_FETCH);
    const filesToFetch = limitedPaths.filter((p) => !contents.has(p));

    if (filesToFetch.length === 0) return contents;

    const tasks = filesToFetch.map((file) => async () => {
      try {
        const content = await this.getFileContent(accessToken, repoFullName, file);
        return { file, content };
      } catch {
        return { file, content: '' };
      }
    });

    const results = await runWithConcurrency(tasks, MAX_CONCURRENT_REQUESTS);

    let totalBytes = 0;
    for (const existing of contents.values()) {
      totalBytes += Buffer.byteLength(existing, 'utf8');
    }

    for (const result of results) {
      if (result.status !== 'fulfilled' || !result.value.content) continue;
      const bytes = Buffer.byteLength(result.value.content, 'utf8');
      if (totalBytes + bytes > MAX_TOTAL_CONTENT_BYTES) continue;
      totalBytes += bytes;
      contents.set(result.value.file, result.value.content);
    }

    return contents;
  }

  /**
   * Fetch and decode a single file's content from the repository.
   */
  static async getFileContent(
    accessToken,
    repoFullName,
    filePath
  ) {
    const response = await fetchWithRetry(
      `https://api.github.com/repos/${repoFullName}/contents/${filePath}`,
      { headers: getAuthHeaders(accessToken) },
      `Failed to fetch file content: ${filePath}`
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch file content: ${response.statusText}`);
    }

    const data = await response.json();
    if (data && typeof data.size === 'number' && data.size > MAX_FILE_SIZE_KB * 1024) {
      return '';
    }
    if (data && typeof data === 'object' && 'content' in data && data.content) {
      return Buffer.from(data.content, 'base64').toString('utf-8');
    }
    return '';
  }

  // ─── Helpers ───────────────────────────────────────────────────────

  static buildTreeArray(segments) {
    const result = [];

    for (const key of Object.keys(segments).sort()) {
      const node = segments[key];
      if (!node) continue;
      if (node.type === 'dir' && Array.isArray(node.children)) {
        node.children = this.buildTreeArray(
          node.children.reduce((acc, child) => {
            acc[child.path] = child;
            return acc;
          }, {})
        );
      }
      result.push(node);
    }

    return result;
  }
}

function isImportantFile(name) {
  const important = new Set([
    'package.json',
    'tsconfig.json',
    'tsconfig.app.json',
    'vite.config.ts',
    'vite.config.js',
    'next.config.js',
    'next.config.ts',
    'next.config.mjs',
    'nuxt.config.ts',
    'angular.json',
    'svelte.config.js',
    'webpack.config.js',
    'rollup.config.js',
    'esbuild.config.js',
    'turbo.json',
    'docker-compose.yml',
    'docker-compose.yaml',
    'Dockerfile',
    'Procfile',
    'requirements.txt',
    'setup.py',
    'pyproject.toml',
    'Cargo.toml',
    'go.mod',
    'pom.xml',
    'build.gradle',
    'Gemfile',
    'composer.json',
    '.eslintrc.js',
    '.eslintrc.json',
    '.eslintrc.yml',
    'prettier.config.js',
    '.prettierrc',
    'jest.config.js',
    'jest.config.ts',
    'vitest.config.ts',
    'cypress.config.ts',
    'playwright.config.ts',
    'tailwind.config.js',
    'tailwind.config.ts',
    'postcss.config.js',
    'README.md',
    'readme.md',
    'README',
  ]);
  return important.has(name);
}
