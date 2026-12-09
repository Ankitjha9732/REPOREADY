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

const ANALYSIS_LOCK_TTL_MS = 10 * 60 * 1000;
const STALE_PROCESSING_MS = 15 * 60 * 1000;

// Tracks in-flight analyses per user for this process. Prevents a single
// account from starting overlapping analyses (multi-instance deployments should
// back this with a shared store).
const runningAnalyses = new Map();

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

    if (isConnected && repository._id) {
      const existingProcessing = await ProjectAnalysis.findOne({
        repositoryId: repository._id,
        analysisStatus: 'processing',
      }).sort({ createdAt: -1 });

      if (existingProcessing && isStaleProcessing(existingProcessing)) {
        try {
          await ProjectAnalysis.updateOne(
            { _id: existingProcessing._id },
            { $set: { analysisStatus: 'failed' } }
          );
        } catch (err) {
          console.error(
            `[analyzeRepository] Failed to mark stale analysis as failed (${err?.name || 'Error'})`
          );
        }
      }
    }

    let analysisId = null;
    let analysisCreatedAt = new Date();

    if (isConnected) {
      try {
        const analysis = new ProjectAnalysis({
          userId: toUserId(user),
          repositoryId: repository._id,
          technologies: [],
          dependencies: [],
          architecture: '',
          dataFlows: [],
          knowledgeMap: {},
          risks: [],
          knowledgeGaps: [],
          aiReport: null,
          analysisStatus: 'processing',
        });
        await analysis.save();
        analysisId = analysis._id.toString();
        analysisCreatedAt = analysis.createdAt;
      } catch (dbWriteError) {
        console.error('[analyzeRepository] Failed to create analysis record:', dbWriteError);
      }
    }

    try {
      const result = await AnalysisService.analyzeRepository(
        accessToken,
        repository.fullName
      );

      // Extract AI report fields that the frontend needs directly
      const aiReport = result.aiReport;

      // Build technologies: prefer AI techStack (more accurate), fall back to local detection
      const aiTechStack = aiReport?.techStack;
      const technologies = aiTechStack && aiTechStack.length > 0
        ? aiTechStack
        : result.technologies.map((t) => t.name);

      // Build dependencies with version info
      const dependencies = result.dependencies.map((d) =>
        d.version ? `${d.name}@${d.version}` : d.name
      );

      const responseData = {
        id: analysisId ?? `temp-${Date.now()}`,
        repositoryId: repository._id.toString(),
        repositoryName: repository.name,
        repositoryFullName: repository.fullName,
        technologies,
        dependencies,
        architecture: result.architecture.description,
        dataFlows: result.dataFlows.map(
          (f) => `${f.from} → ${f.to}: ${f.description}`
        ),
        knowledgeMap: result.knowledgeMap,
        risks: result.risks,
        knowledgeGaps: result.knowledgeGaps,
        importantFiles: result.importantFiles,
        attackPoints: result.attackPoints,
        readinessScore: result.readinessScore,
        aiReport: result.aiReport,
        analysisStatus: 'completed',
        metadata: result.metadata,
        createdAt: analysisCreatedAt,
        updatedAt: new Date(),
      };

      if (isConnected && analysisId) {
        try {
          await ProjectAnalysis.findByIdAndUpdate(analysisId, {
            technologies,
            dependencies,
            architecture: result.architecture.description,
            dataFlows: result.dataFlows.map(
              (f) => `${f.from} → ${f.to}: ${f.description}`
            ),
            knowledgeMap: result.knowledgeMap,
            risks: result.risks,
            knowledgeGaps: result.knowledgeGaps,
            aiReport: result.aiReport ?? null,
            analysisStatus: 'completed',
            updatedAt: new Date(),
          });
        } catch (dbSaveError) {
          console.error('[analyzeRepository] Failed to save completed analysis:', dbSaveError);
        }
      }

      res.json(responseData);
    } catch (analysisError) {
      const err = analysisError;
      console.error('[analyzeRepository] Analysis failed:', {
        repo: repository.fullName,
        error: err.message,
        stack: err.stack,
      });

      if (isConnected && analysisId) {
        try {
          await ProjectAnalysis.findByIdAndUpdate(analysisId, {
            analysisStatus: 'failed',
            updatedAt: new Date(),
          });
        } catch {
          // ignore secondary failure
        }
      }

      // Classify the error and return meaningful response with reset time for rate limits
      const msg = err.message || '';

      if (msg.includes('Bad credentials') || err.status === 401) {
        return res.status(401).json({
          error: 'GitHub authentication expired. Please log out and log in again.',
          code: 'GITHUB_AUTH_EXPIRED',
        });
      }

      if (err.status === 403 || err.status === 429 || msg.includes('rate limit') || msg.includes('Rate limit')) {
        const resetTime = err.rateLimitReset
          ? new Date(err.rateLimitReset * 1000).toLocaleTimeString()
          : null;
        return res.status(429).json({
          error: resetTime
            ? `GitHub API rate limit exceeded. Try again after ${resetTime}.`
            : 'GitHub API rate limit exceeded. Please wait a few minutes and try again.',
          code: 'GITHUB_RATE_LIMITED',
          rateLimitReset: err.rateLimitReset || null,
        });
      }

      if (msg.includes('Not Found') || err.status === 404 || msg.includes('404')) {
        return res.status(404).json({
          error: 'Repository not found or no longer accessible.',
          code: 'REPO_NOT_FOUND',
        });
      }

      if (msg.includes(' All ') && msg.includes('AI providers')) {
        return res.status(503).json({
          error: 'AI analysis service is temporarily unavailable. Please try again later.',
          code: 'AI_PROVIDER_UNAVAILABLE',
        });
      }

      return res.status(500).json({
        error: 'Analysis failed. Please try again later.',
        code: 'ANALYSIS_FAILED',
      });
    }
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
  const now = Date.now();
  const current = runningAnalyses.get(key);

  if (current && now - current.startedAt < ANALYSIS_LOCK_TTL_MS) {
    res.status(409).json({
      error: 'An analysis is already running for this account. Please wait for it to finish.',
      code: 'ANALYSIS_IN_PROGRESS',
      repositoryId: current.repositoryId,
    });
    return;
  }

  if (current) {
    if (current.timer) clearTimeout(current.timer);
    runningAnalyses.delete(key);
  }

  const entry = {
    repositoryId: String(req.params.id),
    startedAt: now,
    timer: null,
  };
  entry.timer = setTimeout(() => {
    if (runningAnalyses.get(key) === entry) {
      runningAnalyses.delete(key);
    }
  }, ANALYSIS_LOCK_TTL_MS);
  entry.timer.unref?.();
  runningAnalyses.set(key, entry);

  try {
    await analyzeRepositoryInternal(req, res, next);
  } finally {
    if (runningAnalyses.get(key) === entry) {
      if (entry.timer) clearTimeout(entry.timer);
      runningAnalyses.delete(key);
    }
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

    let analysisStatus = latestAnalysis.analysisStatus;
    if (isStaleProcessing(latestAnalysis)) {
      analysisStatus = 'failed';
      try {
        await ProjectAnalysis.updateOne(
          { _id: latestAnalysis._id },
          { $set: { analysisStatus: 'failed' } }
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
      technologies: latestAnalysis.technologies,
      dependencies: latestAnalysis.dependencies,
      architecture: latestAnalysis.architecture,
      dataFlows: latestAnalysis.dataFlows,
      knowledgeMap: latestAnalysis.knowledgeMap,
      risks: latestAnalysis.risks,
      knowledgeGaps: latestAnalysis.knowledgeGaps,
      attackPoints: latestAnalysis.attackPoints,
      readinessScore: latestAnalysis.readinessScore,
      aiReport: latestAnalysis.aiReport ?? undefined,
      analysisStatus,
      status: analysisStatus,
      createdAt: latestAnalysis.createdAt,
      updatedAt: latestAnalysis.updatedAt,
    });
  } catch (error) {
    next(error);
  }
};
