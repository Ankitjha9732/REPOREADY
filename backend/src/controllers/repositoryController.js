import mongoose from 'mongoose';
import Repository from '../models/Repository.js';
import ProjectAnalysis from '../models/ProjectAnalysis.js';
import { GitHubService } from '../services/githubService.js';
import { AnalysisService } from '../services/analysisService.js';
import {
  findOwnedRepository,
  parseRepoId,
  toUserId,
} from '../utils/ownership.js';
import {
  acquireAnalysisLock,
  releaseAnalysisLock,
} from '../utils/analysisLock.js';
import {
  ANALYSIS_VERSION,
  claimAndRunJob,
} from '../services/analysisWorker.js';

const STALE_PROCESSING_MS = 15 * 60 * 1000;

function isStaleProcessing(analysis, now = Date.now()) {
  if (!analysis || analysis.analysisStatus !== 'processing') return false;
  const timestamp = analysis.updatedAt || analysis.createdAt;
  if (!timestamp) return false;
  return now - new Date(timestamp).getTime() > STALE_PROCESSING_MS;
}

function toPlainRepository(repository) {
  if (repository && typeof repository.toObject === 'function') {
    return repository.toObject({ virtuals: true });
  }
  return { ...repository };
}

async function analysisStatusesFor(repositoryIds) {
  if (repositoryIds.length === 0) return new Map();

  const latest = await ProjectAnalysis.aggregate([
    { $match: { repositoryId: { $in: repositoryIds } } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: '$repositoryId',
        analysisStatus: { $first: '$analysisStatus' },
        updatedAt: { $first: '$updatedAt' },
        createdAt: { $first: '$createdAt' },
      },
    },
  ]);

  const statuses = new Map();
  const now = Date.now();
  for (const item of latest) {
    let status = item.analysisStatus || 'pending';
    const timestamp = item.updatedAt || item.createdAt;
    if (
      status === 'processing' &&
      timestamp &&
      now - new Date(timestamp).getTime() > STALE_PROCESSING_MS
    ) {
      status = 'failed';
    }
    statuses.set(String(item._id), status);
  }
  return statuses;
}

async function withAnalysisStatus(repositories) {
  const plain = repositories.map(toPlainRepository);

  if (mongoose.connection.readyState !== 1) {
    return plain.map((repository) => ({ ...repository, analysisStatus: 'unknown' }));
  }

  try {
    const ids = plain.map((repository) => repository._id).filter(Boolean);
    const statuses = await analysisStatusesFor(ids);
    return plain.map((repository) => ({
      ...repository,
      analysisStatus: repository._id
        ? statuses.get(String(repository._id)) ?? 'not_analyzed'
        : 'unknown',
    }));
  } catch (err) {
    console.error(
      `[listRepositories] Failed to load analysis statuses (${err?.name || 'Error'})`
    );
    return plain.map((repository) => ({ ...repository, analysisStatus: 'unknown' }));
  }
}

