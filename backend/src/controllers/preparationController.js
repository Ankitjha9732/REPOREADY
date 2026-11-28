import mongoose from 'mongoose';
import Repository from '../models/Repository.js';
import ProjectAnalysis from '../models/ProjectAnalysis.js';
import { getAIService } from '../services/ai/aiService.js';

function generatePlanFromAnalysis(analysis, hours) {
  const mustKnow = [];
  const shouldKnow = [];
  const advanced = [];

  if (analysis.architecture) {
    mustKnow.push({
      topic: 'Architecture Overview',
      reason: 'Understand the high-level system design and how components interact',
      priority: 'high',
      category: 'architecture',
    });
  }

  const techs = analysis.technologies.map((t) => t.toLowerCase());

  if (techs.some((t) => ['react', 'vue', 'angular', 'svelte', 'next.js'].includes(t))) {
    mustKnow.push({
      topic: 'Frontend Framework',
      reason: 'Core UI technology used in this project',
      priority: 'high',
      category: 'frontend',
    });
    shouldKnow.push({
      topic: 'State Management Patterns',
      reason: 'How data flows through the frontend',
      priority: 'medium',
      category: 'frontend',
    });
  }

  if (techs.some((t) => ['express.js', 'nestjs', 'fastify', 'django', 'flask', 'rails'].includes(t))) {
    mustKnow.push({
      topic: 'API Design & Routes',
      reason: 'Backend API layer and request handling',
      priority: 'high',
      category: 'backend',
    });
    shouldKnow.push({
      topic: 'Middleware Pipeline',
      reason: 'Request processing and cross-cutting concerns',
      priority: 'medium',
      category: 'backend',
    });
  }

  if (techs.some((t) => ['mongodb', 'postgresql', 'mysql', 'redis', 'prisma', 'sqlite'].includes(t))) {
    mustKnow.push({
      topic: 'Database Design',
      reason: 'Data model and persistence strategy',
      priority: 'high',
      category: 'database',
    });
    advanced.push({
      topic: 'Query Optimization & Indexing',
      reason: 'Performance tuning for database operations',
      priority: 'low',
      category: 'database',
    });
  }

  if (analysis.knowledgeGaps.length > 0) {
    for (const gap of analysis.knowledgeGaps.slice(0, 3)) {
      mustKnow.push({
        topic: gap,
        reason: 'Identified knowledge gap from analysis',
        priority: 'high',
        category: 'knowledge-gap',
      });
    }
  }

  if (analysis.risks.length > 0) {
    for (const risk of analysis.risks.slice(0, 2)) {
      shouldKnow.push({
        topic: `Address: ${risk}`,
        reason: 'Potential risk identified in the codebase',
        priority: 'medium',
        category: 'risk',
      });
    }
  }

  mustKnow.push({
    topic: 'Error Handling Strategy',
    reason: 'How errors are caught, logged, and communicated',
    priority: 'high',
    category: 'backend',
  });

  shouldKnow.push({
    topic: 'Testing Strategy',
    reason: 'Approach to quality assurance and test coverage',
    priority: 'medium',
    category: 'testing',
  });

  shouldKnow.push({
    topic: 'Security Practices',
    reason: 'Authentication, authorization, and data protection',
    priority: 'medium',
    category: 'security',
  });

  advanced.push({
    topic: 'Scalability Considerations',
    reason: 'How the system would handle increased load',
    priority: 'low',
    category: 'scalability',
  });

  advanced.push({
    topic: 'CI/CD Pipeline',
    reason: 'Deployment automation and infrastructure',
    priority: 'low',
    category: 'deployment',
  });

  const estimatedTime = hours <= 2
    ? 'Quick review — focus on Must Know topics'
    : hours <= 4
    ? 'Standard prep — cover Must Know and Should Know'
    : 'Deep dive — all topics including Advanced';

  return {
    mustKnow: mustKnow.slice(0, Math.ceil(hours * 1.5)),
    shouldKnow: shouldKnow.slice(0, Math.ceil(hours)),
    advanced: advanced.slice(0, Math.ceil(hours * 0.5)),
    estimatedTime,
    targetRole: 'Full-Stack Developer',
  };
}

export const getPreparationPlan = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const isConnected = mongoose.connection.readyState === 1;
    if (!isConnected) {
      return res.status(503).json({ error: 'Database connection required' });
    }

    const user = req.user;
    const userIdRaw = user._id;
    if (!userIdRaw) {
      return res.status(401).json({ error: 'Invalid session' });
    }

    const repoId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(repoId)) {
      return res.status(400).json({ error: 'Invalid repository ID' });
    }

    const repository = await Repository.findOne({
      _id: new mongoose.Types.ObjectId(repoId),
      userId: new mongoose.Types.ObjectId(String(userIdRaw)),
    });
    if (!repository) {
      return res.status(404).json({ error: 'Repository not found' });
    }

    const analysis = await ProjectAnalysis.findOne({
      repositoryId: repository._id,
      analysisStatus: 'completed',
    }).sort({ createdAt: -1 });

    if (!analysis) {
      return res.status(400).json({ error: 'Repository must be analyzed first' });
    }

    const hours = Math.min(Math.max(Number(req.query.hours) || 2, 1), 40);

    const plan = generatePlanFromAnalysis(
      {
        technologies: analysis.technologies,
        architecture: analysis.architecture,
        dataFlows: analysis.dataFlows,
        risks: analysis.risks,
        knowledgeGaps: analysis.knowledgeGaps,
      },
      hours
    );

    res.json(plan);
  } catch (error) {
    next(error);
  }
};

export const generatePreparationPlan = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const isConnected = mongoose.connection.readyState === 1;
    if (!isConnected) {
      return res.status(503).json({ error: 'Database connection required' });
    }

    const user = req.user;
    const userIdRaw = user._id;
    if (!userIdRaw) {
      return res.status(401).json({ error: 'Invalid session' });
    }

    const repoId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(repoId)) {
      return res.status(400).json({ error: 'Invalid repository ID' });
    }

    const repository = await Repository.findOne({
      _id: new mongoose.Types.ObjectId(repoId),
      userId: new mongoose.Types.ObjectId(String(userIdRaw)),
    });
    if (!repository) {
      return res.status(404).json({ error: 'Repository not found' });
    }

    const analysis = await ProjectAnalysis.findOne({
      repositoryId: repository._id,
      analysisStatus: 'completed',
    }).sort({ createdAt: -1 });

    if (!analysis) {
      return res.status(400).json({ error: 'Repository must be analyzed first' });
    }

    const hours = Math.min(Math.max(Number(req.body.hours) || 2, 1), 40);

    const ai = getAIService();
    let plan;

    if (ai.isAvailable()) {
      const aiPlan = await ai.generatePreparationPlan(
        analysis.technologies,
        analysis.architecture,
        analysis.knowledgeGaps,
        hours
      );
      if (aiPlan) {
        plan = {
          ...aiPlan,
          estimatedTime: hours <= 2
            ? 'Quick review — focus on Must Know topics'
            : hours <= 4
            ? 'Standard prep — cover Must Know and Should Know'
            : 'Deep dive — all topics including Advanced',
          targetRole: 'Full-Stack Developer',
        };
      }
    }

    if (!plan) {
      plan = generatePlanFromAnalysis(
        {
          technologies: analysis.technologies,
          architecture: analysis.architecture,
          dataFlows: analysis.dataFlows,
          risks: analysis.risks,
          knowledgeGaps: analysis.knowledgeGaps,
        },
        hours
      );
    }

    res.json(plan);
  } catch (error) {
    next(error);
  }
};
