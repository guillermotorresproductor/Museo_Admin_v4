function subscriptionMoney(cents, language) {
  if (cents == null || cents === '') return accountText(language, 'notContracted');
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(cents) / 100);
}

function subscriptionMessage(error) {
  const text = String(error?.message || error || '');
  if (text.includes('ENTERPRISE_MINIMUM')) return 'Empresarial se contrata desde $2,500.';
  if (text.includes('EMPLOYEE_LIMIT_UNSET')) return 'Empresarial no tiene todavía el cupo contratado. No hay altas hasta registrarlo.';
  if (text.includes('SUBSCRIPTION_DOWNGRADE_CAPACITY')) return 'El cupo solicitado es inferior al número de empleados activos o no se pudo verificar. No se registró el cambio.';
  if (text.includes('LEGACY_PLAN_COMPATIBILITY_REQUIRED')) return 'Esencial no se asigna a un acceso heredado hasta validar la compatibilidad operacional. No se registró el cambio.';
  if (text.includes('SUBSCRIPTION_MODULE_BLOCKED')) return 'El plan vigente no incluye ese módulo. El servidor no registró la operación.';
  if (text.includes('SUBSCRIPTION_INVOICE_DUPLICATE')) return 'Ese periodo ya tiene una factura comercial abierta. No se registró otra.';
  if (text.includes('SUBSCRIPTION_CHANNEL_FORBIDDEN')) return 'Esa factura pertenece a la otra modalidad. No se mezcló el pago.';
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
function accountLanguage(state) {
  return state && state.language === 'en' ? 'en' : 'es';
}
function accountText(language, key) {
  return instituvaI18n.text('account', language === 'en' ? 'en' : 'es', key);
}
function accountModuleLabels(codes, language) {
  return codes.map(code => instituvaSubscriptionCatalog.modules[code][language === 'en' ? 'en' : 'es']);
}
function accountStatusLabel(language, status) {
  const key = { active: 'active', pending: 'pending', past_due: 'pastDue', canceled: 'canceled', legacy_access: 'legacy', unsubscribed: 'unsubscribed' }[status];
  return key ? accountText(language, key) : accountText(language, 'stateUnavailable');
}
function accountModulesMatch(serverModules, expectedModules) {
  if (!Array.isArray(serverModules)) return true;
  return serverModules.length === expectedModules.length && expectedModules.every(code => serverModules.includes(code));
}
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
function accountInvoiceRows(host, language, invoices) {
  const table = accountElement('table', null, 'account-invoices');
  const header = table.createTHead().insertRow();
  for (const name of ['invoicePlan', 'invoiceDate', 'invoicePrice', 'invoiceChannel', 'invoiceState', 'invoiceDocument']) {
    const th = accountElement('th', accountText(language, name)); th.scope = 'col'; header.append(th);
  }
  const body = table.createTBody();
  const rows = Array.isArray(invoices) ? invoices : [];
  if (!rows.length) {
    const td = body.insertRow().insertCell();
    td.colSpan = 6;
    td.textContent = accountText(language, 'invoiceEmpty');
  } else {
    const channelKey = { stripe: 'channelStripe', check: 'channelCheck', transfer: 'channelTransfer' };
    const statusKey = { pending: 'invoicePending', paid: 'invoicePaid', voided: 'invoiceVoided' };
    const reconciliationKey = { matched: 'invoiceMatched', amount_mismatch: 'invoiceMismatch', plan_unknown: 'invoiceUnknownPlan' };
    for (const invoice of rows) {
      const row = body.insertRow();
      const plan = accountPlanDescriptions[invoice.plan_code];
      row.insertCell().textContent = plan ? plan.labels[language].name : accountText(language, 'invoiceUnknownPlan');
      row.insertCell().textContent = invoice.issued_on || accountText(language, 'unavailable');
      row.insertCell().textContent = subscriptionMoney(invoice.amount_cents, language);
      row.insertCell().textContent = accountText(language, channelKey[invoice.payment_channel] || 'invoiceUnknownPlan');
      row.insertCell().textContent = accountText(language, statusKey[invoice.status] || 'stateUnavailable');
      row.insertCell().textContent = accountText(language, reconciliationKey[invoice.reconciliation] || 'invoiceMismatch');
    }
  }
  const wrap = accountElement('div', null, 'account-table-wrap');
  wrap.append(table);
  host.append(wrap);
}
function renderSubscription(state) {
  const host = document.querySelector('#subscription-state');
  if (!host) return;
  const language = accountLanguage(state);
  if (document.documentElement) document.documentElement.lang = language;
  if (typeof currentPermissionsLoaded !== 'boolean' || !currentPermissionsLoaded || typeof hasPermission !== 'function' || !hasPermission('system.configure')) {
    accountSnapshot = null;
    host.textContent = accountText(language, 'forbidden');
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
  if (title) title.textContent = selected ? accountText(language, 'planTitle') + (accountPlanDescriptions[selected.code].labels[language].name) : billing ? accountText(language, 'billingTitle') : accountText(language, 'accountTitle');
  if (selected || billing) host.append(accountLink(accountText(language, 'back'), '#cuenta'));
  if (billing) {
    const summary = accountElement('div', null, 'account-summary');
    summary.append(accountField(accountText(language, 'contractedPlan'), state.plan_name || accountText(language, 'unassigned')), accountField(accountText(language, 'subscription'), accountStatusLabel(language, state.status)));
    host.append(summary, accountElement('h3', accountText(language, 'invoiceHistory')));
    accountInvoiceRows(host, language, state.invoices);
    return;
  }
  const baseModules = accountModuleLabels(accountPlanDescriptions.esencial.modules, language);
  const additionalModules = accountModuleLabels(accountPlanDescriptions.profesional.modules.filter(code => !accountPlanDescriptions.esencial.modules.includes(code)), language);
  if (selected) {
    const description = accountPlanDescriptions[selected.code].labels[language];
    const active = state.plan_code === selected.code;
    const expected = accountPlanDescriptions[selected.code];
    if (selected.monthly_amount_cents !== expected.monthlyCents || selected.employee_limit !== expected.employeeLimit || (selected.currency && selected.currency !== instituvaSubscriptionCatalog.currency) || !accountModulesMatch(selected.modules, expected.modules)) {
      host.append(accountElement('p', accountText(language, 'reconcile')));
      return;
    }
    const summary = accountElement('div', null, 'account-summary');
    const amount = subscriptionMoney(selected.code === 'empresarial' && active && state.monthly_amount_cents != null ? state.monthly_amount_cents : selected.monthly_amount_cents, language);
    const price = (selected.code === 'empresarial' && !(active && state.monthly_amount_cents != null) ? accountText(language, 'from') : '') + amount;
    const seats = selected.employee_limit == null
      ? (active && state.employee_limit != null ? accountText(language, 'upToContracted') + state.employee_limit : accountText(language, 'byContract'))
      : accountText(language, 'upTo') + selected.employee_limit;
    summary.append(
      accountField(accountText(language, 'monthly'), price + accountText(language, 'perMonth')),
      accountField(accountText(language, 'employees'), seats),
      accountField(accountText(language, 'agents'), description.agents),
      accountField(accountText(language, 'storage'), description.storage),
      accountField(accountText(language, 'support'), description.support),
      accountField(accountText(language, 'response'), description.response),
      accountField(accountText(language, 'backup'), description.backup),
      accountField(accountText(language, 'setup'), description.setup)
    );
    host.append(summary, accountElement('h3', accountText(language, 'included')));
    const list = accountElement('ul', null, 'account-features');
    const modules = selected.code === 'esencial' ? baseModules : [...baseModules, ...additionalModules];
    if (selected.code === 'empresarial') modules.push(accountText(language, 'customConfiguration'), accountText(language, 'customIntegrations'), accountText(language, 'customDevelopment'));
    for (const name of [...modules, accountText(language, 'platformUpdates')]) list.append(accountElement('li', name));
    host.append(list);
    if (selected.code === 'esencial') {
      const excluded = accountElement('ul', null, 'account-excluded');
      for (const name of additionalModules) excluded.append(accountElement('li', name));
      host.append(accountElement('h3', accountText(language, 'higherPlans')), excluded);
    }
    host.append(accountElement('p', accountText(language, 'modulesNote'), 'account-muted'));
    if (active) host.append(accountElement('p', accountText(language, 'currentPlan') + ' · ' + accountStatusLabel(language, state.status)));
    else host.append(accountElement('p', accountText(language, 'askInstituva')));
    return;
  }
  host.append(accountElement('p', accountText(language, 'intro'), 'account-muted'));
  const grid = accountElement('div', null, 'account-plans');
  for (const plan of catalog) {
    const current = state.plan_code === plan.code;
    const card = accountElement('article', null, 'account-plan' + (current ? ' account-plan-current' : ''));
    card.append(accountElement('h3', accountPlanDescriptions[plan.code].labels[language].name));
    if (current) card.append(accountElement('span', accountText(language, 'currentPlan'), 'account-current-label'));
    card.append(accountElement('p', (plan.code === 'empresarial' ? accountText(language, 'from') : '') + subscriptionMoney(plan.monthly_amount_cents, language) + accountText(language, 'perMonth'), 'account-price'));
    card.append(accountElement('p', plan.employee_limit == null ? accountText(language, 'customCapacity') : accountText(language, 'upTo') + plan.employee_limit + accountText(language, 'employeesUnit'), 'account-muted'));
    card.append(accountLink(accountText(language, 'viewPlan'), '#' + plan.code, 'account-link account-plan-link'));
    grid.append(card);
  }
  if (!catalog.length) host.append(accountElement('p', accountText(language, 'catalogUnavailable')));
  else host.append(grid);
  const summary = accountElement('div', null, 'account-summary');
  const activeText = state.active_employees == null
    ? accountText(language, 'unavailable')
    : String(state.active_employees) + (state.employee_limit == null ? '' : accountText(language, 'of') + state.employee_limit);
  summary.append(
    accountField(accountText(language, 'contractedPlan'), state.plan_name || accountText(language, 'unassigned')),
    accountField(accountText(language, 'state'), accountStatusLabel(language, state.status)),
    accountField(accountText(language, 'activeEmployees'), activeText)
  );
  host.append(summary);
  if (state.hiring_allowed === false) {
    const message = state.hiring_block_reason === 'EMPLOYEE_SEAT_LIMIT' ? accountText(language, 'seatFull') : accountText(language, 'hiringStopped');
    host.append(accountElement('p', message, 'account-muted'));
  }
  if (state.language_explicit === false) {
    const browser = typeof navigator === 'object' ? instituvaI18n.suggestion({ explicit: null, museum: language, browser: navigator.language }) : null;
    if (browser) host.append(accountElement('p', accountText(language, 'suggest'), 'account-muted'));
  }
  host.append(accountLink(accountText(language, 'billingLink'), '#facturacion', 'account-link account-billing-link'));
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
  document.querySelector('#subscription-manual').hidden = !technical;
  const plan = document.querySelector('#subscription-plan');
  const enterprise = document.querySelector('#subscription-enterprise');
  const toggle = () => { enterprise.hidden = plan.value !== 'empresarial'; };
  plan?.addEventListener('change', toggle);
  toggle();
  document.querySelector('#subscription-language')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      if (!currentPermissionsLoaded || !hasPermission('system.configure')) throw new Error('SUBSCRIPTION_FORBIDDEN');
      await supabasePost('/rest/v1/rpc/language_set_preference', { p_language: form.elements.language.value });
      const state = await loadSubscription();
      renderSubscription(state);
      say(state.language === 'en' ? 'Language saved for this profile.' : 'El idioma quedó guardado en el perfil.');
    } catch (error) {
      say(subscriptionMessage(error));
    }
  });
  const languageForm = document.querySelector('#subscription-language');
  if (languageForm && technical) {
    languageForm.hidden = false;
    if (accountSnapshot && accountSnapshot.language === 'en') languageForm.elements.language.value = 'en';
  }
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
      if (targetLimit == null || !Number.isInteger(targetLimit) || !Number.isInteger(fresh.active_employees) || fresh.active_employees > targetLimit) throw new Error('SUBSCRIPTION_DOWNGRADE_CAPACITY');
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
  document.querySelector('#subscription-manual-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.original.files && form.elements.original.files[0];
    try {
      if (!currentPermissionsLoaded || !hasPermission('system.configure')) throw new Error('SUBSCRIPTION_FORBIDDEN');
      if (!file) throw new Error('INVOICE_DOCUMENT_INVALID');
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (const byte of bytes) binary += String.fromCharCode(byte);
      const state = await supabasePost('/rest/v1/rpc/subscription_register_manual_invoice', {
        p_channel: form.elements.channel.value,
        p_amount_cents: Number(form.elements.amount.value),
        p_period_month: form.elements.period.value + '-01',
        p_external_reference: form.elements.reference.value.trim(),
        p_filename: file.name,
        p_media_type: file.type,
        p_original_base64: btoa(binary),
        p_reason: form.elements.reason.value.trim()
      });
      renderSubscription(state);
      say('La factura institucional quedó registrada. El documento original no se sustituye y no se mezcló con Finanzas.');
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
