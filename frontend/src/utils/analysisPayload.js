export function unwrapAnalysisPayload(payload) {
  if (!payload || payload.status === 'not_analyzed') return null;
  return payload.analysis ?? payload;
}

export function analysisStatusOf(payload) {
  if (!payload || payload.status === 'not_analyzed') return 'not_analyzed';
  return payload.status ?? payload.analysisStatus ?? 'unknown';
}
