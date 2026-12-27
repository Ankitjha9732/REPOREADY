import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import AiUsage from '../src/models/AiUsage.js';
import ProjectAnalysis from '../src/models/ProjectAnalysis.js';
import Repository from '../src/models/Repository.js';
import { getQuestions } from '../src/controllers/interviewController.js';
import { AIError } from '../src/services/ai/types.js';
import { getAIService } from '../src/services/ai/aiService.js';
import { GitHubService } from '../src/services/githubService.js';

const question = {
  question: 'How does the React application load repository data?',
  category: 'project-overview',
  difficulty: 2,
  context: 'The application calls its repository API from the dashboard.',
  relevantFiles: ['frontend/src/pages/Dashboard.jsx'],
};

function createHarness({
  status = 'completed',
  questions = [],
  reportQuestions = [],
  providers,
  analysisExists = true,
} = {}) {
  const previousReadyState = mongoose.connection.readyState;
  const originals = {
    repositoryFindOne: Repository.findOne,
    analysisFindOne: ProjectAnalysis.findOne,
    analysisFindOneAndUpdate: ProjectAnalysis.findOneAndUpdate,
    analysisFindById: ProjectAnalysis.findById,
    analysisUpdateOne: ProjectAnalysis.updateOne,
    aiUsageFindOneAndUpdate: AiUsage.findOneAndUpdate,
    aiUsageUpdateOne: AiUsage.updateOne,
    getRepositoryDetails: GitHubService.getRepositoryDetails,
  };
  const ai = getAIService();
  const previousAi = {
    providers: ai.providers,
    providerErrors: ai.providerErrors,
    providerCooldownUntil: ai.providerCooldownUntil,
  };
  const repositoryId = new mongoose.Types.ObjectId();
  const analysis = {
    _id: new mongoose.Types.ObjectId(),
    repositoryId,
    analysisStatus: status,
    createdAt: new Date(),
    commitSha: '',
    projectOverview: 'A project dashboard that loads repository data.',
    technologies: ['React'],
    architecture: 'A React frontend with repository API calls.',
    importantFiles: [{ path: 'frontend/src/pages/Dashboard.jsx' }],
    apiEndpoints: [],
    databaseModels: [],
    dependencies: ['react'],
    knowledgeGaps: [],
    attackPoints: [],
    interviewQuestions: questions,
    aiReport: { overview: 'A project dashboard.', interviewQuestions: reportQuestions },
    interviewQuestionsGeneration: { leaseId: '', leaseUntil: null },
    progress: { currentStage: 'analyzing', percent: 45 },
  };
  const userId = new mongoose.Types.ObjectId();
  const repository = { _id: repositoryId, fullName: 'owner/repo', name: 'repo' };
  let generateCalls = 0;
  let quotaCalls = 0;
  let claimCount = 0;
  const prompts = [];

  const defaultProvider = {
    name: 'mock',
    isAvailable: () => true,
    generateStructured: async (prompt) => {
      generateCalls += 1;
      prompts.push(prompt);
      return [question];
    },
  };

  mongoose.connection.readyState = 1;
  Repository.findOne = async () => repository;
  ProjectAnalysis.findOne = () => ({
    sort() {
      return {
        lean: async () => analysisExists ? analysis : null,
      };
    },
  });
  ProjectAnalysis.findById = () => ({ lean: async () => analysis });
  ProjectAnalysis.findOneAndUpdate = async (filter, update) => {
    if (filter['interviewQuestionsGeneration.leaseId']) {
      if (analysis.interviewQuestionsGeneration.leaseId !== filter['interviewQuestionsGeneration.leaseId']) {
        return null;
      }
      for (const [path, value] of Object.entries(update.$set)) {
        if (path === 'interviewQuestions') analysis.interviewQuestions = value;
        if (path === 'aiReport.interviewQuestions') {
          analysis.aiReport.interviewQuestions = value;
        }
        if (path === 'interviewQuestionsGeneration.leaseId') {
          analysis.interviewQuestionsGeneration.leaseId = value;
        }
        if (path === 'interviewQuestionsGeneration.leaseUntil') {
          analysis.interviewQuestionsGeneration.leaseUntil = value;
        }
      }
      return analysis;
    }

    claimCount += 1;
    const leaseUntil = analysis.interviewQuestionsGeneration.leaseUntil;
    if (leaseUntil && leaseUntil > new Date()) return null;
    if (JSON.stringify(analysis.interviewQuestions) !== JSON.stringify(filter.interviewQuestions)) {
      return null;
    }
    analysis.interviewQuestionsGeneration.leaseId =
      update.$set['interviewQuestionsGeneration.leaseId'];
    analysis.interviewQuestionsGeneration.leaseUntil =
      update.$set['interviewQuestionsGeneration.leaseUntil'];
    return analysis;
  };
  ProjectAnalysis.updateOne = async (filter, update) => {
    if (analysis.interviewQuestionsGeneration.leaseId === filter['interviewQuestionsGeneration.leaseId']) {
      analysis.interviewQuestionsGeneration.leaseId =
        update.$set['interviewQuestionsGeneration.leaseId'];
      analysis.interviewQuestionsGeneration.leaseUntil =
        update.$set['interviewQuestionsGeneration.leaseUntil'];
    }
    return { modifiedCount: 1 };
  };
  AiUsage.findOneAndUpdate = async () => {
    quotaCalls += 1;
    return { _id: new mongoose.Types.ObjectId(), count: 1 };
  };
  AiUsage.updateOne = async () => ({ modifiedCount: 1 });
  GitHubService.getRepositoryDetails = async () => ({ commitSha: '' });
  ai.providers = providers ?? [defaultProvider];
  ai.providerErrors = new Map();
  ai.providerCooldownUntil = new Map();

  const invoke = async () => {
    const response = {
      statusCode: 200,
      headers: {},
      status(code) {
        this.statusCode = code;
        return this;
      },
      set(name, value) {
        this.headers[name] = value;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    };
    const errors = [];
    await getQuestions(
      {
        params: { id: repositoryId.toString() },
        body: { category: 'project-overview', count: 10 },
        user: { _id: userId },
      },
      response,
      (error) => errors.push(error)
    );
    return { response, errors };
  };

  const restore = () => {
    mongoose.connection.readyState = previousReadyState;
    Repository.findOne = originals.repositoryFindOne;
    ProjectAnalysis.findOne = originals.analysisFindOne;
    ProjectAnalysis.findOneAndUpdate = originals.analysisFindOneAndUpdate;
    ProjectAnalysis.findById = originals.analysisFindById;
    ProjectAnalysis.updateOne = originals.analysisUpdateOne;
    AiUsage.findOneAndUpdate = originals.aiUsageFindOneAndUpdate;
    AiUsage.updateOne = originals.aiUsageUpdateOne;
    GitHubService.getRepositoryDetails = originals.getRepositoryDetails;
    ai.providers = previousAi.providers;
    ai.providerErrors = previousAi.providerErrors;
    ai.providerCooldownUntil = previousAi.providerCooldownUntil;
  };

  return {
    analysis,
    ai,
    claimCount: () => claimCount,
    generateCalls: () => generateCalls,
    quotaCalls: () => quotaCalls,
    prompts,
    invoke,
    restore,
  };
}

async function withHarness(options, run) {
  const harness = createHarness(options);
  try {
    await run(harness);
  } finally {
    harness.restore();
  }
}

test('cached interview questions are returned without calling an AI provider or quota', async () => {
  await withHarness({ questions: [question], providers: [] }, async ({ invoke, generateCalls, quotaCalls }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.cached, true);
    assert.equal(response.body.questions[0].question, question.question);
    assert.equal(generateCalls(), 0);
    assert.equal(quotaCalls(), 0);
  });
});
test('missing questions are generated from analysis context and persisted for refresh', async () => {
  await withHarness({}, async ({ analysis, invoke, generateCalls, quotaCalls, prompts }) => {
    const first = await invoke();
    assert.deepEqual(first.errors, []);
    assert.equal(first.response.statusCode, 200);
    assert.equal(first.response.body.cached, false);
    assert.equal(analysis.interviewQuestions[0].question, question.question);
    assert.equal(analysis.aiReport.interviewQuestions[0].question, question.question);
    assert.equal(generateCalls(), 1);
    assert.equal(quotaCalls(), 1);
    assert.match(prompts[0], /owner\/repo/);
    assert.match(prompts[0], /frontend\/src\/pages\/Dashboard\.jsx/);

    const refreshed = await invoke();
    assert.deepEqual(refreshed.errors, []);
    assert.equal(refreshed.response.body.cached, true);
    assert.equal(generateCalls(), 1);
    assert.equal(quotaCalls(), 1);
  });
});

