import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OBS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/observatory-2027');

test('Observatory 2027 CC0-1.0 JSON & CSV match published Zenodo DOI 10.5281/zenodo.25611941 checksums & math', async () => {
  const jsonBuf = await readFile(path.join(OBS_DIR, 'global-studio-pricing-2027.json'));
  const csvBuf = await readFile(path.join(OBS_DIR, 'global-studio-pricing-2027.csv'));

  const jsonSha = createHash('sha256').update(jsonBuf).digest('hex');
  const csvSha = createHash('sha256').update(csvBuf).digest('hex');
  assert.equal(jsonSha, '7defae7683008ecea144c09dee8c37c1ec932517b349b012f77cb2afb2e11949');
  assert.equal(csvSha, '8829bb544f1c68b921c153a5d22256bf03719fa39460b753d5ad021d379d88e8');

  const records = JSON.parse(jsonBuf.toString('utf8'));
  const studios = records.studios;

  assert.equal(studios.length, 58);
  assert.equal(new Set(studios.map((s) => s.id)).size, 58);
  assert.equal(new Set(studios.map((s) => s.zone_code)).size, 7);
  assert.equal(studios.filter((s) => s.pricing_basis === 'hourly_x_8h').length, 13);
  assert.equal(studios.filter((s) => s.surface_m2).length, 55);

  // Subject studios explicitly tagged & have has_cyclorama === false
  const subjectStudios = studios.filter((s) => s.is_subject_studio);
  assert.equal(subjectStudios.length, 3);
  for (const s of subjectStudios) {
    assert.equal(s.has_cyclorama, false);
  }

  for (const r of studios) {
    assert.ok(
      Math.abs(r.effective_full_day_local_excl_tax / r.fx_rate_1_eur_to_local - r.normalized_full_day_eur_ht) < 0.02,
      r.id
    );
    if (r.surface_m2) {
      assert.ok(Math.abs(r.normalized_full_day_eur_ht / r.surface_m2 - r.eur_per_m2_day) < 0.011, r.id);
    }
  }

  // CSV line count matches header + 58 rows
  const csvLines = csvBuf.toString('utf8').trim().split(/\r?\n/);
  assert.equal(csvLines.length, 59);
});
