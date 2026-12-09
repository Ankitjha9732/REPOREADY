import mongoose from 'mongoose';
import AiUsage from '../models/AiUsage.js';
import { env } from '../config/env.js';
import { toUserId } from '../utils/ownership.js';
import { AppError } from '../utils/AppError.js';

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Atomically increments the caller's daily AI usage and rejects once the
 * configured cap is reached. When MongoDB is unavailable the counter cannot be
 * enforced, so the request is allowed to proceed (dev without a database).
 */
export async function consumeAiQuota(user) {
  if (mongoose.connection.readyState !== 1) return;

  const userId = toUserId(user);
  const day = todayUtc();

  const usage = await AiUsage.findOneAndUpdate(
    { userId, day },
    { $inc: { count: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  if (usage.count > env.AI_DAILY_CAP) {
    // Keep the stored counter at the cap for over-limit retries.
    await AiUsage.updateOne({ _id: usage._id }, { $inc: { count: -1 } });
    throw new AppError(
      `Daily AI request limit of ${env.AI_DAILY_CAP} reached. Please try again tomorrow.`,
      429
    );
  }
}

export function aiQuota(req, _res, next) {
  if (!req.user) {
    next(AppError.unauthorized());
    return;
  }
  consumeAiQuota(req.user).then(() => next()).catch(next);
}
