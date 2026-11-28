/**
 * DEVELOPMENT-ONLY mock data.
 *
 * Used to render the Dashboard shell before the backend API is wired into
 * these views (Phase 2/3). Do NOT import this from production service code.
 */
export const mockProjects = [
  {
    id: 'dev-project-1',
    repositoryId: 'dev-repo-1',
    name: 'RepoReady',
    description: 'AI-powered project understanding and interview prep platform.',
    technologies: ['TypeScript', 'React', 'Node.js', 'MongoDB'],
    analysisStatus: 'completed',
    readinessScore: 72,
    createdAt: '2026-07-14T10:00:00.000Z',
    updatedAt: '2026-08-18T09:30:00.000Z',
  },
  {
    id: 'dev-project-2',
    repositoryId: 'dev-repo-2',
    name: 'pocket-note',
    description: 'A lightweight markdown note-taking CLI built in Go.',
    technologies: ['Go', 'Cobra', 'SQLite'],
    analysisStatus: 'processing',
    readinessScore: null,
    createdAt: '2026-08-02T14:20:00.000Z',
    updatedAt: '2026-08-18T11:00:00.000Z',
  },
  {
    id: 'dev-project-3',
    repositoryId: 'dev-repo-3',
    name: 'event-stream',
    description: 'Real-time event streaming service with WebSockets.',
    technologies: ['TypeScript', 'NestJS', 'Redis'],
    analysisStatus: 'pending',
    readinessScore: null,
    createdAt: '2026-08-15T08:45:00.000Z',
    updatedAt: '2026-08-15T08:45:00.000Z',
  },
];

export const mockReadiness = [
  { label: 'Project Understanding', score: 68 },
  { label: 'Interview Readiness', score: 54 },
  { label: 'Architecture Knowledge', score: 73 },
  { label: 'Data Flow Understanding', score: 47 },
];

export const mockKnowledgeGaps = [
  'Authentication flow: how OAuth callbacks are validated',
  'Database indexes and why they matter at scale',
  'How the API layer handles rate limiting and errors',
  'Justify why MongoDB was selected over PostgreSQL',
];

export const mockActivity = [
  {
    id: 'dev-activity-1',
    type: 'analysis',
    title: 'RepoReady analysis completed',
    description: 'Knowledge map generated for RepoReady.',
    timestamp: '2026-08-18T09:30:00.000Z',
  },
  {
    id: 'dev-activity-2',
    type: 'preparation',
    title: 'Preparation plan generated',
    description: 'Focused on authentication and data flows.',
    timestamp: '2026-08-17T16:10:00.000Z',
  },
  {
    id: 'dev-activity-3',
    type: 'interview',
    title: 'Short mock interview finished',
    description: 'Scored 61% — strong on architecture, weak on scaling.',
    timestamp: '2026-08-16T12:00:00.000Z',
  },
];