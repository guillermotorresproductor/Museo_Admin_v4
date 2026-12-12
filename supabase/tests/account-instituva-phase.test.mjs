import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, root), 'utf8');
const migration = read('supabase/migrations/202612110001_account_instituva_enforcement.sql');
const rollback = read('scripts/202612110001_account_instituva_enforcement_rollback.sql');
const webhook = read('supabase/functions/stripe-subscription-webhook/index.ts');
const catalog = read('js/subscription-catalog.js');
const assistant = read('supabase/functions/instituva-ai-assistant/index.ts');
const agent = read('supabase/functions/instituva-ai-v2/agent.mjs');
const i18n = read('js/i18n.js');
const parsed = JSON.parse(catalog.slice(catalog.indexOf(' = ') + 3).trim().slice(0, -1));

test('el catálogo de módulos del servidor coincide con la copia comercial', () => {
  assert.equal(parsed.version, '2026-12-11.1');
  assert.equal(parsed.employeeAddOns, false);
  for (const plan of parsed.plans) {
    for (const module of plan.modules) {
      assert.match(migration, new RegExp(`\\('${plan.code}', '${module}'\\)`));
    }
    assert.equal(plan.modules.includes('rentals'), plan.code !== 'esencial');
  }
  assert.match(migration, /monthly_amount_cents = 100000/);
  assert.match(migration, /employee_limit = 10/);
  assert.match(migration, /monthly_amount_cents = 160000/);
  assert.match(migration, /employee_limit = 25/);
  assert.match(migration, /monthly_amount_cents = 250000/);
  assert.doesNotMatch(migration, /empleado adicional|80000|150000/i);
});

test('la reducción bloquea el cupo en la misma transacción y no asigna Esencial heredado', () => {
  const change = migration.slice(
    migration.indexOf('function public.subscription_change_plan'),
    migration.indexOf('function public.subscription_invoice_reconciliation')
  );
  const capacity = change.indexOf('SUBSCRIPTION_DOWNGRADE_CAPACITY');
  const legacy = change.indexOf('LEGACY_PLAN_COMPATIBILITY_REQUIRED');
  const lock = change.indexOf('for update');
  const employeeLock = change.search(/employee\.status = 'activo'\s+for update/);
  const write = change.indexOf('update public.museum_subscriptions');
  assert.ok(lock >= 0 && lock < write);
  assert.ok(employeeLock >= 0 && employeeLock < write);
  assert.ok(capacity >= 0 && capacity < write);
  assert.ok(legacy >= 0 && legacy < write);
  assert.match(change, /pg_advisory_xact_lock/);
  assert.match(change, /v_active > v_target/);
  assert.doesNotMatch(migration, /00000000-0000-0000-0000-000000000001/);
  assert.doesNotMatch(migration, /insert into public\.subscription_legacy_compatibility/i);
  assert.doesNotMatch(migration, /update\s+public\.employees/i);
  assert.doesNotMatch(migration, /delete\s+from\s+public\.(employees|collection_|finance_)/i);
});

test('empleados y módulos se deciden en el servidor sin abrir el acceso heredado', () => {
  const decision = migration.slice(
    migration.indexOf('function public.subscription_module_decision'),
    migration.indexOf('function public.subscription_assert_module')
  );
  assert.match(decision, /status = 'legacy_access'/);
  assert.match(decision, /return null/);
  assert.match(decision, /SUBSCRIPTION_MODULE_BLOCKED/);
  const seat = migration.slice(
    migration.indexOf('function public.subscription_assert_employee_seat'),
    migration.indexOf('function public.subscription_change_plan')
  );
  assert.match(seat, /for update/);
  assert.match(seat, /EMPLOYEE_SEAT_LIMIT/);
  assert.match(seat, /EMPLOYEE_LIMIT_UNSET/);
  assert.match(seat, /status = 'legacy_access'/);
  assert.match(migration, /before insert or update/);
  assert.doesNotMatch(migration, /before delete/i);
});

test('la factura institucional no se simula ni cobra', () => {
  assert.match(migration, /status in \('pending', 'paid', 'voided'\)/);
  assert.match(migration, /auth\.role\(\) is distinct from 'service_role'/);
  assert.match(migration, /ignored_museum_mismatch/);
  assert.match(migration, /stripe_invoice_id = p_invoice_id/);
  assert.doesNotMatch(migration, /finance_records|payment_intents|sk_live/i);
  assert.match(webhook, /subscription_record_stripe_invoice/);
  assert.match(webhook, /invoice\.paid/);
  assert.doesNotMatch(webhook, /sk_live|stripe\.com\/v1\/charges|paymentIntents/i);
  assert.match(rollback, /ROLLBACK_REFUSED_INSTITUTIONAL_INVOICE/);
});

