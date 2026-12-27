import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import ProjectAnalysis from '../models/ProjectAnalysis.js';
import User from '../models/User.js';
import Repository from '../models/Repository.js';
import { AnalysisService } from './analysisService.js';
import { decryptToken } from '../utils/tokenCrypto.js';

export const ANALYSIS_VERSION = '2026-12-27-v2';
export const JOB_LEASE_MS = 15 * 60 * 1000;

function classifyError(err) {
  const message = err?.message || '';
  if (message.includes('Bad credentials') || err?.status === 401) return 'GITHUB_AUTH_EXPIRED';
  if (err?.status === 403 || err?.status === 429 || /rate limit/i.test(message)) return 'GITHUB_RATE_LIMITED';
  if (err?.status === 404 || /not found/i.test(message)) return 'REPO_NOT_FOUND';
  if (/all .*ai providers|provider/i.test(message)) return 'AI_PROVIDER_UNAVAILABLE';
  return 'ANALYSIS_FAILED';
}

async function setProgress(jobId, workerId, stage, percent, stages) {
  await ProjectAnalysis.updateOne(
    { _id: jobId, workerId, analysisStatus: 'processing' },
    {
      $set: {
        'progress.currentStage': stage,
        'progress.percent': percent,
        'progress.stages': stages,
        leaseUntil: new Date(Date.now() + JOB_LEASE_MS),
      },
    }
  );
}

async function claimJob(jobId = null) {
  if (mongoose.connection.readyState !== 1) return null;

  const workerId = randomUUID();
  const now = new Date();
  const filter = jobId
    ? {
        _id: jobId,
        $or: [
          { analysisStatus: 'pending' },
          { analysisStatus: 'queued' },
          { analysisStatus: 'retryable' },
          { analysisStatus: 'processing', leaseUntil: { $lte: now } },
          { analysisStatus: 'processing', leaseUntil: null },
        ],
      }
    : {
        $or: [
          { analysisStatus: 'pending' },
          { analysisStatus: 'queued' },
          { analysisStatus: 'retryable' },
          { analysisStatus: 'processing', leaseUntil: { $lte: now } },
          { analysisStatus: 'processing', leaseUntil: null },
        ],
      };

  return ProjectAnalysis.findOneAndUpdate(
    filter,
    {
      $set: {
        analysisStatus: 'processing',
        workerId,
        leaseUntil: new Date(now.getTime() + JOB_LEASE_MS),
        startedAt: now,
        'progress.currentStage': 'queued',
        'progress.percent': 5,
        'progress.stages': { queued: 'completed' },
        error: { code: '', message: '' },
      },
      $inc: { generation: 1 },
    },
    { sort: { createdAt: 1 }, new: true }
  );
}

