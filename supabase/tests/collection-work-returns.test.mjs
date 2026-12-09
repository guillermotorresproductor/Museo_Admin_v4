import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, root), 'utf8');
const migration = read('supabase/migrations/202612080002_collection_work_returns.sql');
const correction = read('supabase/migrations/202612080003_subscription_returns_corrections.sql');
const rollback = read('scripts/202612080002_collection_work_returns_rollback.sql');
const previous = read('supabase/migrations/202610050004_collection_return_print.sql');
const page = read('devolucion-obras.html');
const documentScript = read('js/collection-return-document.js');
const service = read('js/services/collections.js');
const app = read('js/app.js');

test('la devolución nueva no sustituye el préstamo temporal ya construido', () => {
  assert.match(previous, /collection_return_accession/);
  assert.match(previous, /RETURN_LOAN_ONLY/);
  assert.match(migration, /collection_return_accession\(/);
  assert.match(migration, /procedure = 'ordinaria' and dossier.scope = 'completa'/);
  assert.doesNotMatch(migration, /drop function public\.collection_return_accession/i);
});

test('distingue titularidad, custodia y las modalidades que ya existen', () => {
  assert.match(migration, /prestamo_temporal/);
  assert.match(migration, /donacion_permanente/);
  assert.match(migration, /catalogacion_directa/);
  assert.match(correction, /'ordinaria'/);
  assert.match(correction, /'custodia'/);
  assert.doesNotMatch(correction, /extraordinaria/);
  assert.match(correction, /RETURN_DISPOSITION_FORBIDDEN/);
  assert.match(correction, /RETURN_USE_ORDINARY/);
  assert.match(page, /préstamo por tiempo indefinido/);
  assert.match(page, /baja museográfica/);
  assert.match(page, /El acceso técnico no autoriza la salida de una obra/);
  assert.doesNotMatch(page, /acceso técnico de INSTITUVA IT/);
  assert.doesNotMatch(correction, /delete\s+from\s+public\.collection_items/i);
  assert.doesNotMatch(correction, /delete\s+from\s+public\.collection_photos/i);
  assert.doesNotMatch(correction, /delete\s+from\s+public\.collection_history/i);
});

test('la custodia de la obra cambia solo en la entrega completa y no se duplica', () => {
  assert.match(correction, /if dossier\.scope = 'completa'/);
  assert.match(correction, /devolucion_custodia/);
  assert.match(correction, /Fuera de custodia del museo/);
  assert.match(migration, /collection_return_one_complete/);
  assert.match(correction, /DUPLICATE_RETURN/);
  assert.match(correction, /DUPLICATE_COMPONENT/);
  assert.match(correction, /collection_return_component_once/);
  assert.match(correction, /PARTIAL_RETURN_MUST_NOT_CLOSE/);
  assert.match(correction, /idempotent/);
  const formalize = correction.slice(
    correction.indexOf('function public.collection_formalize_work_return'),
    correction.indexOf('function public.collection_correct_work_return')
  );
  assert.match(formalize, /procedure = 'ordinaria' and dossier\.scope = 'completa'/);
  assert.match(formalize, /collection_return_accession\(/);
  const custodyUpdate = formalize.slice(formalize.indexOf('set details'), formalize.indexOf('where id = item.id'));
  assert.match(custodyUpdate, /jsonb_set\(details, '\{custody\}'/);
  assert.doesNotMatch(custodyUpdate, /status/);
  assert.doesNotMatch(custodyUpdate, /accession_number/);
  const authorize = correction.slice(
    correction.indexOf('function public.collection_authorize_work_return'),
    correction.indexOf('function public.collection_formalize_work_return')
  );
  assert.match(authorize, /collections\.sign\.director/);
  assert.doesNotMatch(authorize, /system\.configure/);
});

test('el documento oficial y la consulta de solo lectura conservan el expediente', () => {
  assert.match(correction, /collection_return_document/);
  assert.match(correction, /collection_return_knowledge/);
  assert.match(correction, /security_invoker = true/);
  assert.match(correction, /grant select on public\.collection_return_knowledge/);
  assert.doesNotMatch(correction, /grant insert on public\.collection_return_knowledge/i);
  assert.doesNotMatch(correction, /instituva_ai_read_/);
  const correct = correction.slice(
    correction.indexOf('function public.collection_correct_work_return'),
    correction.indexOf('function public.collection_return_document')
  );
  assert.match(correct, /for update/);
  assert.doesNotMatch(correct, /update\s+public\.collection_return_dossiers/i);
  assert.doesNotMatch(correct, /update\s+public\.collection_accession_signatures/i);
  assert.match(correct, /collection_return_corrections/);
  assert.match(correct, /correccion_devolucion/);
  assert.match(documentScript, /Documento oficial de devolución/);
  assert.match(documentScript, /no transfiere ni extingue la titularidad/);
  assert.match(documentScript, /Correcciones posteriores/);
  assert.match(documentScript, /window\.print/);
  assert.match(service, /DUPLICATE_RETURN/);
  assert.match(service, /RETURN_DISPOSITION_FORBIDDEN/);
  assert.match(service, /DUPLICATE_COMPONENT/);
  assert.match(app, /devolucion-obras\.html": \(\) => canWriteCollections\(\)/);
  assert.match(app, /documento-devolucion\.html": \(\) => canReadCollections\(\)/);
  assert.match(rollback, /ROLLBACK_REFUSED_RETURN_HISTORY/);
  assert.doesNotMatch(rollback, /delete\s+from\s+public\.collection_items/i);
});
