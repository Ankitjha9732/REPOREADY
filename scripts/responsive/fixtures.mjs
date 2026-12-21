export const ORIGIN = 'http://localhost:5173';
export const BACKEND_PORT = '5002';

const user = {
  username: 'ankit-test-user',
  email: 'ankit.test.user@example.com',
  avatar: '',
};

const repos = [
  {
    id: 'r1',
    name: 'RepoReady',
    description:
      'Full-stack repository analysis platform that explains unfamiliar codebases, maps architecture, and prepares developers to defend their own projects in interviews with AI-generated questions and study plans.',
    language: 'JavaScript',
    visibility: 'public',
    updatedAt: '2026-12-01T10:00:00.000Z',
    stars: 1284,
    analysisStatus: 'completed',
  },
  {
    id: 'r2',
    name: 'pocket-note',
    description: 'Private markdown notes app with offline sync',
    language: 'TypeScript',
    visibility: 'private',
    updatedAt: '2026-11-20T08:30:00.000Z',
    stars: 42,
    analysisStatus: 'completed',
  },
  {
    id: 'r3',
    name: 'event-stream',
    description: 'Streaming pipeline for realtime events',
    language: 'Go',
    visibility: 'public',
    updatedAt: '2026-12-10T15:45:00.000Z',
    stars: 316,
    analysisStatus: 'processing',
  },
  {
    id: 'r4',
    name: 'design-system',
    description: 'Component library and design tokens',
    language: 'TypeScript',
    visibility: 'public',
    updatedAt: '2026-10-02T12:00:00.000Z',
    stars: 89,
    analysisStatus: 'not_analyzed',
  },
  {
    id: 'r5',
    name: 'auth-service',
    description: 'Private OAuth gateway',
    language: 'Rust',
    visibility: 'private',
    updatedAt: '2026-09-15T09:10:00.000Z',
    stars: 7,
    analysisStatus: 'not_analyzed',
  },
  {
    id: 'r6',
    name: 'data-pipeline',
    description: 'Batch ETL jobs',
    language: 'Python',
    visibility: 'public',
    updatedAt: '2026-08-01T07:20:00.000Z',
    stars: 55,
    analysisStatus: 'failed',
  },
];

const longFile =
  'backend/src/services/ai/prompt-templates/repository-analysis/system-prompt.js';

