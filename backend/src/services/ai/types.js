export class AIError extends Error {
  constructor(message, code, providerName, retryable = false) {
    super(message);
    this.name = 'AIError';
    this.code = code;
    this.providerName = providerName;
    this.retryable = retryable;
  }
}

/** Check if an error is retryable (should try next provider) */
export function isRetryableError(error) {
  if (error instanceof AIError) return error.retryable;
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes('rate limit') ||
      msg.includes('429') ||
      msg.includes('timeout') ||
      msg.includes('500') ||
      msg.includes('502') ||
      msg.includes('503') ||
      msg.includes('504') ||
      msg.includes('network') ||
      msg.includes('econnreset') ||
      msg.includes('etimedout')
    );
  }
  return false;
}

/** Determine AIError code from HTTP status and response body.
 *  Per the failover spec, 401/403/429/5xx are all retryable (trigger failover
 *  to the next provider). 4xx other than 401/403/429 are treated as terminal.
 */
export function classifyError(status, _body, provider) {
  if (status === 401 || status === 403) {
    return new AIError(`${provider} auth failed (${status})`, 'AUTH_ERROR', provider, false);
  }
  if (status === 429) {
    return new AIError(`${provider} rate limited (${status})`, 'RATE_LIMIT', provider, true);
  }
  if (status === 408) {
    return new AIError(`${provider} request timed out (${status})`, 'TIMEOUT', provider, true);
  }
  if (status >= 500) {
    return new AIError(`${provider} server error (${status})`, 'PROVIDER_ERROR', provider, true);
  }
  return new AIError(`${provider} rejected the request (${status})`, 'CONFIG_ERROR', provider, false);
}