test('in-progress analysis is reported as retryable without generating questions', async () => {
  await withHarness({ status: 'processing' }, async ({ invoke, generateCalls }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 202);
    assert.equal(response.body.code, 'ANALYSIS_IN_PROGRESS');
    assert.equal(response.body.retryable, true);
    assert.equal(generateCalls(), 0);
  });
});

test('missing analysis returns a conflict rather than an AI-provider error', async () => {
  await withHarness({ analysisExists: false }, async ({ invoke, generateCalls }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 409);
    assert.equal(response.body.code, 'ANALYSIS_REQUIRED');
    assert.equal(generateCalls(), 0);
  });
});

test('transient analysis query failures return a retryable database error', async () => {
  await withHarness({}, async ({ invoke }) => {
    ProjectAnalysis.findOne = () => {
      const error = new Error('private database details');
      error.name = 'MongoServerSelectionError';
      throw error;
    };
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.code, 'DATABASE_UNAVAILABLE');
    assert.equal(response.body.retryable, true);
    assert.doesNotMatch(JSON.stringify(response.body), /private database details/);
  });
});

test('provider rate limits return a retryable provider-specific response', async () => {
  const provider = {
    name: 'mock-rate-limited',
    isAvailable: () => true,
    generateStructured: async () => {
      throw new AIError('private provider details', 'RATE_LIMIT', 'mock-rate-limited', true);
    },
  };
  await withHarness({ providers: [provider] }, async ({ invoke }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.code, 'AI_PROVIDER_RATE_LIMITED');
    assert.equal(response.body.retryable, true);
    assert.doesNotMatch(JSON.stringify(response.body), /private provider details/);
  });
});

