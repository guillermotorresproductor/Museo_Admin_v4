import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/i18n.js', import.meta.url), 'utf8');
const context = vm.createContext({});
vm.runInContext(source + '\nglobalThis.instituvaI18n = instituvaI18n;', context);
const i18n = context.instituvaI18n;

test('la preferencia explícita prevalece sobre el museo, el respaldo y el navegador', () => {
  const explicit = i18n.resolve({ explicit: 'en-US', museum: 'es', browser: 'es' });
  assert.equal(explicit.language, 'en');
  assert.equal(explicit.source, 'profile');
  assert.equal(i18n.suggestion({ explicit: 'en', museum: 'es', browser: 'es' }), null);
  const museum = i18n.resolve({ explicit: null, museum: 'en', browser: 'es-PR' });
  assert.equal(museum.language, 'en');
  assert.equal(museum.source, 'museum');
  const fallback = i18n.resolve({ museum: null, browser: 'en' });
  assert.equal(fallback.language, 'es');
  assert.equal(fallback.source, 'fallback');
  assert.equal(i18n.suggestion({ explicit: null, museum: null, browser: 'en-GB' }), 'en');
  assert.equal(i18n.suggestion({ explicit: null, museum: 'es', browser: 'fr' }), null);
});

test('cada clave de Cuenta existe en español e inglés y otra superficie se rechaza', () => {
  const keys = Object.keys(i18n.catalog.account.es);
  assert.deepEqual(Object.keys(i18n.catalog.account.en), keys);
  for (const key of keys) {
    assert.equal(typeof i18n.text('account', 'es', key), 'string');
    assert.equal(typeof i18n.text('account', 'en', key), 'string');
  }
  assert.throws(() => i18n.text('inventory', 'en', 'title'), /I18N_SURFACE_INCOMPLETE/);
  assert.throws(() => i18n.text('account', 'en', 'missing'), /I18N_MISSING_KEY/);
});
