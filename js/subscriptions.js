function subscriptionMoney(cents, language) {
  if (cents == null || cents === '') return accountText(language, 'notContracted');
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(cents) / 100);
}

function subscriptionMessage(error) {
  const language = accountLanguage(accountSnapshot || { language: document.documentElement && document.documentElement.lang });
  const text = String(error?.message || error || '');
  const codes = [
    ['ENTERPRISE_MINIMUM', 'errEnterpriseMinimum'],
    ['EMPLOYEE_LIMIT_UNSET', 'errEmployeeLimitUnset'],
    ['SUBSCRIPTION_DOWNGRADE_CAPACITY', 'errDowngrade'],
    ['LEGACY_PLAN_COMPATIBILITY_REQUIRED', 'errLegacy'],
    ['SUBSCRIPTION_MODULE_BLOCKED', 'errModule'],
    ['SUBSCRIPTION_INVOICE_DUPLICATE', 'errDuplicate'],
    ['SUBSCRIPTION_CHANNEL_FORBIDDEN', 'errChannel'],
    ['SUBSCRIPTION_CATALOG_MISMATCH', 'errCatalog'],
    ['SUBSCRIPTION_PLAN_UNKNOWN', 'errPlanUnknown'],
    ['SUBSCRIPTION_REASON_REQUIRED', 'errReason'],
    ['SUBSCRIPTION_FORBIDDEN', 'errForbidden'],
    ['SUBSCRIPTION_PLAN_REQUIRED', 'errPlanRequired'],
    ['STRIPE_REFERENCE_INVALID', 'errStripeReference'],
    ['INVOICE_DOCUMENT_INVALID', 'errInvoiceInvalid'],
    ['INVOICE_PERIOD_INVALID', 'errInvoiceDate'],
    ['INVOICE_DATE_INVALID', 'errInvoiceDate'],
    ['SUBSCRIPTION_INVOICE_NOT_FOUND', 'errInvoiceMissing']
  ];
  for (const [code, key] of codes) if (text.includes(code)) return accountText(language, key);
  return accountText(language, 'errGeneric');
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
function accountModuleLabels(codes, language, version) {
  return codes.map(code => instituvaCommercialContext.moduleLabel(version,code,language));
}
function accountStatusLabel(language, status) {
  const key = { active: 'active', pending: 'pending', past_due: 'pastDue', canceled: 'canceled', legacy_access: 'legacy', unsubscribed: 'unsubscribed' }[status];
  return key ? accountText(language, key) : accountText(language, 'stateUnavailable');
}
function accountModulesMatch(serverModules, expectedModules) {
  if (!Array.isArray(serverModules)) return false;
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
function applyAccountChrome(language) {
  if (document.documentElement) document.documentElement.lang = language;
  const title = document.querySelector('title');
  if (title) title.textContent = accountText(language, 'pageTitle');
  if (typeof document.querySelectorAll !== 'function') return;
  for (const node of document.querySelectorAll('[data-i18n]')) {
    node.textContent = accountText(language, node.getAttribute('data-i18n'));
  }
}
async function accountOpenOriginal(invoiceId) {
  const file = await supabasePost('/rest/v1/rpc/subscription_invoice_original', { p_invoice_id: invoiceId });
  if (!file || typeof file.original_base64 !== 'string' || !file.media_type) throw new Error('SUBSCRIPTION_INVOICE_NOT_FOUND');
  const binary = atob(file.original_base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  const url = URL.createObjectURL(new Blob([bytes], { type: file.media_type }));
  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  if (!opened) throw new Error('viewInvoiceBlocked');
}
function accountInvoiceRows(host, language, invoices) {
  const table = accountElement('table', null, 'account-invoices');
  const header = table.createTHead().insertRow();
  for (const name of ['invoicePlan', 'invoiceIssued', 'invoicePeriod', 'invoicePrice', 'invoiceChannel', 'invoiceState', 'invoiceDocument']) {
    const th = accountElement('th', accountText(language, name)); th.scope = 'col'; header.append(th);
  }
  const body = table.createTBody();
  const rows = Array.isArray(invoices) ? invoices : [];
  if (!rows.length) {
    const td = body.insertRow().insertCell();
    td.colSpan = 7;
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
      row.insertCell().textContent = invoice.period_month || accountText(language, 'unavailable');
      row.insertCell().textContent = subscriptionMoney(invoice.amount_cents, language);
      row.insertCell().textContent = accountText(language, channelKey[invoice.payment_channel] || 'invoiceUnknownPlan');
      row.insertCell().textContent = accountText(language, statusKey[invoice.status] || 'stateUnavailable') + ' · ' + accountText(language, reconciliationKey[invoice.reconciliation] || 'invoiceMismatch');
      const documentCell = row.insertCell();
      if (invoice.id && invoice.has_original === true) {
        const button = accountElement('button', accountText(language, 'viewInvoice'), 'button secondary');
        button.type = 'button';
        button.addEventListener('click', () => {
          accountOpenOriginal(invoice.id).catch((error) => {
            const message = document.querySelector('#subscription-message');
            if (!message) return;
            message.textContent = error && error.message === 'viewInvoiceBlocked'
              ? accountText(language, 'viewInvoiceBlocked')
              : subscriptionMessage(error);
          });
        });
        documentCell.append(button);
      } else documentCell.textContent = accountText(language, 'noOriginal');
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
  applyAccountChrome(language);
  if (typeof currentPermissionsLoaded !== 'boolean' || !currentPermissionsLoaded || typeof hasPermission !== 'function' || !hasPermission('system.configure')) {
    accountSnapshot = null;
    host.textContent = accountText(language, 'forbidden');
    const controls = document.querySelector('#subscription-technical');
    if (controls) { controls.hidden = true; controls.open = false; }
    return;
  }
  if (!state || typeof state !== 'object') { accountSnapshot = null; host.textContent = accountText(language, 'reconcile'); const controls = document.querySelector('#subscription-technical'); if (controls) { controls.hidden = true; controls.open = false; } return; }
  accountSnapshot = state;
  const catalogValid = typeof instituvaCommercialContext !== 'undefined' && instituvaCommercialContext.accountMatches(state);
  const catalog = Array.isArray(state.catalog) ? state.catalog.filter(p => Object.hasOwn(accountPlanDescriptions, p.code)) : [];
  const title = document.querySelector('#subscription-title');
  const route = location.hash.slice(1);
  const selected = catalog.find(p => p.code === route);
  const billing = route === 'facturacion';
  const tech = document.querySelector('#subscription-technical');
  if (tech) {
    tech.hidden = !catalogValid || typeof hasPermission !== 'function' || !hasPermission('system.configure') || !!selected || billing;
    if (selected || billing) tech.open = false;
  }
  host.replaceChildren();
  if (title) title.textContent = selected ? accountText(language, 'planTitle') + (accountPlanDescriptions[selected.code].labels[language].name) : billing ? accountText(language, 'billingTitle') : accountText(language, 'accountTitle');
  if (selected || billing) host.append(accountLink(accountText(language, 'back'), '#cuenta'));
  if (billing) {
    if (state.billing_visible !== true) {
      host.append(accountElement('p', accountText(language, 'forbidden')));
      return;
    }
    const summary = accountElement('div', null, 'account-summary');
    summary.append(accountField(accountText(language, 'contractedPlan'), (Object.hasOwn(accountPlanDescriptions, state.plan_code) ? accountPlanDescriptions[state.plan_code].labels[language].name : accountText(language, 'unassigned'))), accountField(accountText(language, 'subscription'), accountStatusLabel(language, state.status)));
    host.append(summary, accountElement('h3', accountText(language, 'invoiceHistory')));
    accountInvoiceRows(host, language, state.invoices);
    return;
  }
  if (!catalogValid) {
    host.append(accountElement('p', accountText(language, 'reconcile')));
    if (state.billing_visible === true) host.append(accountLink(accountText(language, 'billingLink'), '#facturacion', 'account-link account-billing-link'));
    return;
  }
  const bound=state.catalog_binding_verified===true;
  const change=document.querySelector('#subscription-change');
  if(change&&bound)change.hidden=true;
  const baseCodes=catalog.find(p=>p.code==='esencial').modules;
  const additionalCodes=catalog.find(p=>p.code==='profesional').modules.filter(code=>!baseCodes.includes(code));
  const baseModules=accountModuleLabels(baseCodes,language,state.catalog_version);
  const additionalModules=accountModuleLabels(additionalCodes,language,state.catalog_version);
  if (selected) {
    const description = accountPlanDescriptions[selected.code].labels[language];
    const active = state.plan_code === selected.code;
    const expected = accountPlanDescriptions[selected.code];
    if (selected.monthly_amount_cents !== expected.monthlyCents || selected.employee_limit !== expected.employeeLimit || (selected.currency && selected.currency !== instituvaSubscriptionCatalog.currency)) {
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
      accountField(accountText(language, 'agents'), bound ? 'INSTITUVA IA' : description.agents),
      accountField(accountText(language, 'storage'), description.storage),
      accountField(accountText(language, 'support'), description.support),
      accountField(accountText(language, 'response'), description.response),
      accountField(accountText(language, 'backup'), description.backup),
      accountField(accountText(language, 'setup'), description.setup)
    );
    host.append(summary, accountElement('h3', accountText(language, 'included')));
    const list = accountElement('ul', null, 'account-features');
    const modules = accountModuleLabels(selected.modules,language,state.catalog_version);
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
    accountField(accountText(language, 'contractedPlan'), (Object.hasOwn(accountPlanDescriptions, state.plan_code) ? accountPlanDescriptions[state.plan_code].labels[language].name : accountText(language, 'unassigned'))),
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
      say(accountText(accountLanguage(state), 'languageSaved'));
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
      if (typeof instituvaCommercialContext === 'undefined' || !instituvaCommercialContext.accountMatches(fresh)) throw new Error('SUBSCRIPTION_CATALOG_MISMATCH');
      if (fresh.catalog_binding_verified===true) throw new Error('VERSIONED_TRANSITION_REQUIRED');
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
      say(accountText(accountLanguage(state), 'changeSaved'));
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
        p_issued_on: form.elements.issued.value,
        p_external_reference: form.elements.reference.value.trim(),
        p_filename: file.name,
        p_media_type: file.type,
        p_original_base64: btoa(binary),
        p_reason: form.elements.reason.value.trim()
      });
      renderSubscription(state);
      say(accountText(accountLanguage(state), 'invoiceSaved'));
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
      say(accountText(accountLanguage(state), 'linkSaved'));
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