async function runJob(job) {
  const workerId = job.workerId;
  let renewTimer = null;
  try {
    const user = await User.findById(job.userId).lean();
    if (!user?.accessToken) throw new Error('GitHub authentication expired');

    let accessToken = user.accessToken;
    try {
      accessToken = decryptToken(accessToken);
    } catch {
      // Passport sessions may expose a plain token in test/stubbed environments.
    }

    const repository = await Repository.findById(job.repositoryId).lean();
    const repositoryFullName = job.repositoryFullName || repository?.fullName;
    if (!repositoryFullName) throw new Error('Repository not found');

    renewTimer = setInterval(() => {
      void ProjectAnalysis.updateOne(
        { _id: job._id, workerId, analysisStatus: 'processing' },
        { $set: { leaseUntil: new Date(Date.now() + JOB_LEASE_MS) } }
      );
    }, Math.max(30000, Math.floor(JOB_LEASE_MS / 3)));
    renewTimer.unref?.();

    await setProgress(job._id, workerId, 'fetching', 15, {
      queued: 'completed',
      fetching: 'processing',
    });

    const result = await AnalysisService.analyzeRepository(
      accessToken,
      repositoryFullName,
      async (stage, percent, stages) => {
        await setProgress(job._id, workerId, stage, percent, {
          queued: 'completed',
          ...stages,
        });
      }
    );

    const aiReport = result.aiReport ?? null;
    const technologies = aiReport?.techStack?.length
      ? aiReport.techStack
      : result.technologies.map((technology) => technology.name);
    const dependencies = result.dependencies.map((dependency) =>
      dependency.version ? `${dependency.name}@${dependency.version}` : dependency.name
    );
    const architecture = typeof result.architecture === 'object'
      ? result.architecture.description
      : String(result.architecture || '');

    await ProjectAnalysis.findOneAndUpdate(
      { _id: job._id, workerId, analysisStatus: 'processing' },
      {
        $set: {
          githubRepoId: job.githubRepoId ?? repository?.githubRepoId ?? null,
          repositoryOwner: job.repositoryOwner,
          repositoryName: job.repositoryName || repository?.name || '',
          repositoryFullName,
          commitSha: job.commitSha,
          analysisVersion: ANALYSIS_VERSION,
          projectOverview: aiReport?.overview || '',
          technologies,
          dependencies,
          architecture,
          dataFlows: result.dataFlows.map((flow) =>
            `${flow.from} → ${flow.to}: ${flow.description}`
          ),
          knowledgeMap: result.knowledgeMap,
          risks: result.risks,
          knowledgeGaps: aiReport?.knowledgeGaps?.length
            ? aiReport.knowledgeGaps
            : result.knowledgeGaps,
          importantFiles: aiReport?.importantFiles?.length
            ? aiReport.importantFiles
            : result.importantFiles,
          attackPoints: aiReport?.attackPoints?.length
            ? aiReport.attackPoints
            : result.attackPoints,
          apiEndpoints: aiReport?.apis ?? [],
          databaseModels: aiReport?.databaseAndModels
            ? [{ name: 'Database models', description: aiReport.databaseAndModels }]
            : [],
          preparationPlan: aiReport?.preparationPlan ?? {},
          interviewQuestions: aiReport?.interviewQuestions ?? [],
          readinessScore: aiReport?.readinessScore != null
            ? aiReport.readinessScore
            : result.readinessScore,
          readinessExplanation: aiReport?.readinessScore != null
            ? 'Score reflects repository-specific evidence for testing, documentation, configuration, CI, error handling, and code organization.'
            : 'Local score derived from detected tests, README, linting, CI/CD, error handling, environment examples, lockfiles, and separation of concerns.',
          aiReport,
          analysisStatus: 'completed',
          'progress.currentStage': 'completed',
          'progress.percent': 100,
          'progress.stages': {
            queued: 'completed',
            fetching: 'completed',
            analyzing: 'completed',
            generating_interview: aiReport?.interviewQuestions?.length ? 'completed' : 'empty',
            calculating_score: 'completed',
          },
          completedAt: new Date(),
          leaseUntil: null,
          error: { code: '', message: '' },
        },
      }
    );
  } catch (err) {
    const code = classifyError(err);
    await ProjectAnalysis.findOneAndUpdate(
      { _id: job._id, workerId, analysisStatus: 'processing' },
      {
        $set: {
          analysisStatus: 'retryable',
          'progress.currentStage': 'failed',
          leaseUntil: null,
          error: {
            code,
            message: code === 'GITHUB_RATE_LIMITED'
              ? 'GitHub API rate limit exceeded. Please try again later.'
              : code === 'GITHUB_AUTH_EXPIRED'
                ? 'GitHub authentication expired. Please reconnect GitHub.'
                : 'The analysis failed. Partial results may remain available.',
          },
        },
      }
    );
  } finally {
    if (renewTimer) clearInterval(renewTimer);
  }
}

export async function claimAndRunJob(jobId = null) {
  const job = await claimJob(jobId);
  if (!job) return null;
  await runJob(job);
  return job;
}

export async function recoverQueuedJobs(limit = 5) {
  let processed = 0;
  for (let index = 0; index < limit; index += 1) {
    const job = await claimAndRunJob();
    if (!job) break;
    processed += 1;
  }
  return processed;
}
