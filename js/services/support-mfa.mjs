export async function verifySupportFactor(session, authRequest, doc = document) {
  const user = await authRequest('/user');
  if (user.id !== session.user.id) throw new Error('Cuenta incorrecta.');
  let factor = user.factors?.find(item => item.factor_type === 'totp' && item.status === 'verified');
  let enrollment;
  if (!factor) {
    enrollment = await authRequest('/factors', { factor_type: 'totp', issuer: 'INSTITUVA' });
    factor = enrollment;
  }
  const path = '/factors/' + encodeURIComponent(factor.id);
  const dialog = doc.createElement('dialog');
  const form = doc.createElement('form');
  const label = doc.createElement('label');
  const code = doc.createElement('input');
  const confirm = doc.createElement('button');
  const cancel = doc.createElement('button');
  const status = doc.createElement('p');
  label.textContent = 'Código de tu aplicación de autenticación';
  code.required = true;
  code.pattern = '[0-9]{6}';
  code.inputMode = 'numeric';
  code.autocomplete = 'one-time-code';
  label.append(code);
  confirm.textContent = 'Verificar';
  cancel.type = 'button';
  cancel.textContent = 'Cancelar';
  if (enrollment) {
    const setup = doc.createElement('p');
    setup.textContent = 'Agrega esta clave a tu aplicación de autenticación: ' + enrollment.totp.secret;
    form.append(setup);
  }
  status.setAttribute('role', 'status');
  form.append(label, confirm, cancel, status);
  dialog.append(form);
  doc.body.append(dialog);
  try {
    return await new Promise((resolve, reject) => {
      const abort = () => reject(new Error('Verificación cancelada.'));
      cancel.onclick = abort;
      dialog.oncancel = abort;
      form.onsubmit = async event => {
        event.preventDefault();
        if (confirm.disabled) return;
        confirm.disabled = true;
        try {
          const challenge = await authRequest(path + '/challenge', {});
          const verified = await authRequest(path + '/verify', { challenge_id: challenge.id, code: code.value });
          if (!verified.access_token || !verified.refresh_token || verified.user?.id !== user.id)
            throw new Error('Sesión inválida.');
          resolve(verified);
        } catch {
          status.textContent = 'No se pudo verificar el código. Inténtalo nuevamente.';
          code.value = '';
          code.focus();
        } finally {
          confirm.disabled = false;
        }
      };
      dialog.showModal();
      code.focus();
    });
  } finally {
    dialog.remove();
  }
}