test('cheque y transferencia comparten catálogo y no entran en Finanzas', () => {
  const channels = read('supabase/migrations/202612110002_commercial_invoice_channels.sql');
  assert.match(channels, /payment_channel in \('stripe', 'check', 'transfer'\)/);
  assert.match(channels, /INVOICE_DOCUMENT_IMMUTABLE/);
  assert.match(channels, /SUBSCRIPTION_INVOICE_DUPLICATE/);
  assert.match(channels, /subscription_register_manual_invoice/);
  assert.match(channels, /subscription_confirm_manual_payment/);
  assert.match(channels, /subscription_void_manual_invoice/);
  assert.match(channels, /duplicate_period/);
  assert.doesNotMatch(channels, /finance_records|finance_documents|sk_live|paymentIntents/i);
  assert.match(read('js/subscriptions.js'), /subscription_register_manual_invoice/);
  assert.doesNotMatch(read('js/subscriptions.js'), /\/rest\/v1\/finance_/);
});

test('las rentas de app_records usan la decisión del plan y el cambio de plan queda en una sola función', () => {
  const rentals = read('supabase/migrations/202612110003_app_record_rental_guard.sql');
  assert.match(rentals, /subscription_app_record_rental_guard/);
  assert.match(rentals, /subscription_module_decision\(v_museum, 'rentals'\)/);
  assert.match(rentals, /app_record_module/);
  assert.doesNotMatch(rentals, /update public\.app_records|delete from public\.app_records/i);
  assert.match(read('supabase/migrations/202612110001_account_instituva_enforcement.sql'), /LEGACY_PLAN_COMPATIBILITY_REQUIRED/);
  assert.match(read('supabase/migrations/202612110001_account_instituva_enforcement.sql'), /SUBSCRIPTION_DOWNGRADE_CAPACITY/);
  assert.match(read('supabase/migrations/202612080003_subscription_returns_corrections.sql'), /set status = v_status/);
  assert.doesNotMatch(read('supabase/migrations/202612080003_subscription_returns_corrections.sql'), /set plan_code/);
  assert.match(read('js/subscriptions.js'), /subscription_change_plan/);
  assert.doesNotMatch(read('js/subscriptions.js'), /\/rest\/v1\/museum_subscriptions/);
});

test('la facturación no sale en el snapshot ni en la IA sin permiso, y el período no copia la emisión', () => {
  const disclosure = read('supabase/migrations/202612110004_billing_disclosure_and_dates.sql');
  assert.match(disclosure, /v_billing := public.has_permission\('system.configure'\) is true/);
  assert.match(disclosure, /p_period_month <> date_trunc\('month', p_period_month\)::date/);
  assert.match(disclosure, /p_issued_on/);
  assert.doesNotMatch(disclosure, /date_trunc\('month', coalesce\(p_issued_on/);
  const ai = disclosure.slice(disclosure.indexOf('function public.instituva_ai_account_context'));
  assert.match(ai, /commercial_disclosed/);
  assert.doesNotMatch(ai, /subscription_invoices|stripe_invoice_id|original_base64|document_sha256/);
  assert.match(read('supabase/functions/stripe-subscription-webhook/index.ts'), /p_period_month/);
  assert.match(read('js/subscriptions.js'), /subscription_invoice_original/);
  assert.doesNotMatch(read('js/subscriptions.js'), /\/object\/public/);
});

test('el idioma y la IA usan la preferencia del servidor', () => {
  assert.match(migration, /preferred_language/);
  assert.match(migration, /function public.language_resolve/);
  assert.match(migration, /instituva_ai_account_context/);
  assert.doesNotMatch(migration, /navigator|Accept-Language/i);
  assert.match(i18n, /source: "profile"/);
  assert.match(i18n, /source: "fallback"/);
  assert.match(assistant, /instituva_ai_account_context/);
  assert.match(assistant, /No traduzcas nombres propios/);
  assert.match(agent, /commercial\?\.language==="en"/);
  assert.match(agent, /No traduzcas nombres propios/);
  assert.doesNotMatch(assistant, /sk_live|service_role key/i);
});


test('la búsqueda de cupos usa índice parcial por institución y conserva reversión', () => {
  assert.match(migration, /create index employees_account_active_museum_idx\s+on public\.employees \(museum_id\) where status = 'activo';/);
  assert.match(migration, /set local lock_timeout = '5s';/);
  assert.match(rollback, /drop index if exists public\.employees_account_active_museum_idx;/);
  assert.doesNotMatch(rollback, /drop table(?: if exists)? public\.employees\b/i);
});