export const listRepositories = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const user = req.user;
    const userIdRaw = user._id;
    const accessTokenRaw = user.accessToken;
    if (!userIdRaw || !accessTokenRaw) {
      return res.status(401).json({ error: 'Invalid user session' });
    }

    const accessToken = String(accessTokenRaw);
    const isConnected = mongoose.connection.readyState === 1;

    if (isConnected) {
      const userId = new mongoose.Types.ObjectId(String(userIdRaw));
      const ONE_HOUR = 60 * 60 * 1000;
      const now = Date.now();

      const cachedRepositories = await Repository.find({
        userId,
        cachedAt: { $gte: new Date(now - ONE_HOUR) },
      }).sort({ updatedAt: -1 });

      if (cachedRepositories.length > 0) {
        return res.json(await withAnalysisStatus(cachedRepositories));
      }

      const gitHubRepos = await GitHubService.getRepositories(accessToken);

      const repoPromises = gitHubRepos.map(async (repo) => {
        const githubRepoId = Number(repo.id);
        const existing = await Repository.findOne({ githubRepoId, userId });
        if (existing) {
          existing.name = repo.name;
          existing.fullName = repo.full_name;
          existing.description = repo.description || null;
          existing.language = repo.language || null;
          existing.stars = Number(repo.stargazers_count);
          existing.visibility = repo.private ? 'private' : 'public';
          existing.updatedAt = new Date(repo.updated_at);
          existing.createdAt = new Date(repo.created_at);
          existing.cachedAt = new Date();
          return existing.save();
        }
        const newRepo = new Repository({
          userId,
          githubRepoId,
          name: repo.name,
          fullName: repo.full_name,
          description: repo.description || null,
          language: repo.language || null,
          stars: repo.stargazers_count,
          visibility: repo.private ? 'private' : 'public',
          updatedAt: new Date(repo.updated_at),
          createdAt: new Date(repo.created_at),
          cachedAt: new Date(),
        });
        return newRepo.save();
      });

      await Promise.all(repoPromises);

      const updatedCachedRepositories = await Repository.find({
        userId,
        cachedAt: { $gte: new Date(now - ONE_HOUR) },
      }).sort({ updatedAt: -1 });

      return res.json(await withAnalysisStatus(updatedCachedRepositories));
    }

    const gitHubRepos = await GitHubService.getRepositories(accessToken);

    const repos = gitHubRepos.map((repo) => ({
      id: String(repo.id),
      githubRepoId: Number(repo.id),
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description ?? null,
      language: repo.language ?? null,
      stars: repo.stargazers_count,
      visibility: repo.private ? 'private' : 'public',
      updatedAt: repo.updated_at,
      createdAt: repo.created_at,
    }));

    return res.json(await withAnalysisStatus(repos));
  } catch (error) {
    next(error);
  }
};

