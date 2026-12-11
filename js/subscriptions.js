function subscriptionMoney(cents) {
  if (cents == null || cents === '') return 'No contratada';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(cents) / 100);
}

function subscriptionMessage(error) {
  const text = String(error?.message || error || '');
  if (text.includes('ENTERPRISE_MINIMUM')) return 'Empresarial se contrata desde $2,500.';
  if (text.includes('EMPLOYEE_LIMIT_UNSET')) return 'Empresarial no tiene todavía el cupo contratado. No hay altas hasta registrarlo.';
  if (text.includes('SUBSCRIPTION_DOWNGRADE_CAPACITY')) return 'El cupo solicitado es inferior al número de empleados activos o no se pudo verificar. No se registró el cambio.';
  if (text.includes('SUBSCRIPTION_CATALOG_MISMATCH')) return 'El catálogo requiere conciliación. No se registró el cambio.';
  if (text.includes('SUBSCRIPTION_PLAN_UNKNOWN')) return 'El plan no está en el catálogo autorizado.';
  if (text.includes('SUBSCRIPTION_REASON_REQUIRED')) return 'Indique el motivo del cambio.';
  if (text.includes('SUBSCRIPTION_FORBIDDEN')) return 'Solo el acceso técnico autorizado de INSTITUVA IT puede cambiar el plan.';
  if (text.includes('SUBSCRIPTION_PLAN_REQUIRED')) return 'Primero hay que registrar un plan. El acceso heredado no se vincula solo.';
  if (text.includes('STRIPE_REFERENCE_INVALID')) return 'La referencia de Stripe no tiene el formato esperado.';
  return text || 'No se pudo completar la operación de suscripción.';
}

