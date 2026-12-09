import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, root), 'utf8');
const migration = read('supabase/migrations/202612080001_museum_subscriptions.sql');
const correction = read('supabase/migrations/202612080003_subscription_returns_corrections.sql');
const rollback = read('scripts/202612080001_museum_subscriptions_rollback.sql');
const correctionRollback = read('scripts/202612080003_subscription_returns_corrections_rollback.sql');
const webhook = read('supabase/functions/stripe-subscription-webhook/index.ts');
const page = read('js/subscriptions.js');
const employees = read('js/services/supabase.js');
const statusFunction = read('supabase/functions/set-employee-status/index.ts');

test('el catálogo autorizado fija precio y cupo, sin gracia ni límites de otros sitios', () => {
  assert.match(migration, /'esencial', 'Esencial', 100000, 10/);
  assert.match(migration, /'profesional', 'Profesional', 160000, 25/);
  assert.match(migration, /'empresarial', 'Empresarial', 250000, null/);
  assert.match(migration, /code = 'esencial' and monthly_amount_cents = 100000 and employee_limit = 10/);
  assert.match(migration, /code = 'profesional' and monthly_amount_cents = 160000 and employee_limit = 25/);
  assert.match(migration, /p_custom_monthly_cents < 250000/);
  const executable = migration.replace(/--.*$/gm, '');
  assert.doesNotMatch(executable, /grace_period|trialing|storage_gb|ai_agents|empleado adicional/i);
  assert.doesNotMatch(executable, /80000|150000/);
});

test('los museos existentes quedan en acceso heredado y un plan no borra expedientes', () => {
  assert.match(migration, /'legacy_access', false/);
  assert.match(migration, /where not exists/);
  assert.match(migration, /museums_subscription_legacy/);
  assert.match(migration, /employees_subscription_seat/);
  assert.match(migration, /EMPLOYEE_SEAT_LIMIT/);
  assert.match(migration, /SUBSCRIPTION_NOT_ACTIVE/);
  assert.doesNotMatch(migration, /delete\s+from\s+public\.employees/i);
  assert.doesNotMatch(migration, /delete\s+from\s+public\.collection_/i);
  assert.match(migration, /has_permission\('system\.configure'\)/);
  assert.match(page, /p_custom_employee_limit: selected === 'empresarial'/);
  assert.match(employees, /EMPLOYEE_SEAT_LIMIT/);
  assert.match(employees, /EMPLOYEE_LIMIT_UNSET/);
  assert.match(statusFunction, /EMPLOYEE_SEAT_LIMIT/);
  assert.match(statusFunction, /EMPLOYEE_LIMIT_UNSET/);
});

test('el cupo se serializa y un museo nuevo no hereda legacy_access', () => {
  const seat = correction.slice(
    correction.indexOf('function public.subscription_assert_employee_seat'),
    correction.indexOf('function public.museums_subscription_legacy')
  );
  assert.match(seat, /for update/);
  assert.match(seat, /if not found then/);
  assert.match(seat, /SUBSCRIPTION_NOT_ACTIVE/);
  assert.match(seat, /status = 'legacy_access'/);
  assert.match(seat, /EMPLOYEE_LIMIT_UNSET/);
  assert.doesNotMatch(seat, /enforcement is not true/);
  const trigger = correction.slice(
    correction.indexOf('function public.museums_subscription_legacy'),
    correction.indexOf('function public.subscription_snapshot')
  );
  assert.match(trigger, /values \(new\.id, 'unsubscribed', true\)/);
  assert.doesNotMatch(trigger, /values \(new\.id, 'legacy_access'/);
  assert.doesNotMatch(correction, /update public\.museum_subscriptions\s+set status = 'unsubscribed'/i);
  assert.match(correctionRollback, /ROLLBACK_REFUSED_GOVERNANCE_CORRECTION/);
});

test('el webhook verifica la firma, ignora duplicados y no cobra', () => {
  assert.match(webhook, /stripe-signature/);
  assert.match(webhook, /HMAC/);
  assert.match(webhook, /SIGNATURE_WINDOW_SECONDS = 300/);
  assert.match(webhook, /subscription_apply_stripe_event/);
  assert.match(webhook, /metadata\.museum_id/);
  assert.doesNotMatch(webhook, /sk_live|stripe\.com\/v1\/charges|paymentIntents/i);
  assert.match(webhook, /p_event_created/);
  assert.match(correction, /on conflict \(id\) do nothing/);
  assert.match(correction, /auth\.role\(\) is distinct from 'service_role'/);
  assert.match(correction, /where stripe_subscription_id = p_subscription_id/);
  assert.doesNotMatch(
    correction.slice(correction.indexOf('function public.subscription_apply_stripe_event'), correction.indexOf('revoke all on function public.subscription_apply_stripe_event')),
    /where museum_id = p_museum_id and stripe_subscription_id/
  );
  assert.match(correction, /ignored_museum_mismatch/);
  assert.match(correction, /out_of_order/);
  assert.match(correction, /ignored_no_subscription/);
  assert.match(correction, /sub\.status = 'legacy_access'/);
  assert.doesNotMatch(correction, /instituva_ai_read_/);
  assert.match(rollback, /ROLLBACK_REFUSED_ACTIVE_SUBSCRIPTION/);
  assert.doesNotMatch(rollback, /delete\s+from\s+public\.employees/i);
});
