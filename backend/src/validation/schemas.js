import { z } from 'zod';

export const objectIdSchema = z
  .string()
  .regex(/^[a-f0-9]{24}$/i, 'Invalid id');

export const repoIdParamSchema = z
  .object({ id: z.string().min(1).max(100) })
  .strict();

export const objectIdParamSchema = z
  .object({ id: objectIdSchema })
  .strict();

export const interviewQuestionsBodySchema = z
  .object({
    category: z.string().min(1).max(64).optional(),
    count: z.coerce.number().int().min(1).max(15).optional(),
  })
  .strict();

export const interviewEvaluateBodySchema = z
  .object({
    question: z.string().min(1).max(5000),
    answer: z.string().min(1).max(20000),
    category: z.string().max(64).optional(),
    technologies: z.array(z.string().max(120)).max(100).optional(),
  })
  .strict();

export const preparationQuerySchema = z
  .object({
    hours: z.coerce.number().int().min(1).max(40).optional(),
  })
  .strict();

export const preparationBodySchema = z
  .object({
    hours: z.coerce.number().int().min(1).max(40).optional(),
  })
  .strict();
