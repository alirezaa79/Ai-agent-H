import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PROJECT_CONFIG } from '../types/studio';
import { generateWorkerProject, getProjectMetrics } from './workerGenerator';

test('generates complete zero-dependency Cloudflare Worker codebase with all 5 phases enabled', () => {
  const files = generateWorkerProject(DEFAULT_PROJECT_CONFIG);
  const paths = files.map((f) => f.path);

  assert.ok(paths.includes('wrangler.jsonc'));
  assert.ok(paths.includes('schema.sql'));
  assert.ok(paths.includes('src/types.ts'));
  assert.ok(paths.includes('src/crypto.ts'));
  assert.ok(paths.includes('src/db.ts'));
  assert.ok(paths.includes('src/telegram.ts'));
  assert.ok(paths.includes('src/openrouter.ts'));
  assert.ok(paths.includes('src/tools/index.ts'));
  assert.ok(paths.includes('src/panel.ts'));
  assert.ok(paths.includes('src/index.ts'));
  assert.ok(paths.includes('.github/workflows/deploy.yml'));

  for (const file of files) {
    assert.ok(file.content.length > 50, `${file.path} should have complete content`);
    assert.ok(!file.content.includes('// TODO'), `${file.path} must not contain TODO placeholders`);
  }

  const pkg = JSON.parse(files.find((f) => f.path === 'package.json')!.content) as {
    dependencies?: Record<string, string>;
  };
  assert.equal(pkg.dependencies, undefined, 'Worker package.json must have zero runtime dependencies');

  const metrics = getProjectMetrics(files);
  assert.equal(metrics.runtimeDependencies, 0);
  assert.equal(metrics.fileCount, files.length);
  assert.ok(metrics.totalLines > 800);
});

test('toggling phases accurately updates wrangler.jsonc, schema.sql, and generated file list', () => {
  const minimalConfig = {
    ...DEFAULT_PROJECT_CONFIG,
    workerName: 'custom-bot-worker',
    freeDailyLimit: 25,
    phases: {
      phase1Core: true as const,
      phase2WebApps: false,
      phase3Multimodal: false,
      phase4MemoryWeb: false,
      phase5MiniApp: false,
      enableTavilySearch: false,
      enablePersonas: false,
      enableRateLimiter: false,
      enableGithubActions: false,
    },
  };

  const files = generateWorkerProject(minimalConfig);
  const paths = files.map((f) => f.path);
  assert.ok(!paths.includes('src/panel.ts'), 'panel.ts omitted when Phase 5 is off');
  assert.ok(!paths.includes('.github/workflows/deploy.yml'), 'CI workflow omitted when disabled');

  const wrangler = files.find((f) => f.path === 'wrangler.jsonc')!.content;
  assert.ok(wrangler.includes('"name": "custom-bot-worker"'));
  assert.ok(wrangler.includes('"FREE_DAILY_LIMIT": "25"'));
  assert.ok(!wrangler.includes('"binding": "AI"'), 'AI binding omitted when Phase 3 is off');

  const schema = files.find((f) => f.path === 'schema.sql')!.content;
  assert.ok(schema.includes('CREATE TABLE IF NOT EXISTS users'));
  assert.ok(schema.includes('CREATE TABLE IF NOT EXISTS messages'));
  assert.ok(!schema.includes('CREATE TABLE IF NOT EXISTS apps'));
  assert.ok(!schema.includes('CREATE TABLE IF NOT EXISTS memories'));
  assert.ok(!schema.includes('CREATE TABLE IF NOT EXISTS settings'));
});
