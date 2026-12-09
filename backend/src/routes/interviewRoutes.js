import express from 'express';
import { getQuestions, evaluateResponse } from '../controllers/interviewController.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { aiQuota } from '../middleware/aiQuota.js';
import { validateParams, validateBody } from '../middleware/validate.js';
import {
  objectIdParamSchema,
  interviewQuestionsBodySchema,
  interviewEvaluateBodySchema,
} from '../validation/schemas.js';

const router = express.Router();

router.use(requireAuth);

router.post(
  '/:id/questions',
  validateParams(objectIdParamSchema),
  validateBody(interviewQuestionsBodySchema),
  aiLimiter,
  aiQuota,
  getQuestions
);
router.post(
  '/:id/evaluate',
  validateParams(objectIdParamSchema),
  validateBody(interviewEvaluateBodySchema),
  aiLimiter,
  aiQuota,
  evaluateResponse
);

export default router;