test('a rate-limited provider falls back to the next configured provider', async () => {
  let fallbackCalls = 0;
  const providers = [
    {
      name: 'mock-rate-limited',
      isAvailable: () => true,
      generateStructured: async () => {
        throw new AIError('private provider details', 'RATE_LIMIT', 'mock-rate-limited', true);
      },
    },
    {
      name: 'mock-healthy',
      isAvailable: () => true,
      generateStructured: async () => {
        fallbackCalls += 1;
        return [question];
      },
    },
  ];
  await withHarness({ providers }, async ({ invoke }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.questions[0].question, question.question);
    assert.equal(fallbackCalls, 1);
  });
});

test('permanent provider authentication errors are not retried', async () => {
  let calls = 0;
  const provider = {
    name: 'mock-auth-failed',
    isAvailable: () => true,
    generateStructured: async () => {
      calls += 1;
      throw new AIError('private provider details', 'AUTH_ERROR', 'mock-auth-failed', false);
    },
  };
  await withHarness({ providers: [provider] }, async ({ invoke }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.code, 'AI_PROVIDER_CONFIGURATION_ERROR');
    assert.equal(response.body.retryable, false);
    assert.equal(calls, 1);
    assert.doesNotMatch(JSON.stringify(response.body), /private provider details/);
  });
});

test('missing provider configuration is reported as a non-retryable configuration error', async () => {
  await withHarness({ providers: [] }, async ({ invoke, claimCount }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.code, 'AI_PROVIDER_NOT_CONFIGURED');
    assert.equal(response.body.retryable, false);
    assert.equal(claimCount(), 0);
  });
});

test('configured but unavailable providers return a retryable service response', async () => {
  const provider = {
    name: 'mock-cooling-down',
    isAvailable: () => false,
    generateStructured: async () => {
      assert.fail('cooling-down provider must not be called');
    },
  };
  await withHarness({ providers: [provider] }, async ({ invoke, claimCount }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.code, 'AI_PROVIDER_UNAVAILABLE');
    assert.equal(response.body.retryable, true);
    assert.equal(claimCount(), 0);
  });
});

test('invalid cached question shapes are ignored and regenerated from analysis', async () => {
  await withHarness({ questions: [null, { question: 42 }] }, async ({ analysis, invoke }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.cached, false);
    assert.equal(analysis.interviewQuestions[0].question, question.question);
  });
});

