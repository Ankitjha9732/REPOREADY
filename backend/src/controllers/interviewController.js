import mongoose from 'mongoose';
import ProjectAnalysis from '../models/ProjectAnalysis.js';
import { getAIService } from '../services/ai/aiService.js';
import { requireOwnedRepository } from '../utils/ownership.js';
import { GitHubService } from '../services/githubService.js';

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

export const getQuestions = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const isConnected = mongoose.connection.readyState === 1;
    if (!isConnected) {
      return res.status(503).json({ error: 'Database connection required' });
    }

    const user = req.user;
    if (!user._id) {
      return res.status(401).json({ error: 'Invalid session' });
    }

    const { repository } = await requireOwnedRepository(user, req.params.id);

    const analysis = await ProjectAnalysis.findOne({
      repositoryId: repository._id,
      analysisStatus: 'completed',
    }).sort({ createdAt: -1 });

    if (!analysis) {
      return res.status(400).json({ error: 'Repository must be analyzed first' });
    }

    try {
      const details = await GitHubService.getRepositoryDetails(
        String(req.user.accessToken || ''),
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
        });
      }
    } catch (detailsError) {
      console.error('[getQuestions] Failed to verify repository commit:', {
        repository: repository.fullName,
        code: detailsError?.status || detailsError?.code || 'UNKNOWN',
      });
    }

    const category = req.body.category || 'project-overview';
    const count = Math.min(Number(req.body.count) || 5, 15);

    const cached = Array.isArray(analysis.interviewQuestions)
      ? analysis.interviewQuestions
      : Array.isArray(analysis.aiReport?.interviewQuestions)
        ? analysis.aiReport.interviewQuestions
        : [];
    if (cached.length > 0) {
      const filtered = cached.filter((question) =>
        category === 'project-overview' ||
        String(question.category || '').toLowerCase().includes(category)
      );
      const selected = (filtered.length > 0 ? filtered : cached).slice(0, count).map((question) => ({
        ...question,
        context: question.context || question.whyAsked || `Repository: ${repository.fullName}`,
      }));
      return res.json({ questions: selected, cached: true });
    }

    const ai = getAIService();
    let questions;

    if (ai.isAvailable()) {
      const aiQuestions = await ai.generateInterviewQuestions(
        analysis.technologies,
        analysis.architecture,
        category,
        count,
        {
          repositoryFullName: repository.fullName,
          overview: analysis.projectOverview || analysis.aiReport?.overview,
          importantFiles: analysis.importantFiles,
          apiEndpoints: analysis.apiEndpoints,
          knowledgeGaps: analysis.knowledgeGaps,
          attackPoints: analysis.attackPoints,
        }
      );
      if (aiQuestions.length > 0) {
        questions = aiQuestions;
      } else {
        return res.status(503).json({
          error: 'Interview questions could not be generated from repository context.',
          code: 'AI_PROVIDER_UNAVAILABLE',
          questions: [],
        });
      }
    } else {
      return res.status(503).json({
        error: 'No AI provider is configured for interview question generation.',
        code: 'AI_PROVIDER_UNAVAILABLE',
        questions: [],
      });
    }

    const enriched = questions.map((q) => ({
      ...q,
      context: q.context || `Repository: ${repository.fullName} | Technologies: ${analysis.technologies.join(', ')}`,
    }));

    const aiGenerated = ai?.isAvailable() && questions.some((question) =>
      typeof question?.question === 'string' && question.question.trim()
    );
    if (aiGenerated) {
      const seen = new Set();
      const merged = [...enriched, ...cached].filter((question) => {
        const key = String(question.question || '').trim().toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      await ProjectAnalysis.updateOne(
        { _id: analysis._id },
        {
          $set: {
            interviewQuestions: merged,
            aiReport: {
              ...(analysis.aiReport && typeof analysis.aiReport === 'object'
                ? analysis.aiReport
                : {}),
              interviewQuestions: merged,
            },
          },
        }
      );
    }

    res.json({ questions: enriched });
  } catch (error) {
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
