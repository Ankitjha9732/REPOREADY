import express from 'express';
import { getQuestions, evaluateResponse } from '../controllers/interviewController.js';

const router = express.Router();

router.post('/:id/questions', getQuestions);
router.post('/:id/evaluate', evaluateResponse);

export default router;
