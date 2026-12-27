import mongoose, { Schema } from 'mongoose';

// ProjectAnalysis schema
const ProjectAnalysisSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    repositoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Repository',
      required: true
    },
    githubRepoId: { type: Number, default: null, index: true },
    repositoryOwner: { type: String, default: '' },
    repositoryName: { type: String, default: '' },
    repositoryFullName: { type: String, default: '' },
    commitSha: { type: String, default: null },
    analysisVersion: { type: String, default: '2026-12-27-v2' },
    projectOverview: { type: String, default: '' },
    importantFiles: { type: [Schema.Types.Mixed], default: [] },
    apiEndpoints: { type: [Schema.Types.Mixed], default: [] },
    databaseModels: { type: [Schema.Types.Mixed], default: [] },
    preparationPlan: { type: Schema.Types.Mixed, default: {} },
    interviewQuestions: { type: [Schema.Types.Mixed], default: [] },
    interviewQuestionsGeneration: {
      leaseId: { type: String, default: '' },
      leaseUntil: { type: Date, default: null },
    },
    technologies: {
      type: [String],
      default: []
    },
    dependencies: {
      type: [String],
      default: []
    },
    architecture: {
      type: String,
      default: ''
    },
    dataFlows: {
      type: [String],
      default: []
    },
    knowledgeMap: {
      type: Schema.Types.Mixed,
      default: {}
    },
    risks: {
      type: [String],
      default: []
    },
    knowledgeGaps: {
      type: [String],
      default: []
    },
    attackPoints: {
      type: [String],
      default: []
    },
    readinessScore: {
      type: Number,
      default: null
    },
    readinessExplanation: { type: String, default: '' },
    aiReport: {
      type: Schema.Types.Mixed,
      default: null
    },
    analysisStatus: {
      type: String,
      enum: ['pending', 'queued', 'processing', 'completed', 'failed', 'retryable'],
      default: 'queued'
    },
    progress: {
      currentStage: { type: String, default: 'queued' },
      percent: { type: Number, min: 0, max: 100, default: 0 },
      stages: { type: Schema.Types.Mixed, default: {} },
    },
    error: {
      code: { type: String, default: '' },
      message: { type: String, default: '' },
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    workerId: { type: String, default: '' },
    leaseUntil: { type: Date, default: null },
    generation: { type: Number, default: 1 },
  },
  {
    timestamps: true, // createdAt, updatedAt
  }
);

ProjectAnalysisSchema.index(
  { repositoryId: 1, commitSha: 1, analysisVersion: 1, userId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      commitSha: { $type: 'string' },
    },
  }
);

// Create and export the ProjectAnalysis model
export default mongoose.model('ProjectAnalysis', ProjectAnalysisSchema);