function subscriptionMoney(cents) {
  if (cents == null || cents === '') return 'No contratada';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(cents) / 100);
}

function subscriptionMessage(error) {
  const text = String(error?.message || error || '');
  if (text.includes('ENTERPRISE_MINIMUM')) return 'Empresarial se contrata desde $2,500.';
  if (text.includes('EMPLOYEE_LIMIT_UNSET')) return 'Empresarial no tiene todavía el cupo contratado. No hay altas hasta registrarlo.';
  if (text.includes('SUBSCRIPTION_PLAN_UNKNOWN')) return 'El plan no está en el catálogo autorizado.';
  if (text.includes('SUBSCRIPTION_REASON_REQUIRED')) return 'Indique el motivo del cambio.';
  if (text.includes('SUBSCRIPTION_FORBIDDEN')) return 'Solo el acceso técnico autorizado de INSTITUVA IT puede cambiar el plan.';
  if (text.includes('SUBSCRIPTION_PLAN_REQUIRED')) return 'Primero hay que registrar un plan. El acceso heredado no se vincula solo.';
  if (text.includes('STRIPE_REFERENCE_INVALID')) return 'La referencia de Stripe no tiene el formato esperado.';
  return text || 'No se pudo completar la operación de suscripción.';
}

function renderSubscription(state) {
  const host = document.querySelector('#subscription-state');
  if (!host) return;
  const hiringReasons = {
    EMPLOYEE_SEAT_LIMIT: 'El cupo de empleados activos está completo.',
    SUBSCRIPTION_NOT_ACTIVE: 'La suscripción no está activa.',
    EMPLOYEE_LIMIT_UNSET: 'Empresarial no tiene todavía el cupo contratado.'
  };
  const limit = state.employee_limit == null ? 'Según la configuración del contrato' : `Hasta ${state.employee_limit}`;
  const rows = [
    ['Estado', state.status === 'legacy_access' ? 'Acceso heredado, sin plan comercial asignado' : state.status === 'unsubscribed' ? 'Sin suscripción. Las altas están detenidas.' : (state.plan_name || state.status || 'Sin registro')],
    ['Mensualidad', state.plan_code === 'empresarial' && state.monthly_amount_cents == null ? 'Desde $2,500' : subscriptionMoney(state.monthly_amount_cents)],
    ['Empleados del plan', limit],
    ['Empleados activos', String(state.active_employees ?? 0)],
    ['Nuevas altas', state.hiring_allowed ? 'El servidor las admite' : (hiringReasons[state.hiring_block_reason] || state.hiring_block_reason || 'Detenidas por el servidor')],
    ['Referencia de Stripe', state.stripe_linked ? 'Vinculada' : 'Sin vincular']
  ];
  host.replaceChildren();
  const list = document.createElement('dl');
  rows.forEach(([term, value]) => {
    const row = document.createElement('div');
    const label = document.createElement('dt');
    label.textContent = term;
    const detail = document.createElement('dd');
    detail.textContent = value;
    row.append(label, detail);
    list.append(row);
  });
  host.append(list);
  const catalog = document.createElement('h3');
  catalog.textContent = 'Catálogo autorizado';
  host.append(catalog);
  const table = document.createElement('p');
  table.textContent = (state.catalog || []).map((plan) => {
    const seats = plan.employee_limit == null ? 'configuración personalizada' : `hasta ${plan.employee_limit} empleados`;
    const price = plan.code === 'empresarial' ? 'Desde $2,500' : subscriptionMoney(plan.monthly_amount_cents);
    return `${plan.display_name}: ${price}, ${seats}`;
  }).join(' · ');
  host.append(table);
}

async function loadSubscription() {
  const state = await supabasePost('/rest/v1/rpc/subscription_snapshot', {});
  renderSubscription(state);
  return state;
}

function bindSubscriptionAdmin() {
  const message = document.querySelector('#subscription-message');
  const say = (text) => { if (message) message.textContent = text || ''; };
  const technical = typeof hasPermission === 'function' && hasPermission('system.configure');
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
  Promise.all([loadSubscription(), whenAccessIsKnown()]).then(([state]) => {
    renderSubscription(state);
    bindSubscriptionAdmin();
  }).catch((error) => {
    const host = document.querySelector('#subscription-state');
    if (host) host.textContent = subscriptionMessage(error);
  });
});