const makeAnalysis = (name, score) => ({
  repositoryName: name,
  repositoryFullName: `Ankitjha9732/${name}`,
  analysisStatus: 'completed',
  updatedAt: '2026-12-01T10:05:00.000Z',
  readinessScore: score,
  architecture:
    'Full-stack JavaScript application: a React single-page frontend served by Vite, an Express REST API, PostgreSQL persistence through Sequelize models, and JWT-based session authentication shared across the frontend and backend.',
  technologies: [
    'React',
    'Vite',
    'Tailwind CSS',
    'React Router',
    'Express',
    'Sequelize',
    'PostgreSQL',
    'JSON Web Tokens',
  ],
  dependencies: [
    'react@19.2.8',
    'react-dom@19.2.8',
    'react-router-dom@7.9.4',
    '@tanstack/react-query@5.90.2',
    'axios@1.13.1',
    'framer-motion@12.23.24',
    'lucide-react@0.548.0',
    'tailwindcss@4.1.16',
    'class-variance-authority@0.7.1',
    'clsx@2.1.1',
    'tailwind-merge@3.3.1',
    'vite@8.2.1',
    'oxlint@1.28.0',
    'express@5.1.0',
    'sequelize@6.37.7',
    'pg@8.16.3',
    'jsonwebtoken@9.0.2',
    'cookie-parser@1.4.7',
    'cors@2.8.5',
    'helmet@8.1.0',
    'zod@4.1.12',
    'openai@6.7.0',
    'pino@9.13.1',
    'dotenv@17.2.3',
    'supertest@7.1.4',
    'vitest@3.2.4',
    'eslint@9.39.0',
    '@octokit/rest@22.0.0',
    'node-cron@4.2.1',
    'rate-limiter-flexible@8.1.0',
    'some-extremely-long-dependency-name-that-might-overflow-badges@1.2.3',
    'bcrypt@6.0.0',
    'compression@1.8.1',
    'morgan@1.10.1',
  ],
  dataFlows: [
    'React Router renders public marketing pages and authenticated application pages, code-splitting each route behind a Suspense boundary.',
    'The axios client in frontend/src/services/api.js attaches credentials and redirects to /login when any protected call returns 401.',
    'Express middleware validates the JWT cookie before repository, analysis, interview, and preparation handlers run.',
    'Sequelize models persist users, repositories, analyses, and interview sessions in PostgreSQL.',
  ],
  importantFiles: [
    { path: 'frontend/src/routes/index.jsx', reason: 'Route table and lazy page loading' },
    { path: 'frontend/src/services/api.js', reason: 'Axios instance and auth interceptors' },
    { path: longFile, reason: 'System prompt used for every repository analysis request' },
    { path: 'backend/src/middleware/auth.js', reason: 'JWT verification used by every protected route' },
    { path: 'frontend/src/index.css', reason: 'Design tokens, base layer, and component classes' },
  ],
  risks: [
    'Access tokens are stored in cookies without rotation on privilege changes.',
    'Analysis jobs are executed inline, so long repositories block the request thread.',
    'No rate limiting exists on the interview evaluation endpoint.',
  ],
  knowledgeGaps: [
    'Understand how the JWT middleware attaches the current user to each request.',
    'Be able to explain how React Query caching avoids duplicate repository fetches.',
    'Know why the AI prompt templates live in the backend service layer.',
  ],
  attackPoints: [
    'Repository ID is trusted from the URL without verifying ownership in some handlers.',
    'Interview evaluation accepts arbitrary technology lists from the client.',
    'Prompt templates interpolate repository metadata without escaping.',
  ],
  metadata: { filesAnalyzed: 412, filesSkipped: 96, durationSeconds: 38 },
  knowledgeMap: {
    Frontend:
      'React 19 with Vite, Tailwind v4 tokens, React Router v7 route splitting, and TanStack Query for server state.',
    Backend: 'Express 5 with layered routes, controllers, and services; Zod validates every request body.',
    DataLayer:
      'Sequelize models for users, repositories, analyses, and interview sessions backed by PostgreSQL.',
    Auth: 'JWT issued at login, stored in an httpOnly cookie, verified by middleware on every protected route.',
  },
  aiReport: {
    overview:
      'RepoReady is a developer tool that ingests a repository, produces an architecture report, and turns that report into interview practice. It combines static file analysis with AI-generated explanations.',
    problemStatement:
      'Developers often cannot confidently explain the architecture of their own projects during interviews. RepoReady converts source code into a structured, defensible explanation.',
    applicationFlow:
      'A signed-in user syncs repositories, triggers an analysis, reviews the X-Ray report, practices interview questions, and follows a generated preparation plan.',
    frontendArchitecture:
      'The frontend is a React 19 SPA using React Router v7 for code-split routes, TanStack Query for data fetching, and Tailwind v4 with CSS-first design tokens.',
    backendArchitecture:
      'The backend is an Express 5 REST API organized into routes, controllers, services, and model layers, with Zod request validation and JWT authentication middleware.',
    structure:
      'frontend/ holds the React app; backend/src holds the API with config, controllers, middleware, models, routes, and services subfolders; shared prompt templates live under services/ai.',
    databaseAndModels:
      'PostgreSQL stores users, repositories, analyses, and interview sessions. Sequelize defines associations between users and repositories and between repositories and analyses.',
    authentication:
      'Login issues a JWT stored in an httpOnly cookie. Middleware verifies the token, loads the user, and rejects expired sessions with 401.',
    interviewExplanation:
      'The analysis endpoint collects repository metadata and file contents, builds a structured prompt, calls the AI provider, validates the JSON response with Zod, and persists the report.',
    readinessScore: score,
    interviewQuestions: [
      {
        question: 'Walk me through what happens when a user opens the X-Ray page for a repository.',
        category: 'project-overview',
        difficulty: 3,
        context: 'Trace the request from the React route through the API to the persisted analysis.',
      },
      {
        question: 'How does authentication work end to end in this project?',
        category: 'authentication',
        difficulty: 4,
        context: 'Cover token issuance, storage, middleware verification, and session expiry handling.',
      },
      {
        question: 'Why does the project use TanStack Query instead of local component state for server data?',
        category: 'frontend',
        difficulty: 2,
        context: 'Think about caching, retries, and avoiding duplicate requests.',
      },
      {
        question: 'How are the Sequelize models associated and what does that imply for queries?',
        category: 'database',
        difficulty: 4,
        context: 'Explain user-to-repository ownership and repository-to-analysis cardinality.',
      },
      {
        question: 'What are the main failure modes of the analysis pipeline?',
        category: 'architecture',
        difficulty: 5,
        context: 'Consider AI provider failures, invalid JSON, timeouts, and partial persistence.',
      },
      {
        question: 'If you had to support 10x more repositories per user, what would you change first?',
        category: 'tradeoffs',
        difficulty: 5,
        context: 'Discuss background jobs, pagination, caching, and database indexes.',
      },
    ],
    featureExplanations: [
      {
        feature: 'Repository sync',
        explanation:
          'Fetches repository metadata from the GitHub API, upserts it into PostgreSQL, and marks repositories as analyzable.',
      },
      {
        feature: 'AI analysis',
        explanation:
          'Builds a prompt from repository files, calls the AI provider, validates the response, and stores the structured report.',
      },
      {
        feature: 'Interview defense',
        explanation:
          'Generates questions from the analysis, accepts free-text answers, and evaluates them with the AI provider.',
      },
      {
        feature: 'Preparation plan',
        explanation:
          'Turns the analysis knowledge gaps into a prioritized study plan sized to the requested number of hours.',
      },
    ],
    apis: [
      { endpoint: '/api/repositories', method: 'GET', description: 'List repositories for the signed-in user.' },
      { endpoint: '/api/repositories/:id/analysis', method: 'GET', description: 'Fetch the stored analysis for one repository.' },
      { endpoint: '/api/interview/:id/questions', method: 'POST', description: 'Generate interview questions from an analysis.' },
      { endpoint: '/api/interview/:id/evaluate', method: 'POST', description: 'Evaluate a free-text interview answer.' },
    ],
    preparationPlan: {
      mustKnow: [
        { topic: 'JWT authentication flow', reason: 'Every protected endpoint depends on it.', priority: 'high', category: 'auth' },
        { topic: 'React Router route splitting', reason: 'Explains the frontend load order.', priority: 'high', category: 'frontend' },
        { topic: 'Sequelize model associations', reason: 'Core to repository ownership queries.', priority: 'high', category: 'database' },
        { topic: 'TanStack Query caching', reason: 'Prevents duplicate repository fetches.', priority: 'medium', category: 'frontend' },
      ],
      shouldKnow: [
        { topic: 'Zod request validation', reason: 'Guards every controller input.', priority: 'medium', category: 'backend' },
        { topic: 'AI prompt construction', reason: 'Drives analysis quality.', priority: 'medium', category: 'ai' },
        { topic: 'Error handling middleware', reason: 'Central place for API error shapes.', priority: 'medium', category: 'backend' },
        { topic: 'GitHub API integration', reason: 'Source of repository metadata.', priority: 'low', category: 'integration' },
      ],
      advanced: [
        { topic: 'Background job processing', reason: 'Long analyses should not block requests.', priority: 'high', category: 'architecture' },
        { topic: 'Rate limiting and quotas', reason: 'AI calls are expensive.', priority: 'high', category: 'security' },
        { topic: 'Observability and tracing', reason: 'Needed to debug production analysis failures.', priority: 'medium', category: 'operations' },
      ],
    },
    knowledgeGaps: [
      'Explain how the JWT middleware attaches the current user to each request.',
      'Explain how React Query caching avoids duplicate repository fetches.',
      'Explain why AI prompt templates live in the backend service layer.',
    ],
    attackPoints: [
      'Repository ID is trusted from the URL without verifying ownership in some handlers.',
      'Interview evaluation accepts arbitrary technology lists from the client.',
      'Prompt templates interpolate repository metadata without escaping.',
    ],
  },
});

