import express from 'express';
import { z } from 'zod';
import {
  listRepositories,
  analyzeRepository,
  getAnalysis,
} from '../controllers/repositoryController.js';
import { validateParams } from '../middleware/validate.js';

const router = express.Router();

const idParamSchema = z.object({ id: z.string().min(1) });

router.get('/', listRepositories);
router.get('/:id/analysis', validateParams(idParamSchema), getAnalysis);
router.post('/:id/analyze', validateParams(idParamSchema), analyzeRepository);

export default router;
