import express from 'express';
import {
  listRepositories,
  analyzeRepository,
  getAnalysis,
} from '../controllers/repositoryController.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { aiQuota } from '../middleware/aiQuota.js';
import { validateParams } from '../middleware/validate.js';
import { repoIdParamSchema } from '../validation/schemas.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', listRepositories);
router.get('/:id/analysis', validateParams(repoIdParamSchema), getAnalysis);
router.post('/:id/analyze', validateParams(repoIdParamSchema), aiLimiter, aiQuota, analyzeRepository);

export default router;