const analysisById = {
  r1: makeAnalysis('RepoReady', 82),
  r2: makeAnalysis('pocket-note', 71),
  r3: { analysisStatus: 'processing', dependencies: [], technologies: [], aiReport: {} },
  r6: { analysisStatus: 'failed', dependencies: [], technologies: [], aiReport: {} },
};

const questions = analysisById.r1.aiReport.interviewQuestions.map((q) => ({
  question: q.question,
  category: q.category,
  difficulty: q.difficulty,
  context: q.context,
}));

const evaluation = {
  score: 78,
  feedback:
    'Good walkthrough of the request path, but you skipped how the analysis payload is validated before it is persisted.',
  correctAnswer:
    'The route loads, TanStack Query fetches /api/repositories/:id/analysis, the API verifies the JWT, loads the analysis through Sequelize, and returns the structured report which the page renders.',
  whatTested: 'End-to-end request tracing and understanding of the analysis persistence path.',
  howToAnswer:
    'Start at the route, name each layer, and finish with how the response is validated and stored.',
  followUp: 'What happens if the AI provider returns invalid JSON during analysis?',
};

const plan = {
  mustKnow: analysisById.r1.aiReport.preparationPlan.mustKnow,
  shouldKnow: analysisById.r1.aiReport.preparationPlan.shouldKnow,
  advanced: analysisById.r1.aiReport.preparationPlan.advanced,
  estimatedTime: 'About 2 focused hours',
  targetRole: 'Full-stack developer',
};