test('completed analysis without repository evidence does not generate questions', async () => {
  await withHarness({}, async ({ analysis, invoke, generateCalls }) => {
    analysis.projectOverview = '';
    analysis.aiReport.overview = '';
    analysis.architecture = '';
    analysis.technologies = [];
    analysis.importantFiles = [];
    analysis.apiEndpoints = [];
    analysis.databaseModels = [];
    analysis.knowledgeGaps = [];
    analysis.attackPoints = [];

    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 422);
    assert.equal(response.body.code, 'ANALYSIS_CONTEXT_UNAVAILABLE');
    assert.equal(generateCalls(), 0);
  });
});

test('malformed provider responses fail over and return a validated result', async () => {
  let fallbackCalls = 0;
  const providers = [
    {
      name: 'mock-malformed',
      isAvailable: () => true,
      generateStructured: async () => [{ question: 15 }],
    },
    {
      name: 'mock-fallback',
      isAvailable: () => true,
      generateStructured: async () => {
        fallbackCalls += 1;
        return [question];
      },
    },
  ];
  await withHarness({ providers }, async ({ invoke }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.questions[0].question, question.question);
    assert.equal(fallbackCalls, 1);
  });
});

test('unexpectedly malformed generated questions are not persisted', async () => {
  const provider = {
    name: 'mock-invalid',
    isAvailable: () => true,
    generateStructured: async () => [{ question: 5 }],
  };
  await withHarness({ providers: [provider] }, async ({ analysis, invoke }) => {
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 502);
    assert.equal(response.body.code, 'AI_RESPONSE_INVALID');
    assert.deepEqual(analysis.interviewQuestions, []);
  });
});

test('persistence errors return a safe storage error and release the generation lease', async () => {
  await withHarness({}, async ({ analysis, invoke }) => {
    const original = ProjectAnalysis.findOneAndUpdate;
    ProjectAnalysis.findOneAndUpdate = async (filter, update, options) => {
      if (filter['interviewQuestionsGeneration.leaseId']) {
        throw new Error('private database details');
      }
      return original(filter, update, options);
    };
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 500);
    assert.equal(response.body.code, 'QUESTION_PERSISTENCE_FAILED');
    assert.doesNotMatch(JSON.stringify(response.body), /private database details/);
    assert.equal(analysis.interviewQuestionsGeneration.leaseId, '');
  });
});

test('transient persistence failures are reported as retryable storage outages', async () => {
  await withHarness({}, async ({ invoke }) => {
    const original = ProjectAnalysis.findOneAndUpdate;
    ProjectAnalysis.findOneAndUpdate = async (filter, update, options) => {
      if (filter['interviewQuestionsGeneration.leaseId']) {
        const error = new Error('private database details');
        error.name = 'MongoNetworkError';
        throw error;
      }
      return original(filter, update, options);
    };
    const { response, errors } = await invoke();
    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.code, 'QUESTION_STORAGE_UNAVAILABLE');
    assert.equal(response.body.retryable, true);
  });
});

test('simultaneous question requests share one generation lease', async () => {
  let resolveResponse;
  const provider = {
    name: 'mock-slow',
    isAvailable: () => true,
    generateStructured: async () =>
      new Promise((resolve) => {
        resolveResponse = resolve;
      }),
  };
  let generationCalls = 0;
  const trackedProvider = {
    ...provider,
    generateStructured: async () => {
      generationCalls += 1;
      return provider.generateStructured();
    },
  };
  await withHarness({ providers: [trackedProvider] }, async ({ invoke, quotaCalls }) => {
    const firstRequest = invoke();
    while (!resolveResponse) await new Promise((resolve) => setTimeout(resolve, 0));
    const second = await invoke();
    assert.equal(second.response.statusCode, 202, JSON.stringify(second.response.body));
    assert.equal(second.response.body.code, 'INTERVIEW_QUESTIONS_GENERATING');
    assert.equal(generationCalls, 1);
    assert.equal(quotaCalls(), 1);

    resolveResponse([question]);
    const first = await firstRequest;
    assert.equal(first.response.statusCode, 200);
    assert.equal(generationCalls, 1);
  });
});
