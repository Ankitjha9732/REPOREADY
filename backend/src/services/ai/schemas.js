import { z } from 'zod';

const allowUnknown = (schema) => schema.catchall(z.unknown());

const planItemSchema = allowUnknown(
  z.object({
    topic: z.string().min(1).max(300),
    reason: z.string().max(2000).optional().default(''),
    priority: z.string().max(20).optional().default('medium'),
    category: z.string().max(60).optional().default('general'),
  })
);

const planSectionSchema = z.array(planItemSchema).max(200);

export const preparationPlanSchema = allowUnknown(
  z.object({
    mustKnow: planSectionSchema,
    shouldKnow: planSectionSchema,
    advanced: planSectionSchema,
  })
);

export const interviewQuestionsSchema = z
  .array(
    allowUnknown(
      z.object({
        question: z.string().min(1).max(2000),
        category: z.string().max(60).optional(),
        difficulty: z.coerce.number().min(1).max(5).optional(),
        context: z.string().max(2000).optional(),
        whyAsked: z.string().max(2000).optional(),
        expectedAnswerPoints: z.array(z.string().max(1000)).max(20).optional(),
        relevantFiles: z.array(z.string().max(500)).max(30).optional(),
        followUp: z.string().max(1000).optional(),
      })
    )
  )
  .max(50);

export const evaluationSchema = allowUnknown(
  z.object({
    score: z.coerce.number().min(0).max(100),
    feedback: z.string().min(1).max(5000),
    correctAnswer: z.string().max(5000).optional(),
    followUp: z.string().max(1000).nullable().optional(),
  })
);

const importantFileSchema = allowUnknown(
  z.object({
    path: z.string().max(500),
    reason: z.string().max(2000).optional(),
  })
);

const apiSchema = allowUnknown(
  z.object({
    endpoint: z.string().max(500),
    method: z.string().max(20).optional(),
    description: z.string().max(2000).optional(),
  })
);

const componentSchema = allowUnknown(
  z.object({
    name: z.string().max(300),
    role: z.string().max(2000).optional(),
    file: z.string().max(500).optional(),
  })
);

const featureSchema = allowUnknown(
  z.object({
    feature: z.string().max(300),
    explanation: z.string().max(5000).optional(),
  })
);

const questionSchema = allowUnknown(
  z.object({
    question: z.string().max(2000),
    category: z.string().max(60).optional(),
    difficulty: z.coerce.number().min(1).max(5).optional(),
    context: z.string().max(2000).optional(),
    whyAsked: z.string().max(2000).optional(),
    expectedAnswerPoints: z.array(z.string().max(1000)).max(20).optional(),
    relevantFiles: z.array(z.string().max(500)).max(30).optional(),
    followUp: z.string().max(1000).optional(),
  })
);

export const analysisReportSchema = allowUnknown(
  z.object({
    overview: z.string().max(5000).optional(),
    problemStatement: z.string().max(5000).optional(),
    techStack: z.array(z.string().max(100)).max(200).optional(),
    dependencies: z.array(
      z.union([
        z.string().max(200),
        z.object({
          name: z.string().max(200),
          version: z.string().max(100).optional(),
          type: z.enum(['production', 'development']).optional(),
          category: z.string().max(100).optional(),
        }),
      ])
    ).max(500).optional(),
    structure: z.string().max(10000).optional(),
    importantFiles: z.array(importantFileSchema).max(200).optional(),
    applicationFlow: z.string().max(20000).optional(),
    frontendArchitecture: z.string().max(20000).optional(),
    backendArchitecture: z.string().max(20000).optional(),
    apis: z.array(apiSchema).max(300).optional(),
    databaseAndModels: z.string().max(20000).optional(),
    authentication: z.string().max(20000).optional(),
    importantComponents: z.array(componentSchema).max(200).optional(),
    featureExplanations: z.array(featureSchema).max(200).optional(),
    knowledgeGaps: z.array(z.string().max(1000)).max(200).optional(),
    interviewQuestions: z.array(questionSchema).max(200).optional(),
    followUps: z.array(z.string().max(1000)).max(200).optional(),
    preparationPlan: preparationPlanSchema.optional(),
    interviewExplanation: z.string().max(20000).optional(),
    attackPoints: z.array(z.string().max(2000)).max(200).optional(),
    readinessScore: z.coerce.number().min(0).max(100).optional(),
  })
);
