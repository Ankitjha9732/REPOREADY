/**
 * Formats error metadata (name, code, message) for server logs while redacting
 * any embedded database connection strings or credential query parameters.
 */
export function formatSafeError(err) {
  const name = err?.name || 'Error';
  const code = err?.code ?? err?.codeName;
  const rawMessage = typeof err?.message === 'string' ? err.message : '';
  const sanitizedMessage = rawMessage
    .replace(/mongodb(\+srv)?:\/\/[^\s'"]+/gi, 'mongodb$1://[redacted]')
    .replace(/(password|passwd|pwd|secret|token|key)=([^\s&'"]+)/gi, '$1=[redacted]')
    .slice(0, 300);

  const parts = [`name=${name}`];
  if (code !== undefined && code !== null && code !== '') {
    parts.push(`code=${code}`);
  }
  if (sanitizedMessage) {
    parts.push(`message=${JSON.stringify(sanitizedMessage)}`);
  }
  return parts.join(', ');
}
