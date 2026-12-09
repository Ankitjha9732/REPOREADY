import mongoose from 'mongoose';
import Repository from '../models/Repository.js';
import { AppError } from './AppError.js';

export function toUserId(user) {
  return new mongoose.Types.ObjectId(String(user._id ?? user.id));
}

/**
 * Parses a repository identifier supplied by a client.
 * - 24 hex chars -> Mongo ObjectId
 * - digits -> GitHub numeric repo id
 */
export function parseRepoId(id) {
  if (typeof id !== 'string') return { kind: 'invalid' };
  if (/^[a-f0-9]{24}$/i.test(id)) {
    return { kind: 'objectId', value: new mongoose.Types.ObjectId(id) };
  }
  if (/^\d+$/.test(id) && Number.isSafeInteger(Number(id))) {
    return { kind: 'githubId', value: Number(id) };
  }
  return { kind: 'invalid' };
}

/**
 * Finds a repository only when it belongs to the given user.
 * Always filters by userId so one user can never address another user's rows.
 */
export async function findOwnedRepository(user, id) {
  const parsed = parseRepoId(String(id));
  if (parsed.kind === 'invalid') return { repository: null, parsed };

  const userId = toUserId(user);
  const query =
    parsed.kind === 'objectId'
      ? { _id: parsed.value, userId }
      : { githubRepoId: parsed.value, userId };

  const repository = await Repository.findOne(query);
  return { repository, parsed };
}

export async function requireOwnedRepository(user, id) {
  const { repository, parsed } = await findOwnedRepository(user, id);
  if (!repository) {
    throw AppError.notFound('Repository not found or access denied');
  }
  return { repository, parsed };
}