// Prices and seat limits are always supplied by subscription_snapshot.
// Generated commercial manifest (version pinned); runtime price/capacity remain server-authoritative.
const accountPlanDescriptions = Object.fromEntries(instituvaSubscriptionCatalog.plans.map(p => [p.code, p]));
const accountModuleLabels = codes => codes.map(code => instituvaSubscriptionCatalog.modules[code].es);
const accountBaseModules = accountModuleLabels(accountPlanDescriptions.esencial.modules);
const accountAdditionalModules = accountModuleLabels(accountPlanDescriptions.profesional.modules.filter(code => !accountPlanDescriptions.esencial.modules.includes(code)));
const accountStatusLabels = Object.freeze({ active: 'Activa', pending: 'Pendiente de activación', past_due: 'Pago vencido', canceled: 'Inactiva', legacy_access: 'Acceso heredado · sin plan asignado', unsubscribed: 'Sin suscripción' });
let accountSnapshot = null;
function accountElement(tag, value, className) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (value != null) el.textContent = String(value);
  return el;
}
function accountLink(label, target, className) {
  const link = accountElement('a', label, className || 'account-link');
  link.href = target;
  return link;
}
function accountField(label, value) {
  const cell = accountElement('div', null, 'account-field');
  cell.append(accountElement('span', label), accountElement('strong', value));
  return cell;
}
function renderSubscription(state) {
  const host = document.querySelector('#subscription-state');
  if (!host) return;
  if (typeof currentPermissionsLoaded !== 'boolean' || !currentPermissionsLoaded || typeof hasPermission !== 'function' || !hasPermission('system.configure')) {
    accountSnapshot = null;
    host.textContent = 'Su perfil no autoriza consultar esta cuenta.';
    const controls = document.querySelector('#subscription-technical');
    if (controls) { controls.hidden = true; controls.open = false; }
    return;
  }
  accountSnapshot = state;
  const catalog = Array.isArray(state.catalog) ? state.catalog.filter(p => Object.hasOwn(accountPlanDescriptions, p.code)) : [];
  const title = document.querySelector('#subscription-title');
  const route = location.hash.slice(1);
  const selected = catalog.find(p => p.code === route);
  const billing = route === 'facturacion';
  const tech = document.querySelector('#subscription-technical');
  if (tech) {
    tech.hidden = typeof hasPermission !== 'function' || !hasPermission('system.configure') || !!selected || billing;
    if (selected || billing) tech.open = false;
  }
  host.replaceChildren();
  if (title) title.textContent = selected ? 'Plan ' + selected.display_name : billing ? 'Facturación' : 'Cuenta INSTITUVA';
  if (selected || billing) host.append(accountLink('← Cuenta INSTITUVA', '#cuenta'));
  if (billing) {
    const summary = accountElement('div', null, 'account-summary');
    summary.append(accountField('Plan contratado', state.plan_name || 'Sin plan asignado'), accountField('Suscripción', accountStatusLabels[state.status] || 'Estado no disponible'));
    host.append(summary, accountElement('h3', 'Historial de facturas'));
    const table = accountElement('table', null, 'account-invoices');
    const header = table.createTHead().insertRow();
    for (const name of ['Plan', 'Fecha', 'Precio', 'Estado de factura', 'Factura']) {
      const th = accountElement('th', name); th.scope = 'col'; header.append(th);
    }
    const td = table.createTBody().insertRow().insertCell();
    td.colSpan = 5; td.textContent = 'Consulta de facturas pendiente de integración. No hay información verificada disponible en esta pantalla.';
    const wrap = accountElement('div', null, 'account-table-wrap'); wrap.append(table); host.append(wrap);
    return;
  }
  if (selected) {
    const description = accountPlanDescriptions[selected.code].labels.es;
    const active = state.plan_code === selected.code;
    const expected = accountPlanDescriptions[selected.code];
    if (selected.monthly_amount_cents !== expected.monthlyCents || selected.employee_limit !== expected.employeeLimit || (selected.currency && selected.currency !== instituvaSubscriptionCatalog.currency)) {
      host.append(accountElement('p', 'El catálogo comercial requiere conciliación con el servidor. Consulta con INSTITUVA antes de cambiar de plan.'));
      return;
    }
    const summary = accountElement('div', null, 'account-summary');
    const price = selected.code === 'empresarial' ? (active && state.monthly_amount_cents != null ? subscriptionMoney(state.monthly_amount_cents) : 'Desde ' + subscriptionMoney(selected.monthly_amount_cents)) : subscriptionMoney(selected.monthly_amount_cents);
    summary.append(accountField('Mensualidad', price + ' / mes'), accountField('Empleados', selected.employee_limit == null ? (active && state.employee_limit != null ? 'Hasta ' + state.employee_limit : 'Según contrato') : 'Hasta ' + selected.employee_limit), accountField('Agentes IA', description.agents), accountField('Almacenamiento', description.storage), accountField('Soporte técnico', description.support), accountField('Respuesta inicial anunciada', description.response), accountField('Respaldo anunciado', description.backup), accountField('Implementación inicial', description.setup));
    host.append(summary, accountElement('h3', 'Módulos incluidos en el catálogo comercial'));
    const list = accountElement('ul', null, 'account-features');
    const modules = selected.code === 'esencial' ? accountBaseModules : [...accountBaseModules, ...accountAdditionalModules];
    if (selected.code === 'empresarial') modules.push('Configuración personalizada', 'Integraciones según contrato', 'Desarrollo según alcance contratado');
    for (const name of [...modules, 'Actualizaciones de la plataforma']) list.append(accountElement('li', name));
    host.append(list);
    if (selected.code === 'esencial') {
      const excluded = accountElement('ul', null, 'account-excluded');
      for (const name of accountAdditionalModules) excluded.append(accountElement('li', name));
      host.append(accountElement('h3', 'Disponibles en planes superiores'), excluded);
    }
    host.append(accountElement('p', 'Los módulos anunciados no modifican los permisos del usuario. La activación y las capacidades efectivas requieren validación del servidor.', 'account-muted'));
    if (active) host.append(accountElement('p', 'Plan contratado · ' + (accountStatusLabels[state.status] || 'Estado no disponible')));
    else host.append(accountElement('p', 'Para solicitar un cambio de plan, comunícate con INSTITUVA. No se genera un cargo al consultar.'));
    return;
  }
  host.append(accountElement('p', 'Administra tu plan institucional.', 'account-muted'));
  const grid = accountElement('div', null, 'account-plans');
  for (const plan of catalog) {
    const current = state.plan_code === plan.code;
    const card = accountElement('article', null, 'account-plan' + (current ? ' account-plan-current' : ''));
    card.append(accountElement('h3', plan.display_name));
    if (current) card.append(accountElement('span', 'Plan contratado', 'account-current-label'));
    card.append(accountElement('p', (plan.code === 'empresarial' ? 'Desde ' : '') + subscriptionMoney(plan.monthly_amount_cents) + ' / mes', 'account-price'));
    card.append(accountElement('p', plan.employee_limit == null ? 'Capacidad personalizada' : 'Hasta ' + plan.employee_limit + ' empleados', 'account-muted'));
    card.append(accountLink('Ver plan', '#' + plan.code, 'account-link account-plan-link'));
    grid.append(card);
  }
  if (!catalog.length) host.append(accountElement('p', 'Catálogo no disponible.'));
  else host.append(grid);
  const summary = accountElement('div', null, 'account-summary');
  summary.append(accountField('Plan contratado', state.plan_name || 'Sin plan asignado'), accountField('Estado', accountStatusLabels[state.status] || 'Estado no disponible'), accountField('Empleados activos', state.active_employees == null ? 'No disponible' : String(state.active_employees) + (state.employee_limit == null ? '' : ' de ' + state.employee_limit)));
  host.append(summary);
  if (state.hiring_allowed === false) {
    const message = state.hiring_block_reason === 'EMPLOYEE_SEAT_LIMIT' ? 'Capacidad alcanzada. Para incorporar más empleados se requiere el plan correspondiente.' : 'Las nuevas altas están detenidas por el servidor.';
    host.append(accountElement('p', message, 'account-muted'));
  }
  host.append(accountLink('Facturación →', '#facturacion', 'account-link account-billing-link'));
}

