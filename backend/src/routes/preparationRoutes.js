import express from 'express';
import {
  getPreparationPlan,
  generatePreparationPlan,
} from '../controllers/preparationController.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { aiQuota } from '../middleware/aiQuota.js';
import { validateParams, validateBody, validateQuery } from '../middleware/validate.js';
import {
  objectIdParamSchema,
  preparationQuerySchema,
  preparationBodySchema,
} from '../validation/schemas.js';

const router = express.Router();

router.use(requireAuth);

router.get(
  '/:id/plan',
  validateParams(objectIdParamSchema),
  validateQuery(preparationQuerySchema),
  getPreparationPlan
);
router.post(
  '/:id/plan',
  validateParams(objectIdParamSchema),
  validateBody(preparationBodySchema),
  aiLimiter,
  aiQuota,
  generatePreparationPlan
);

export default router;