const analyzeRepositoryInternal = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const user = req.user;
    const userIdRaw = user._id;
    const accessTokenRaw = user.accessToken;
    if (!userIdRaw || !accessTokenRaw) {
      return res.status(401).json({ error: 'Invalid user session' });
    }

    const accessToken = String(accessTokenRaw);
    const isConnected = mongoose.connection.readyState === 1;

    const repoId = req.params.id;

    let repository = null;
    let parsed = null;

    if (isConnected) {
      const owned = await findOwnedRepository(user, repoId);
      parsed = owned.parsed;
      if (owned.repository) {
        repository = {
          _id: owned.repository._id,
          fullName: owned.repository.fullName,
          name: owned.repository.name,
        };
        if (parsed.kind === 'githubId') {
          req.params.id = owned.repository._id.toString();
        }
      }
    } else {
      parsed = parseRepoId(String(repoId));
    }

    if (!repository) {
      // A repository that is not cached can still be analyzed directly by its
      // numeric GitHub id — but only through this user's own access token.
      if (!parsed || parsed.kind !== 'githubId') {
        return res.status(404).json({ error: 'Repository not found or access denied' });
      }
      try {
        const gh = await GitHubService.getRepository(accessToken, parsed.value);
        repository = {
          _id: new mongoose.Types.ObjectId(),
          fullName: gh.fullName,
          name: gh.name,
        };
      } catch (ghErr) {
        console.error('[analyzeRepository] GitHub repo lookup failed:', ghErr);
        return res.status(404).json({ error: 'Repository not found or access denied' });
      }
    }

    if (!isConnected) {
      return res.status(503).json({
        error: 'MongoDB connection is required to start analysis',
        code: 'DATABASE_UNAVAILABLE',
      });
    }

    let commitSha = '';
    let githubRepoId = null;
    let repositoryOwner = '';
    if (isConnected) {
      try {
        const details = await GitHubService.getRepositoryDetails(accessToken, repository.fullName);
        commitSha = details.commitSha || '';
        githubRepoId = details.githubRepoId;
        repositoryOwner = details.owner;
        repository.name = details.name || repository.name;
      } catch (detailsError) {
        console.error('[analyzeRepository] Failed to resolve repository commit:', {
          repository: repository.fullName,
          code: detailsError?.status || detailsError?.code || 'UNKNOWN',
        });
        throw detailsError;
      }
    }
    if (!commitSha) {
      return res.status(503).json({
        error: 'Could not determine the current repository commit. Try again shortly.',
        code: 'REPOSITORY_VERSION_UNAVAILABLE',
      });
    }

    const jobFilter = {
      userId: toUserId(user),
      repositoryId: repository._id,
      commitSha,
      analysisVersion: ANALYSIS_VERSION,
    };

    const completed = commitSha
      ? await ProjectAnalysis.findOne({ ...jobFilter, analysisStatus: 'completed' })
      : await ProjectAnalysis.findOne({
          repositoryId: repository._id,
          analysisStatus: 'completed',
          analysisVersion: ANALYSIS_VERSION,
        }).sort({ completedAt: -1, createdAt: -1 });

    if (completed && commitSha && completed.commitSha === commitSha) {
      return res.status(200).json({
        id: completed._id,
        repositoryId: repository._id,
        status: 'completed',
        analysisStatus: 'completed',
        cached: true,
        analysis: completed,
      });
    }

    const existing = await ProjectAnalysis.findOne({
      ...jobFilter,
      analysisStatus: { $in: ['queued', 'processing', 'retryable'] },
    }).sort({ createdAt: -1 });

    if (existing) {
      const status = existing.analysisStatus;
      if (
        status === 'queued' ||
        status === 'retryable' ||
        (status === 'processing' &&
          existing.leaseUntil &&
          existing.leaseUntil.getTime() > Date.now())
      ) {
        if (status === 'retryable') {
          await ProjectAnalysis.updateOne(
            { _id: existing._id, analysisStatus: 'retryable' },
            {
              $set: {
                analysisStatus: 'queued',
                workerId: '',
                leaseUntil: null,
                'progress.currentStage': 'queued',
                'progress.percent': 5,
                'progress.stages': { queued: 'completed' },
                error: { code: '', message: '' },
              },
              $inc: { generation: 1 },
            }
          );
        }
        setImmediate(() => { void claimAndRunJob(existing._id); });
        return res.status(202).json({
          id: existing._id,
          repositoryId: repository._id,
          status: 'processing',
          analysisStatus: 'processing',
          progress: existing.progress,
          cached: false,
          message: 'Analysis is queued or already in progress.',
        });
      }

      await ProjectAnalysis.updateOne(
        { _id: existing._id, analysisStatus: 'processing' },
        {
          $set: {
            analysisStatus: 'retryable',
            'progress.currentStage': 'failed',
            leaseUntil: null,
            error: {
              code: 'ANALYSIS_INTERRUPTED',
              message: 'The previous worker did not renew its job lease.',
            },
          },
        }
      );
    }

    let analysis;
    try {
      analysis = await ProjectAnalysis.findOneAndUpdate(
        jobFilter,
        {
          $setOnInsert: {
            githubRepoId,
            repositoryOwner,
            repositoryName: repository.name,
            repositoryFullName: repository.fullName,
            githubRepoId: latestAnalysis.githubRepoId,
            repositoryOwner: latestAnalysis.repositoryOwner,
            commitSha: latestAnalysis.commitSha,
            analyzedCommitSha: latestAnalysis.commitSha,
            currentCommitSha,
            analysisVersion: latestAnalysis.analysisVersion,
            commitSha,
            analysisVersion: ANALYSIS_VERSION,
            analysisStatus: 'queued',
            progress: {
              currentStage: 'queued',
              percent: 5,
              stages: { queued: 'completed' },
            },
            startedAt: null,
            completedAt: null,
            workerId: '',
            leaseUntil: null,
            generation: 1,
            error: { code: '', message: '' },
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    } catch (createError) {
      if (createError?.code === 11000) {
        analysis = await ProjectAnalysis.findOne(jobFilter);
      } else {
        throw createError;
      }
    }

    if (!analysis) {
      return res.status(503).json({
        error: 'Unable to create analysis job',
        code: 'DATABASE_UNAVAILABLE',
      });
    }

    setImmediate(() => { void claimAndRunJob(analysis._id); });

    return res.status(202).json({
      id: analysis._id,
      repositoryId: repository._id,
      status: 'processing',
      analysisStatus: 'processing',
      progress: analysis.progress,
      commitSha,
      analysisVersion: ANALYSIS_VERSION,
      cached: false,
    });
  } catch (error) {
    const err = error;
    console.error('[analyzeRepository] Unexpected error:', {
      error: err.message,
      stack: err.stack,
    });
    next(error);
  }
};

export const analyzeRepository = async (req, res, next) => {
  if (!req.user?._id) {
    await analyzeRepositoryInternal(req, res, next);
    return;
  }

  const key = String(req.user._id);
  const lock = acquireAnalysisLock(key, req.params.id);

  if (!lock.acquired) {
    res.status(409).json({
      error: 'An analysis is already running for this account. Please wait for it to finish.',
      code: 'ANALYSIS_IN_PROGRESS',
      repositoryId: lock.repositoryId,
    });
    return;
  }

  try {
    await analyzeRepositoryInternal(req, res, next);
  } finally {
    releaseAnalysisLock(key, lock.entry);
  }
};

export const getAnalysis = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const isConnected = mongoose.connection.readyState === 1;
    if (!isConnected) {
      return res.status(503).json({ error: 'MongoDB connection is required for this feature' });
    }

    const user = req.user;
    if (!user._id) {
      return res.status(401).json({ error: 'Invalid user session' });
    }

    const { repository } = await findOwnedRepository(user, req.params.id);
    if (!repository) {
      return res.status(404).json({ error: 'Repository not found or access denied' });
    }

    const latestAnalysis = await ProjectAnalysis.findOne({
      repositoryId: repository._id,
    }).sort({ createdAt: -1 });

    if (!latestAnalysis) {
      return res.json({ status: 'not_analyzed', analysis: null });
    }

    let currentCommitSha = '';
    try {
      const accessToken = String(user.accessToken || '');
      if (accessToken) {
        const details = await GitHubService.getRepositoryDetails(accessToken, repository.fullName);
        currentCommitSha = details.commitSha || '';
      }
    } catch (detailsError) {
      console.error('[getAnalysis] Failed to verify repository commit:', {
        repository: repository.fullName,
        code: detailsError?.status || detailsError?.code || 'UNKNOWN',
      });
    }

    if (
      latestAnalysis.analysisStatus === 'completed' &&
      currentCommitSha &&
      latestAnalysis.commitSha &&
      latestAnalysis.commitSha !== currentCommitSha
    ) {
      return res.json({
        status: 'stale',
        analysis: null,
        analyzedCommitSha: latestAnalysis.commitSha,
        currentCommitSha,
        message: 'The repository has changed since this analysis was completed.',
      });
    }

    let analysisStatus = latestAnalysis.analysisStatus;
    if (isStaleProcessing(latestAnalysis)) {
      analysisStatus = 'retryable';
      try {
        await ProjectAnalysis.updateOne(
          { _id: latestAnalysis._id },
          { $set: { analysisStatus: 'retryable', 'progress.currentStage': 'failed', 'error.code': 'ANALYSIS_INTERRUPTED', 'error.message': 'The previous job did not finish.' } }
        );
      } catch (err) {
        console.error(
          `[getAnalysis] Failed to mark stale analysis as failed (${err?.name || 'Error'})`
        );
      }
    }

    res.json({
      id: latestAnalysis._id,
      repositoryId: repository._id,
      repositoryName: repository.name,
      repositoryFullName: repository.fullName,
      projectOverview: latestAnalysis.projectOverview,
      technologies: latestAnalysis.technologies,
      dependencies: latestAnalysis.dependencies,
      architecture: latestAnalysis.architecture,
      dataFlows: latestAnalysis.dataFlows,
      knowledgeMap: latestAnalysis.knowledgeMap,
      risks: latestAnalysis.risks,
      knowledgeGaps: latestAnalysis.knowledgeGaps,
      importantFiles: latestAnalysis.importantFiles,
      attackPoints: latestAnalysis.attackPoints,
      apiEndpoints: latestAnalysis.apiEndpoints,
      databaseModels: latestAnalysis.databaseModels,
      preparationPlan: latestAnalysis.preparationPlan,
      interviewQuestions: latestAnalysis.interviewQuestions,
      readinessScore: latestAnalysis.readinessScore,
      readinessExplanation: latestAnalysis.readinessExplanation,
      aiReport: latestAnalysis.aiReport ?? undefined,
      progress: latestAnalysis.progress,
      error: latestAnalysis.error,
      startedAt: latestAnalysis.startedAt,
      completedAt: latestAnalysis.completedAt,
      analysisStatus,
      status: analysisStatus,
      createdAt: latestAnalysis.createdAt,
      updatedAt: latestAnalysis.updatedAt,
    });
  } catch (error) {
    next(error);
  }
};
