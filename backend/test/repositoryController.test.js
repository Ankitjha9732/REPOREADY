import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import ProjectAnalysis from '../src/models/ProjectAnalysis.js';
import Repository from '../src/models/Repository.js';
import { analyzeRepository } from '../src/controllers/repositoryController.js';
import { GitHubService } from '../src/services/githubService.js';
import { ANALYSIS_VERSION } from '../src/services/analysisWorker.js';

test('analyzeRepository creates a queued job with current repository version', async () => {
  const previousReadyState = mongoose.connection.readyState;
  const originalRepositoryFindOne = Repository.findOne;
  const originalAnalysisFindOne = ProjectAnalysis.findOne;
  const originalAnalysisFindOneAndUpdate = ProjectAnalysis.findOneAndUpdate;
  const originalGetRepositoryDetails = GitHubService.getRepositoryDetails;
  const originalSetImmediate = globalThis.setImmediate;
  const repositoryId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const commitSha = 'a'.repeat(40);
  const insertedJob = {
    _id: new mongoose.Types.ObjectId(),
    progress: { currentStage: 'queued', percent: 5 },
  };
  const scheduledJobs = [];
  let upsert;

  try {
    mongoose.connection.readyState = 1;
    Repository.findOne = async () => ({
      _id: repositoryId,
      fullName: 'owner/repo',
      name: 'repo',
    });

    let analysisLookup = 0;
    ProjectAnalysis.findOne = () => {
      analysisLookup += 1;
      return analysisLookup === 1
        ? Promise.resolve(null)
        : { sort: async () => null };
    };
    ProjectAnalysis.findOneAndUpdate = async (_filter, update) => {
      upsert = update.$setOnInsert;
      return insertedJob;
    };
    GitHubService.getRepositoryDetails = async () => ({
      commitSha,
      githubRepoId: 123,
      owner: 'owner',
      name: 'repo',
    });
    globalThis.setImmediate = (callback) => {
      scheduledJobs.push(callback);
      return 0;
    };

    const response = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    };
    const errors = [];
    await analyzeRepository(
      {
        params: { id: repositoryId.toString() },
        user: { _id: userId, accessToken: 'test-token' },
      },
      response,
      (error) => errors.push(error)
    );

    assert.deepEqual(errors, []);
    assert.equal(response.statusCode, 202);
    assert.equal(response.body.commitSha, commitSha);
    assert.equal(upsert.githubRepoId, 123);
    assert.equal(upsert.repositoryOwner, 'owner');
    assert.equal(upsert.repositoryFullName, 'owner/repo');
    assert.equal(upsert.commitSha, commitSha);
    assert.equal(upsert.analysisVersion, ANALYSIS_VERSION);
    assert.equal(scheduledJobs.length, 1);
  } finally {
    mongoose.connection.readyState = previousReadyState;
    Repository.findOne = originalRepositoryFindOne;
    ProjectAnalysis.findOne = originalAnalysisFindOne;
    ProjectAnalysis.findOneAndUpdate = originalAnalysisFindOneAndUpdate;
    GitHubService.getRepositoryDetails = originalGetRepositoryDetails;
    globalThis.setImmediate = originalSetImmediate;
  }
});
