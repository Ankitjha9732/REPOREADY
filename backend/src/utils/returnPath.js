const MAX_RETURN_PATH_LENGTH = 512;

function hasControlCharacters(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

/**
 * Validates a post-login redirect target. Only same-origin relative paths
 * are accepted: the value must start with a single "/", must not be
 * protocol-relative ("//host"), must not contain backslashes or a scheme
 * ("javascript:", "http:"), and must not contain control characters.
 * Anything else returns null so callers fall back to a fixed path.
 */
export function sanitizeReturnPath(value) {
  if (typeof value !== 'string') return null;
  if (value.length === 0 || value.length > MAX_RETURN_PATH_LENGTH) return null;
  if (!value.startsWith('/')) return null;
  if (value.startsWith('//')) return null;
  if (value.includes('\\')) return null;
  if (value.includes(':')) return null;
  if (hasControlCharacters(value)) return null;
  return value;
}

export default sanitizeReturnPath;
