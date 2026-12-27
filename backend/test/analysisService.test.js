import test from 'node:test';
import assert from 'node:assert/strict';
import { AnalysisService } from '../src/services/analysisService.js';
import ProjectAnalysis from '../src/models/ProjectAnalysis.js';

test('mergeDependencies combines and normalizes local and AI dependencies', () => {
  const merged = AnalysisService.mergeDependencies(
    [
      { name: 'React', version: '^19.0.0', type: 'production', category: 'npm' },
      { name: 'vitest', version: '^3.0.0', type: 'development', category: 'npm' },
    ],
    [
      { name: 'react', version: '^19.0.0', type: 'production', category: 'ai' },
      { name: 'mongoose', version: '^9.0.0', type: 'production', category: 'ai' },
    ]
  );

  assert.equal(merged.length, 3);
  assert.deepEqual(
    merged.map((dependency) => dependency.name),
    ['mongoose', 'react', 'vitest']
  );
  assert.equal(merged.find((dependency) => dependency.name === 'react').version, '^19.0.0');
});

test('commit uniqueness index excludes unversioned legacy analyses', () => {
  const commitIndex = ProjectAnalysis.schema.indexes().find(
    ([fields]) => fields.repositoryId && fields.commitSha && fields.analysisVersion
  );

  assert.ok(commitIndex);
  assert.deepEqual(commitIndex[1].partialFilterExpression, {
    commitSha: { $type: 'string' },
  });
  assert.equal(ProjectAnalysis.schema.path('commitSha').defaultValue, null);
});
