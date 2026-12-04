import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, Module } from 'node:module';
import ts from 'typescript';
const require = createRequire(import.meta.url);
function load(path, overrides = {}) {
  const filename = new URL(path, import.meta.url).pathname;
  const m = new Module(filename);
  m.require = (id) => Object.hasOwn(overrides, id) ? overrides[id] : require(id);
  m._compile(ts.transpileModule(readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
  return m.exports;
}
const types = load('../../src/features/site-settings/types.ts');
const { defaultSiteSettings } = load('../../src/features/site-settings/demo/storage.ts', { '../types': types });
function fixture() {
  let row = { ...defaultSiteSettings, id: 1, legacyVisitCutoff: null };
  const audits = [];
  const prisma = {
    siteSettings: {
      findUnique: async () => row,
      findUniqueOrThrow: async () => row,
      updateMany: async ({ where, data }) => {
        if (where.revision !== row.revision) return { count: 0 };
        row = { ...row, ...data, revision: row.revision + 1 };
        return { count: 1 };
      },
    },
    cmsPage: { count: async () => 1 },
    auditLog: { create: async ({ data }) => audits.push(data) },
    siteVisitDaily: { aggregate: async () => ({ _sum: { visits: 1200 } }), findUnique: async () => ({ visits: 12 }) },
    $transaction: async (fn) => fn(prisma),
  };
  const repo = load('../../src/server/site-settings/repository.ts', {
    'server-only': {}, '@/server/database/prisma': { prisma },
    '@/features/site-settings/types': types,
    '@/features/site-settings/demo/storage': { defaultSiteSettings },
    '@/features/site-settings/map-url': { isGoogleMapsUrl: () => true },
    '@/features/site-settings/social-url': { isSocialUrl: () => true },
  });
  const analytics = load('../../src/server/analytics/site-visits.ts', { 'server-only': {}, 'next/server': { connection: async () => {} }, '@/server/database/prisma': { prisma } });
  return { repo, analytics, audits };
}
test('baseline replaces, survives profile/theme saves, is audited and affects only cumulative totals', async () => {
  const { repo, analytics, audits } = fixture();
  let input = await repo.getSiteSettings();
  input = await repo.updateSiteSettings({ ...input, legacyVisitTotal: 500000, legacyVisitCutoff: '2026-12-01', legacyVisitNote: 'Old site report' }, 'admin');
  input = await repo.updateSiteSettings(input, 'admin');
  input = await repo.updateSiteSettings({ ...input, name: 'Updated hospital', theme: { ...input.theme, primary: '#123456' } }, 'admin');
  assert.equal(input.legacyVisitTotal, 500000);
  assert.equal(input.legacyVisitCutoff, '2026-12-01');
  assert.equal(input.legacyVisitNote, 'Old site report');
  assert.equal((await analytics.totalSiteVisits()).visits, 501200);
  assert.equal((await analytics.todaySiteVisits()).visits, 12);
  assert.match(audits[0].summary, /0 → 500000/);
  await assert.rejects(repo.updateSiteSettings({ ...input, revision: 1 }, 'admin'), (e) => e.status === 409);
  await repo.updateSiteSettings({ ...input, legacyVisitTotal: 0 }, 'admin');
  assert.equal((await analytics.totalSiteVisits()).visits, 1200);
});
test('reject invalid baselines, missing/invalid cutoff and oversized note before writes', async () => {
  for (const patch of [
    { legacyVisitTotal: -1 }, { legacyVisitTotal: 1.5 }, { legacyVisitTotal: 4294967296 },
    { legacyVisitTotal: '100' }, { legacyVisitTotal: null },
    { legacyVisitTotal: 100, legacyVisitCutoff: '' },
    { legacyVisitCutoff: '2026-02-30' }, { legacyVisitCutoff: '2026-13-01' },
    { legacyVisitNote: 'x'.repeat(501) },
  ]) {
    const { repo, audits } = fixture();
    await assert.rejects(repo.updateSiteSettings({ ...defaultSiteSettings, ...patch }, 'admin'));
    assert.equal(audits.length, 0);
  }
});