export { user, repos, analysisById, questions, evaluation, plan };

export const PUBLIC_PAGES = [
  { slug: 'landing', url: '/' },
  { slug: 'login', url: '/login' },
  { slug: 'notfound', url: '/no-such-page' },
];

export const APP_PAGES = [
  { slug: 'dashboard', url: '/dashboard' },
  { slug: 'repositories', url: '/repositories' },
  { slug: 'analyses', url: '/analyses' },
  { slug: 'analysis', url: '/repository/r1/analyze' },
  { slug: 'xray', url: '/repository/r1/xray' },
  { slug: 'interview', url: '/repository/r1/defend' },
  { slug: 'preparation', url: '/repository/r1/prepare' },
];

export function corsHeaders(origin = ORIGIN) {
  return [
    { name: 'Access-Control-Allow-Origin', value: origin },
    { name: 'Access-Control-Allow-Credentials', value: 'true' },
    { name: 'Access-Control-Allow-Methods', value: 'GET,POST,PUT,PATCH,DELETE,OPTIONS' },
    {
      name: 'Access-Control-Allow-Headers',
      value: 'content-type,authorization,accept,x-requested-with',
    },
    { name: 'Access-Control-Max-Age', value: '600' },
    { name: 'Vary', value: 'Origin' },
  ];
}

const unmatched = new Set();

export function getUnmatched() {
  return [...unmatched];
}

export function resolveRoute(method, urlStr) {
  let u;
  try {
    u = new URL(urlStr);
  } catch {
    return { status: 200, body: {} };
  }

  if (u.hostname === 'api.github.com') {
    return { status: 200, body: { stargazers_count: 1284, full_name: 'Ankitjha9732/REPOREADY' } };
  }

  if (u.hostname !== 'localhost' || u.port !== BACKEND_PORT) {
    return { status: 200, body: {} };
  }

  const p = u.pathname;

  if (p === '/api/auth/me') return { status: 200, body: { user } };
  if (p === '/api/auth/logout') return { status: 200, body: { ok: true } };
  if (p === '/api/repositories') return { status: 200, body: repos };

  const analysisMatch = p.match(/^\/api\/repositories\/([^/]+)\/analysis$/);
  if (analysisMatch) {
    const body = analysisById[analysisMatch[1]];
    return {
      status: 200,
      body: body ?? { analysisStatus: 'pending', dependencies: [], technologies: [], aiReport: {} },
    };
  }

  const analyzeMatch = p.match(/^\/api\/repositories\/([^/]+)\/analyze$/);
  if (analyzeMatch) {
    return { status: 200, body: analysisById[analyzeMatch[1]] ?? {} };
  }

  if (/^\/api\/interview\/[^/]+\/questions$/.test(p)) return { status: 200, body: { questions } };
  if (/^\/api\/interview\/[^/]+\/evaluate$/.test(p)) return { status: 200, body: evaluation };
  if (/^\/api\/preparation\/[^/]+\/plan$/.test(p)) return { status: 200, body: plan };

  unmatched.add(`${method} ${p}`);
  return { status: 200, body: {} };
}
