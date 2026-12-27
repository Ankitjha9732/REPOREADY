import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { consumeAiQuota } from '../middleware/aiQuota.js';
import ProjectAnalysis from '../models/ProjectAnalysis.js';
import { getAIService } from '../services/ai/aiService.js';
import { interviewQuestionSchema, interviewQuestionsSchema } from '../services/ai/schemas.js';
import { AIError } from '../services/ai/types.js';
import { AppError } from '../utils/AppError.js';
import { requireOwnedRepository } from '../utils/ownership.js';
import { GitHubService } from '../services/githubService.js';

const QUESTION_GENERATION_LEASE_MS = 2 * 60 * 1000;

const QUESTION_BANK = {
  'project-overview': [
    { question: 'What problem does this project solve?', category: 'project-overview', difficulty: 1 },
    { question: 'Who are the primary users of this application?', category: 'project-overview', difficulty: 1 },
    { question: 'What are the main features of this project?', category: 'project-overview', difficulty: 1 },
    { question: 'Why was this technology stack chosen?', category: 'project-overview', difficulty: 2 },
    { question: 'How does the project handle error cases?', category: 'project-overview', difficulty: 3 },
  ],
  'architecture': [
    { question: 'Describe the overall architecture of this application.', category: 'architecture', difficulty: 2 },
    { question: 'How is the codebase organized? What are the main modules?', category: 'architecture', difficulty: 2 },
    { question: 'What design patterns are used in this project?', category: 'architecture', difficulty: 3 },
    { question: 'How would you scale this application to handle 10x traffic?', category: 'architecture', difficulty: 5 },
    { question: 'What are the main trade-offs in the current architecture?', category: 'architecture', difficulty: 4 },
  ],
  'frontend': [
    { question: 'How is state management handled in the frontend?', category: 'frontend', difficulty: 2 },
    { question: 'Describe the component hierarchy and data flow.', category: 'frontend', difficulty: 2 },
    { question: 'How are API calls managed and what caching strategy is used?', category: 'frontend', difficulty: 3 },
    { question: 'How does the authentication flow work on the client side?', category: 'frontend', difficulty: 3 },
    { question: 'What testing strategy is used for frontend components?', category: 'frontend', difficulty: 3 },
  ],
  'backend': [
    { question: 'How are API routes organized and validated?', category: 'backend', difficulty: 2 },
    { question: 'Describe the middleware pipeline and its purpose.', category: 'backend', difficulty: 2 },
    { question: 'How does error handling work across the backend?', category: 'backend', difficulty: 3 },
    { question: 'How would you add rate limiting to the API?', category: 'backend', difficulty: 4 },
    { question: 'What security considerations are in place?', category: 'backend', difficulty: 3 },
  ],
  'database': [
    { question: 'Why was this database technology chosen?', category: 'database', difficulty: 2 },
    { question: 'Describe the data model and its relationships.', category: 'database', difficulty: 2 },
    { question: 'How are database queries optimized?', category: 'database', difficulty: 3 },
    { question: 'What indexing strategy is used?', category: 'database', difficulty: 4 },
    { question: 'How would you migrate to a different database?', category: 'database', difficulty: 5 },
  ],
  'authentication': [
    { question: 'How does the authentication system work?', category: 'authentication', difficulty: 2 },
    { question: 'How are sessions/tokens managed and refreshed?', category: 'authentication', difficulty: 3 },
    { question: 'What permissions and access control is implemented?', category: 'authentication', difficulty: 3 },
    { question: 'How would you add multi-factor authentication?', category: 'authentication', difficulty: 4 },
    { question: 'What are the security vulnerabilities in the auth flow?', category: 'authentication', difficulty: 5 },
  ],
  'security': [
    { question: 'What security measures are in place to protect user data?', category: 'security', difficulty: 2 },
    { question: 'How does the application prevent common attacks (XSS, CSRF)?', category: 'security', difficulty: 3 },
    { question: 'How are secrets and API keys managed?', category: 'security', difficulty: 2 },
    { question: 'What would you improve about the current security posture?', category: 'security', difficulty: 4 },
  ],
  'testing': [
    { question: 'What testing frameworks and strategies are used?', category: 'testing', difficulty: 2 },
    { question: 'How are API endpoints tested?', category: 'testing', difficulty: 3 },
    { question: 'How would you improve test coverage?', category: 'testing', difficulty: 3 },
    { question: 'What is the CI/CD pipeline for running tests?', category: 'testing', difficulty: 3 },
  ],
  'deployment': [
    { question: 'How is the application deployed?', category: 'deployment', difficulty: 2 },
    { question: 'Describe the CI/CD pipeline.', category: 'deployment', difficulty: 3 },
    { question: 'How are environment variables managed across environments?', category: 'deployment', difficulty: 3 },
    { question: 'How would you set up monitoring and alerting?', category: 'deployment', difficulty: 4 },
  ],
  'scalability': [
    { question: 'What are the current bottlenecks in the system?', category: 'scalability', difficulty: 4 },
    { question: 'How would you handle a sudden 100x increase in traffic?', category: 'scalability', difficulty: 5 },
    { question: 'What caching strategies could be implemented?', category: 'scalability', difficulty: 4 },
    { question: 'How would you implement horizontal scaling?', category: 'scalability', difficulty: 5 },
  ],
};

