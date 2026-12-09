import crypto from 'node:crypto';
import { env } from '../config/env.js';

const PREFIX = 'enc:v1:';
const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;

let warnedMissingKey = false;

function getKey() {
  const raw = env.TOKEN_ENC_KEY;
  if (!raw) {
    if (!warnedMissingKey) {
      console.warn(
        '[tokenCrypto] TOKEN_ENC_KEY is not set; tokens are stored unencrypted (development only)'
      );
      warnedMissingKey = true;
    }
    return null;
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, 'hex');
  const base64 = Buffer.from(raw, 'base64');
  if (base64.length === 32) return base64;
  const base64url = Buffer.from(raw, 'base64url');
  if (base64url.length === 32) return base64url;
  throw new Error('[tokenCrypto] TOKEN_ENC_KEY must decode to 32 bytes');
}

export function isEncryptedToken(value) {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

/**
 * Encrypts a secret for at-rest storage using AES-256-GCM.
 * If no key is configured (development only) the value is returned unchanged
 * so local flows keep working; production fails fast in config/env.js.
 */
export function encryptToken(value) {
  if (value === null || value === undefined || value === '') return value;
  const key = getKey();
  if (!key) return value;

  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
}

/**
 * Decrypts a value produced by encryptToken. Plaintext values (for example
 * records created before encryption was enabled) are returned unchanged so the
 * app keeps working during migration.
 */
export function decryptToken(value) {
  if (!isEncryptedToken(value)) return value;
  const key = getKey();
  if (!key) {
    throw new Error('[tokenCrypto] Cannot decrypt token: TOKEN_ENC_KEY is missing');
  }

  const parts = value.slice(PREFIX.length).split(':');
  if (parts.length !== 3) throw new Error('[tokenCrypto] Malformed encrypted token');

  const [ivPart, tagPart, dataPart] = parts;
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivPart, 'base64'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(dataPart, 'base64')),
    decipher.final(),
  ]);
  return plaintext.toString('utf8');
}
