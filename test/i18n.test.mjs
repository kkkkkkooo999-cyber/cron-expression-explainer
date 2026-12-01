import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCron } from '../js/cron-engine.js';
import { explainLocalized, explainEnglishMatchesEngine, relTimeLocalized, ui } from '../js/i18n.js';

describe('explainLocalized', () => {
  const exprs = ['*/5 * * * *', '0 9 * * *', '0 18 * * 1-5', '0 0 1 * *', '@hourly', '0 0 * * MON'];
  for (const expr of exprs) {
    it(`English matches the engine for ${expr}`, () => {
      assert.equal(explainEnglishMatchesEngine(expr), true);
    });
  }
  it('returns Japanese and German sentences', () => {
    const parsed = parseCron('0 9 * * 1-5');
    const ja = explainLocalized(parsed, 'ja');
    const de = explainLocalized(parsed, 'de');
    assert.match(ja, /実行/);
    assert.match(ja, /09:00/);
    assert.match(de, /Läuft/);
    assert.match(de, /09:00/);
    assert.match(de, /Montag/);
  });
});

describe('ui strings', () => {
  it('has six presets in each language', () => {
    assert.equal(ui('en').presets.length, 6);
    assert.equal(ui('ja').presets.length, 6);
    assert.equal(ui('de').presets.length, 6);
  });
  it('localises relative time', () => {
    assert.equal(relTimeLocalized(3 * 60000, 'en'), 'in 3 min');
    assert.equal(relTimeLocalized(3 * 60000, 'ja'), 'あと3分');
    assert.equal(relTimeLocalized(3 * 60000, 'de'), 'in 3 Min.');
  });
});
