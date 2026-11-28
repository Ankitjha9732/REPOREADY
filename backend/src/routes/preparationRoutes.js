import express from 'express';
import { getPreparationPlan, generatePreparationPlan } from '../controllers/preparationController.js';

const router = express.Router();

router.get('/:id/plan', getPreparationPlan);
router.post('/:id/plan', generatePreparationPlan);

export default router;
