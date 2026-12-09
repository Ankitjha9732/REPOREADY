import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import User from '../src/models/User.js';
import { encryptToken, isEncryptedToken } from '../src/utils/tokenCrypto.js';

/**
 * Encrypts any plaintext tokens in the User collection. Only summary counts are
 * logged; token values are never printed. Safe to run repeatedly because
 * already-encrypted values are detected via the `enc:v1:` prefix and skipped.
 */
export async function migrateTokens({ UserModel, dryRun = false, log = console.log }) {
  let usersScanned = 0;
  let usersNeedingUpdate = 0;
  let usersUpdated = 0;
  let tokensEncrypted = 0;
  let tokensAlreadyEncrypted = 0;

  const cursor = UserModel.find({}).cursor();

  for await (const user of cursor) {
    usersScanned += 1;
    const update = {};

    if (user.accessToken) {
      if (isEncryptedToken(user.accessToken)) {
        tokensAlreadyEncrypted += 1;
      } else {
        tokensEncrypted += 1;
        update.accessToken = encryptToken(user.accessToken);
      }
    }

    if (user.refreshToken) {
      if (isEncryptedToken(user.refreshToken)) {
        tokensAlreadyEncrypted += 1;
      } else {
        tokensEncrypted += 1;
        update.refreshToken = encryptToken(user.refreshToken);
      }
    }

    if (Object.keys(update).length > 0) {
      usersNeedingUpdate += 1;
      if (!dryRun) {
        await UserModel.updateOne({ _id: user._id }, { $set: update });
        usersUpdated += 1;
      }
    }
  }

  const summary = {
    usersScanned,
    usersNeedingUpdate,
    usersUpdated,
    tokensEncrypted,
    tokensAlreadyEncrypted,
    dryRun,
  };

  const action = dryRun
    ? `would update ${usersNeedingUpdate} user(s)`
    : `updated ${usersUpdated} user(s)`;

  log(
    `[migrate-encrypt-tokens] Scanned ${usersScanned} user(s); found ${tokensEncrypted} plaintext token(s) ` +
      `in ${usersNeedingUpdate} user(s); ${tokensAlreadyEncrypted} token(s) already encrypted; ${action}`
  );

  return summary;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');

  if (!env.TOKEN_ENC_KEY) {
    console.error('[migrate-encrypt-tokens] TOKEN_ENC_KEY is required');
    process.exit(1);
  }

  console.log(`[migrate-encrypt-tokens] Starting${dryRun ? ' (dry run)' : ''}`);

  await mongoose.connect(env.MONGODB_URI);

  try {
    await migrateTokens({ UserModel: User, dryRun });
  } finally {
    await mongoose.disconnect();
  }
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  main().catch((err) => {
    console.error('[migrate-encrypt-tokens] Failed:', err.message);
    process.exitCode = 1;
  });
}