async function loadSubscription() {
  const state = await supabasePost('/rest/v1/rpc/subscription_snapshot', {});
  return state;
}

function bindSubscriptionAdmin() {
  const message = document.querySelector('#subscription-message');
  const say = (text) => { if (message) message.textContent = text || ''; };
  const technical = typeof hasPermission === 'function' && hasPermission('system.configure');
  document.querySelector('#subscription-technical').hidden = !technical || !['', '#cuenta'].includes(location.hash);
  document.querySelector('#subscription-change').hidden = !technical;
  document.querySelector('#subscription-link').hidden = !technical;
  const plan = document.querySelector('#subscription-plan');
  const enterprise = document.querySelector('#subscription-enterprise');
  const toggle = () => { enterprise.hidden = plan.value !== 'empresarial'; };
  plan?.addEventListener('change', toggle);
  toggle();
  document.querySelector('#subscription-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const selected = form.elements.plan.value;
    try {
      if (!currentPermissionsLoaded || !hasPermission('system.configure')) throw new Error('SUBSCRIPTION_FORBIDDEN');
      // A fresh read catches obvious capacity conflicts. The database still needs an atomic downgrade guard.
      const fresh = await loadSubscription();
      const contracted = fresh.catalog?.find(item => item.code === selected);
      if (!contracted || !Object.hasOwn(accountPlanDescriptions, selected)) throw new Error('SUBSCRIPTION_PLAN_UNKNOWN');
      const expected = accountPlanDescriptions[selected];
      if (contracted.monthly_amount_cents !== expected.monthlyCents || contracted.employee_limit !== expected.employeeLimit) throw new Error('SUBSCRIPTION_CATALOG_MISMATCH');
      const targetLimit = selected === 'empresarial' ? (form.elements.seats.value !== '' ? Number(form.elements.seats.value) : null) : contracted.employee_limit;
      if (targetLimit != null && (!Number.isInteger(targetLimit) || !Number.isInteger(fresh.active_employees) || fresh.active_employees > targetLimit)) throw new Error('SUBSCRIPTION_DOWNGRADE_CAPACITY');
      if (!currentPermissionsLoaded || !hasPermission('system.configure')) throw new Error('SUBSCRIPTION_FORBIDDEN');
      const state = await supabasePost('/rest/v1/rpc/subscription_change_plan', {
        p_plan_code: selected,
        p_custom_employee_limit: selected === 'empresarial' && form.elements.seats.value !== '' ? Number(form.elements.seats.value) : null,
        p_custom_monthly_cents: selected === 'empresarial' && form.elements.monthly.value !== '' ? Number(form.elements.monthly.value) : null,
        p_reason: form.elements.reason.value.trim()
      });
      renderSubscription(state);
      say('El servidor registró el cambio. No se eliminó ningún expediente.');
    } catch (error) {
      say(subscriptionMessage(error));
    }
  });
  document.querySelector('#subscription-link-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      if (!currentPermissionsLoaded || !hasPermission('system.configure')) throw new Error('SUBSCRIPTION_FORBIDDEN');
      const state = await supabasePost('/rest/v1/rpc/subscription_link_stripe', {
        p_customer_id: form.elements.customer.value.trim(),
        p_subscription_id: form.elements.subscription.value.trim(),
        p_reason: form.elements.reason.value.trim()
      });
      renderSubscription(state);
      say('La referencia quedó vinculada. No se envió un cobro.');
    } catch (error) {
      say(subscriptionMessage(error));
    }
  });
}

async function whenAccessIsKnown() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (typeof currentPermissionsLoaded === 'boolean' && currentPermissionsLoaded) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!document.querySelector('#subscription-state')) return;
  whenAccessIsKnown().then(async () => {
    if (typeof currentPermissionsLoaded !== 'boolean' || !currentPermissionsLoaded || typeof hasPermission !== 'function' || !hasPermission('system.configure')) throw new Error('SUBSCRIPTION_FORBIDDEN');
    const state = await loadSubscription();
    renderSubscription(state);
    bindSubscriptionAdmin();
    window.addEventListener('hashchange', () => { if (accountSnapshot) renderSubscription(accountSnapshot); });
  }).catch((error) => {
    const host = document.querySelector('#subscription-state');
    if (host) host.textContent = subscriptionMessage(error);
  });
});
