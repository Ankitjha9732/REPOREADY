import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import User from '../src/models/User.js';
import { encryptToken, isEncryptedToken } from '../src/utils/tokenCrypto.js';

if (!env.TOKEN_ENC_KEY) {
  console.error('[migrate-encrypt-tokens] TOKEN_ENC_KEY is required');
  process.exit(1);
}

await mongoose.connect(env.MONGODB_URI);

let encryptedUsers = 0;
const cursor = User.find({}).cursor();

for await (const user of cursor) {
  let changed = false;

  if (user.accessToken && !isEncryptedToken(user.accessToken)) {
    user.accessToken = encryptToken(user.accessToken);
    changed = true;
  }
  if (user.refreshToken && !isEncryptedToken(user.refreshToken)) {
    user.refreshToken = encryptToken(user.refreshToken);
    changed = true;
  }

  if (changed) {
    await user.save();
    encryptedUsers += 1;
  }
}

console.log(`[migrate-encrypt-tokens] Encrypted tokens for ${encryptedUsers} user(s)`);
await mongoose.disconnect();