function selectQuestions(category, count) {
  const bank = QUESTION_BANK[category];
  if (!bank) {
    const allQuestions = Object.values(QUESTION_BANK).flat();
    return shuffleAndSlice(allQuestions, count);
  }
  return shuffleAndSlice(bank, count);
}

function shuffleAndSlice(questions, count) {
  const shuffled = [...questions].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

function evaluateAnswer(_question, answer, category) {
  const answerLength = answer.trim().length;
  const wordCount = answer.trim().split(/\s+/).length;

  let score = 0;
  let feedback = '';

  if (answerLength < 20) {
    score = 20;
    feedback = 'Your answer is too brief. Try to provide more detail and explain your reasoning.';
  } else if (answerLength < 60) {
    score = 40;
    feedback = 'Good start, but consider expanding on the technical details and providing specific examples.';
  } else if (wordCount < 30) {
    score = 55;
    feedback = 'Decent answer. Adding more specific examples and technical depth would strengthen your response.';
  } else {
    score = 70;
    feedback = 'Good answer with reasonable detail. Consider also mentioning trade-offs and alternative approaches.';
  }

  if (/\b(because|since|therefore|however|trade-off|alternative|consider)\b/i.test(answer)) {
    score = Math.min(score + 10, 100);
    feedback += ' Good use of reasoning and trade-off analysis.';
  }

  if (/\b(specific|example|implement|function|class|api|database|route|component)\b/i.test(answer)) {
    score = Math.min(score + 5, 100);
  }

  if (answerLength > 200 && wordCount > 50) {
    score = Math.min(score + 5, 100);
  }

  const followUp = generateFollowUp(category);

  return {
    score: Math.min(score, 100),
    feedback,
    followUp,
  };
}

function generateFollowUp(category) {
  const followUps = {
    'project-overview': ['Can you explain the technical challenges involved?', 'What would you do differently if starting over?'],
    'architecture': ['What are the limitations of this approach?', 'How would you redesign this component?'],
    'frontend': ['How would you optimize the rendering performance?', 'What accessibility considerations are there?'],
    'backend': ['How would you handle API versioning?', 'What monitoring would you add?'],
    'database': ['How would you handle a schema migration in production?', 'What are the data consistency guarantees?'],
    'authentication': ['How would you handle token revocation?', 'What are the OWASP top 10 risks here?'],
    'security': ['How would you implement a security audit?', 'What is the incident response plan?'],
    'testing': ['How would you test edge cases and error scenarios?', 'What is the code coverage target?'],
    'deployment': ['How would you handle zero-downtime deployments?', 'What is the rollback strategy?'],
    'scalability': ['What metrics would you monitor to detect scaling needs?', 'How would you implement auto-scaling?'],
  };

  const options = followUps[category] || followUps['project-overview'];
  if (!options || options.length === 0) return null;
  return options[Math.floor(Math.random() * options.length)] ?? null;
}

function getCachedQuestions(analysis) {
  const cached = [
    ...(Array.isArray(analysis.interviewQuestions) ? analysis.interviewQuestions : []),
    ...(Array.isArray(analysis.aiReport?.interviewQuestions)
      ? analysis.aiReport.interviewQuestions
      : []),
  ];
  const seen = new Set();
  const questions = [];

  for (const item of cached) {
    const parsed = interviewQuestionSchema.safeParse(item);
    if (!parsed.success) continue;

    const key = parsed.data.question.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    questions.push(parsed.data);
  }

  return questions;
}

function selectCachedQuestions(questions, category, count, repositoryFullName) {
  const filtered = category === 'project-overview'
    ? questions
    : questions.filter((question) =>
        String(question.category || '').toLowerCase().includes(category.toLowerCase())
      );
  const selected = (filtered.length > 0 ? filtered : questions).slice(0, count);

  return selected.map((question) => ({
    ...question,
    context: question.context || question.whyAsked || `Repository: ${repositoryFullName}`,
  }));
}

function hasRepositoryContext(analysis) {
  return Boolean(
    analysis.projectOverview ||
      analysis.aiReport?.overview ||
      analysis.architecture ||
      analysis.technologies?.length ||
      analysis.importantFiles?.length ||
      analysis.apiEndpoints?.length ||
      analysis.databaseModels?.length ||
      analysis.knowledgeGaps?.length ||
      analysis.attackPoints?.length
  );
}

function sendQuestionsGenerationPending(res) {
  res.set('Retry-After', '2');
  return res.status(202).json({
    error: 'Interview questions are being generated. Please wait a moment.',
    code: 'INTERVIEW_QUESTIONS_GENERATING',
    retryable: true,
  });
}

function sendProviderError(res, error) {
  if (error.code === 'RATE_LIMIT') {
    res.set('Retry-After', '300');
    return res.status(503).json({
      error: 'AI providers are temporarily rate-limited. Please try again shortly.',
      code: 'AI_PROVIDER_RATE_LIMITED',
      retryable: true,
    });
  }

  if (error.code === 'INVALID_RESPONSE') {
    return res.status(502).json({
      error: 'AI providers returned invalid interview questions. Please retry.',
      code: 'AI_RESPONSE_INVALID',
      retryable: true,
    });
  }

  if (error.code === 'NO_PROVIDER') {
    return res.status(503).json({
      error: 'Interview question generation is not configured on the server.',
      code: 'AI_PROVIDER_NOT_CONFIGURED',
      retryable: false,
    });
  }

  if (error.code === 'AUTH_ERROR' || error.code === 'CONFIG_ERROR') {
    return res.status(503).json({
      error: 'AI provider configuration needs attention.',
      code: 'AI_PROVIDER_CONFIGURATION_ERROR',
      retryable: false,
    });
  }

  if (
    error.code === 'PROVIDER_UNAVAILABLE' ||
    error.code === 'PROVIDER_ERROR' ||
    error.code === 'TIMEOUT'
  ) {
    res.set('Retry-After', '10');
    return res.status(503).json({
      error: 'AI providers are temporarily unavailable. Please try again shortly.',
      code: 'AI_PROVIDER_UNAVAILABLE',
      retryable: true,
    });
  }

  return null;
}

function isTransientDatabaseError(error) {
  return [
    'MongoNetworkError',
    'MongoNetworkTimeoutError',
    'MongoServerSelectionError',
  ].includes(error?.name);
}

async function releaseQuestionGenerationLease(analysisId, leaseId) {
  try {
    await ProjectAnalysis.updateOne(
      {
        _id: analysisId,
        'interviewQuestionsGeneration.leaseId': leaseId,
      },
      {
        $set: {
          'interviewQuestionsGeneration.leaseId': '',
          'interviewQuestionsGeneration.leaseUntil': null,
        },
      }
    );
  } catch (error) {
    console.error('[getQuestions] Failed to release generation lease:', {
      name: error?.name || 'Error',
      code: error?.code || 'UNKNOWN',
    });
  }
}

export const getQuestions = async (req, res, next) => {
  let generationLeaseId = '';
  let analysisId = null;

  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error: 'Interview data is temporarily unavailable.',
        code: 'DATABASE_UNAVAILABLE',
        retryable: true,
      });
    }

    const user = req.user;
    if (!user._id) {
      return res.status(401).json({ error: 'Invalid session' });
    }

    const { repository } = await requireOwnedRepository(user, req.params.id);
    const analysis = await ProjectAnalysis.findOne({
      repositoryId: repository._id,
    })
      .sort({ createdAt: -1 })
      .lean();

    if (!analysis) {
      return res.status(409).json({
        error: 'Analyze this repository before starting interview defense.',
        code: 'ANALYSIS_REQUIRED',
        retryable: false,
      });
    }

    if (analysis.analysisStatus !== 'completed') {
      if (['pending', 'queued', 'processing'].includes(analysis.analysisStatus)) {
        return res.status(202).json({
          error: 'Repository analysis is still in progress.',
          code: 'ANALYSIS_IN_PROGRESS',
          retryable: true,
          progress: analysis.progress,
        });
      }

      return res.status(409).json({
        error: 'The latest repository analysis did not complete. Retry the analysis before starting interview defense.',
        code: 'ANALYSIS_NOT_COMPLETED',
        retryable: false,
      });
    }

    if (user.accessToken) {
      try {
        const details = await GitHubService.getRepositoryDetails(
          String(user.accessToken),
          repository.fullName
        );
        if (
          details.commitSha &&
          analysis.commitSha &&
          details.commitSha !== analysis.commitSha
        ) {
          return res.status(409).json({
            error: 'The repository has changed. Run a fresh analysis first.',
            code: 'ANALYSIS_STALE',
            retryable: false,
          });
        }
      } catch (detailsError) {
        console.error('[getQuestions] Failed to verify repository commit:', {
          code: detailsError?.status || detailsError?.code || 'UNKNOWN',
        });
      }
    }

    const category = String(req.body?.category || 'project-overview').trim().toLowerCase();
    const count = Math.min(Math.max(Number(req.body?.count) || 5, 1), 15);
    const cached = getCachedQuestions(analysis);
    if (cached.length > 0) {
      return res.json({
        questions: selectCachedQuestions(cached, category, count, repository.fullName),
        cached: true,
      });
    }

    if (!hasRepositoryContext(analysis)) {
      return res.status(422).json({
        error: 'The completed analysis does not contain enough repository evidence to generate interview questions.',
        code: 'ANALYSIS_CONTEXT_UNAVAILABLE',
        retryable: false,
      });
    }

    const ai = getAIService();
    if (ai.getConfiguredProviders().length === 0) {
      return res.status(503).json({
        error: 'No AI provider is configured for interview question generation.',
        code: 'AI_PROVIDER_NOT_CONFIGURED',
        retryable: false,
      });
    }

    if (!ai.isAvailable()) {
      res.set('Retry-After', '10');
      return res.status(503).json({
        error: 'Configured AI providers are temporarily unavailable.',
        code: 'AI_PROVIDER_UNAVAILABLE',
        retryable: true,
      });
    }

    const now = new Date();
    generationLeaseId = randomUUID();
    analysisId = analysis._id;
    const claimFilter = {
      _id: analysis._id,
      analysisStatus: 'completed',
      $or: [
        { 'interviewQuestionsGeneration.leaseUntil': { $exists: false } },
        { 'interviewQuestionsGeneration.leaseUntil': null },
        { 'interviewQuestionsGeneration.leaseUntil': { $lte: now } },
      ],
      interviewQuestions: Array.isArray(analysis.interviewQuestions)
        ? analysis.interviewQuestions
        : { $exists: false },
    };
    const claimed = await ProjectAnalysis.findOneAndUpdate(
      claimFilter,
      {
        $set: {
          'interviewQuestionsGeneration.leaseId': generationLeaseId,
          'interviewQuestionsGeneration.leaseUntil': new Date(
            now.getTime() + QUESTION_GENERATION_LEASE_MS
          ),
        },
      },
      { new: true }
    );

    if (!claimed) {
      const current = await ProjectAnalysis.findById(analysis._id).lean();
      const currentQuestions = current ? getCachedQuestions(current) : [];
      if (currentQuestions.length > 0) {
        return res.json({
          questions: selectCachedQuestions(currentQuestions, category, count, repository.fullName),
          cached: true,
        });
      }

      const leaseUntil = current?.interviewQuestionsGeneration?.leaseUntil;
      if (leaseUntil && new Date(leaseUntil).getTime() > Date.now()) {
        return sendQuestionsGenerationPending(res);
      }

      return res.status(409).json({
        error: 'Repository analysis changed while interview questions were being prepared. Retry the request.',
        code: 'ANALYSIS_CHANGED',
        retryable: true,
      });
    }

    let stage = 'quota';
    try {
      await consumeAiQuota(user);
      stage = 'generation';

      const questions = await ai.generateInterviewQuestions(
        Array.isArray(analysis.technologies) ? analysis.technologies : [],
        typeof analysis.architecture === 'string' ? analysis.architecture : '',
        category,
        count,
        {
          repositoryFullName: repository.fullName,
          overview: analysis.projectOverview || analysis.aiReport?.overview || '',
          importantFiles: Array.isArray(analysis.importantFiles) ? analysis.importantFiles : [],
          apiEndpoints: Array.isArray(analysis.apiEndpoints) ? analysis.apiEndpoints : [],
          databaseModels: Array.isArray(analysis.databaseModels) ? analysis.databaseModels : [],
          dependencies: Array.isArray(analysis.dependencies) ? analysis.dependencies : [],
          knowledgeGaps: Array.isArray(analysis.knowledgeGaps) ? analysis.knowledgeGaps : [],
          attackPoints: Array.isArray(analysis.attackPoints) ? analysis.attackPoints : [],
        }
      );
      const validatedQuestions = interviewQuestionsSchema.safeParse(questions);
      if (!validatedQuestions.success) {
        return res.status(502).json({
          error: 'AI providers returned invalid interview questions. Please retry.',
          code: 'AI_RESPONSE_INVALID',
          retryable: true,
        });
      }

      const generated = validatedQuestions.data.map((question) => ({
        ...question,
        context:
          question.context ||
          `Repository: ${repository.fullName} | Technologies: ${
            Array.isArray(analysis.technologies) ? analysis.technologies.join(', ') : ''
          }`,
      }));
      const merged = [];
      const seen = new Set();
      for (const question of [...generated, ...cached]) {
        const key = question.question.trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        merged.push(question);
      }
      const validatedMerged = interviewQuestionsSchema.safeParse(merged.slice(0, 50));
      if (!validatedMerged.success) {
        return res.status(502).json({
          error: 'AI providers returned invalid interview questions. Please retry.',
          code: 'AI_RESPONSE_INVALID',
          retryable: true,
        });
      }

      const update = {
        $set: {
          interviewQuestions: validatedMerged.data,
          'interviewQuestionsGeneration.leaseId': '',
          'interviewQuestionsGeneration.leaseUntil': null,
        },
      };
      if (analysis.aiReport && typeof analysis.aiReport === 'object' && !Array.isArray(analysis.aiReport)) {
        update.$set['aiReport.interviewQuestions'] = validatedMerged.data;
      }

      stage = 'persistence';
      const persisted = await ProjectAnalysis.findOneAndUpdate(
        {
          _id: analysis._id,
          analysisStatus: 'completed',
          'interviewQuestionsGeneration.leaseId': generationLeaseId,
        },
        update,
        { new: true }
      );

      if (!persisted) {
        const current = await ProjectAnalysis.findById(analysis._id).lean();
        const currentQuestions = current ? getCachedQuestions(current) : [];
        if (currentQuestions.length > 0) {
          return res.json({
            questions: selectCachedQuestions(currentQuestions, category, count, repository.fullName),
            cached: true,
          });
        }
        return res.status(409).json({
          error: 'The interview question generation lease expired. Retry the request.',
          code: 'QUESTION_GENERATION_LEASE_EXPIRED',
          retryable: true,
        });
      }

      return res.json({
        questions: selectCachedQuestions(
          validatedMerged.data,
          category,
          count,
          repository.fullName
        ),
        cached: false,
      });
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 429) {
        return res.status(429).json({
          error: error.message,
          code: 'AI_DAILY_QUOTA_EXCEEDED',
          retryable: false,
        });
      }

      if (error instanceof AIError) {
        const providerResponse = sendProviderError(res, error);
        if (providerResponse) return providerResponse;
      }

      if (stage === 'quota' && isTransientDatabaseError(error)) {
        res.set('Retry-After', '10');
        return res.status(503).json({
          error: 'AI usage could not be verified because storage is temporarily unavailable.',
          code: 'AI_QUOTA_STORAGE_UNAVAILABLE',
          retryable: true,
        });
      }

      if (stage === 'persistence') {
        const unavailable = isTransientDatabaseError(error);
        console.error('[getQuestions] Failed to persist generated questions:', {
          name: error?.name || 'Error',
          code: error?.code || 'UNKNOWN',
        });
        return res.status(unavailable ? 503 : 500).json({
          error: unavailable
            ? 'Generated questions could not be saved because storage is temporarily unavailable.'
            : 'Generated questions could not be saved.',
          code: unavailable ? 'QUESTION_STORAGE_UNAVAILABLE' : 'QUESTION_PERSISTENCE_FAILED',
          retryable: unavailable,
        });
      }

      return next(error);
    } finally {
      if (generationLeaseId && analysisId) {
        await releaseQuestionGenerationLease(analysisId, generationLeaseId);
      }
    }
  } catch (error) {
    if (isTransientDatabaseError(error)) {
      res.set('Retry-After', '10');
      return res.status(503).json({
        error: 'Interview data storage is temporarily unavailable.',
        code: 'DATABASE_UNAVAILABLE',
        retryable: true,
      });
    }
    next(error);
  }
};

export const evaluateResponse = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { question, answer, category, technologies } = req.body;
    if (!question || !answer) {
      return res.status(400).json({ error: 'Question and answer are required' });
    }

    await requireOwnedRepository(req.user, req.params.id);

    const ai = getAIService();
    let evaluation = null;

    if (ai.isAvailable()) {
      evaluation = await ai.evaluateAnswer(
        String(question),
        String(answer),
        Array.isArray(technologies) ? technologies : [],
        String(category || 'project-overview')
      );
    }

    if (!evaluation) {
      evaluation = evaluateAnswer(
        String(question),
        String(answer),
        String(category || 'project-overview')
      );
    }

    res.json(evaluation);
  } catch (error) {
    next(error);
  }
};
