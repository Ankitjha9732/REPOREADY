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
      default: 0
    },
    aiReport: {
      type: Schema.Types.Mixed,
      default: null
    },
    analysisStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending'
    },
  },
  {
    timestamps: true, // createdAt, updatedAt
  }
);

// Create and export the ProjectAnalysis model
export default mongoose.model('ProjectAnalysis', ProjectAnalysisSchema);