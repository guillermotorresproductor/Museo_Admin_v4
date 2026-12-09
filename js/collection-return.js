const returnProcedures = Object.freeze({
  ordinaria: 'Devolución ordinaria de un préstamo temporal. La titularidad sigue siendo externa.',
  custodia: 'Devolución de custodia de una donación o catalogación que aún no es propiedad del museo. No transfiere titularidad.',
  none: 'Este expediente no admite una devolución con las reglas vigentes.'
});

const returnBlocked = Object.freeze({
  RETURN_DISPOSITION_FORBIDDEN: 'La titularidad es del museo. Este módulo no dispone de la obra ni abre una baja museográfica.',
  DUPLICATE_RETURN: 'Ya existe una devolución completa formalizada. No se abre otra.',
  RETURN_NOT_READY: 'Este expediente no está listo para una devolución.'
});

let returnCase = null;
let returnDossier = null;
let returnEvidence = [];
let museumSignature;
let receiverSignature;

function returnSay(text) {
  const message = document.querySelector('#return-message');
  if (message) message.textContent = text || '';
}

function returnLines(rows) {
  const list = document.createElement('dl');
  rows.forEach(([term, value]) => {
    const row = document.createElement('div');
    const label = document.createElement('dt');
    label.textContent = term;
    const detail = document.createElement('dd');
    detail.textContent = value || 'No registrado';
    row.append(label, detail);
    list.append(row);
  });
  return list;
}

function rememberReturn(payload) {
  returnCase = payload;
  returnDossier = payload?.dossier || (payload?.dossiers || []).find((dossier) => dossier.status !== 'formalizada') || null;
  const host = document.querySelector('#return-case');
  const accession = payload.accession || {};
  const item = payload.item || {};
  host.hidden = false;
  host.replaceChildren();
  const title = document.createElement('h2');
  title.textContent = item.title || 'Obra sin ficha vinculada';
  host.append(title, returnLines([
    ['Museo', payload.museum_name],
    ['Ingreso', accession.file_number],
    ['Inventario', item.accession_number],
    ['Descripción', item.description],
    ['Modalidad', accession.modality],
    ['Titularidad', accession.ownership_status],
    ['Custodia del ingreso', accession.custody_status],
    ['Custodia de la obra', item.custody],
    ['Propietario o parte', accession.party_name],
    ['Procedimiento que corresponde', returnProcedures[payload.eligible_procedure] || returnBlocked[payload.blocked_reason] || payload.blocked_reason]
  ]));
  if (payload.blocked_reason && returnBlocked[payload.blocked_reason]) {
    const note = document.createElement('p');
    note.textContent = returnBlocked[payload.blocked_reason];
    host.append(note);
  }
  const delivered = (payload.dossiers || []).filter((dossier) => dossier.scope === 'parcial' && dossier.delivered_component);
  if (delivered.length) {
    const note = document.createElement('p');
    note.textContent = `Componentes ya registrados: ${delivered.map((dossier) => dossier.delivered_component).join(', ')}.`;
    host.append(note);
  }
  (payload.dossiers || []).forEach((dossier) => {
    if (dossier.status !== 'formalizada') return;
    const link = document.createElement('a');
    link.href = `documento-devolucion.html?devolucion=${encodeURIComponent(dossier.id)}`;
    link.textContent = `Documento ${dossier.file_number}`;
    host.append(link);
  });
  const form = document.querySelector('#return-form');
  const preparing = returnDossier?.status === 'preparacion';
  const canStart = payload.eligible_procedure && payload.eligible_procedure !== 'none' && !returnDossier;
  form.hidden = !(canStart || preparing);
  if (preparing) {
    form.elements.scope.value = returnDossier.scope;
    form.elements.reason.value = returnDossier.reason || '';
    form.elements.condition.value = returnDossier.condition || '';
    form.elements.notes.value = returnDossier.notes || '';
    form.elements.place.value = returnDossier.place || '';
    form.elements.returned_on.value = String(returnDossier.returned_on || '').slice(0, 10);
    form.elements.receiver.value = returnDossier.receiver_name || '';
    form.elements.capacity.value = returnDossier.receiver_capacity || 'propietario';
    form.elements.component.value = returnDossier.delivered_component || '';
    returnEvidence = Array.isArray(returnDossier.evidence) ? returnDossier.evidence : [];
  }
  syncReturnComponent(form);
  form.querySelector('button[type="submit"]').textContent = preparing ? 'Actualizar expediente' : 'Registrar expediente';
  document.querySelector('#return-procedure').textContent = returnProcedures[payload.eligible_procedure] || '';
  const canAuthorize = typeof hasPermission === 'function' && hasPermission('collections.sign.director');
  document.querySelector('#return-authorization').hidden = !returnDossier || returnDossier.status === 'formalizada' || !canAuthorize;
  document.querySelector('#return-authorization-note').textContent = 'La formalización espera la autorización del Director del Museo. El acceso técnico no autoriza esta entrega.';
  document.querySelector('#return-signatures').hidden = returnDossier?.status !== 'autorizada';
  if (returnDossier?.status === 'autorizada') {
    museumSignature?.setSigner('', 'representante_museo');
    receiverSignature?.setSigner(document.querySelector('#return-receiver')?.value || '', 'receptor_devolucion');
  }
  const formalized = (payload.dossiers || []).filter((dossier) => dossier.status === 'formalizada');
  const correction = document.querySelector('#return-correction');
  const correctionSelect = document.querySelector('#return-correction-dossier');
  const canCorrect = typeof canWriteCollections === 'function' && canWriteCollections();
  if (correction && correctionSelect) {
    correction.hidden = !formalized.length || !canCorrect;
    correctionSelect.replaceChildren();
    formalized.forEach((dossier) => {
      const option = document.createElement('option');
      option.value = dossier.id;
      option.textContent = dossier.file_number;
      correctionSelect.append(option);
    });
  }
  (payload.corrections || []).forEach((correctionRow) => {
    const note = document.createElement('p');
    note.textContent = `Corrección ${correctionRow.created_at || ''}: ${correctionRow.note || ''}`;
    host.append(note);
  });
}

function syncReturnComponent(form) {
  const partial = form.elements.scope.value === 'parcial';
  const field = document.querySelector('#return-component-field');
  if (field) field.hidden = !partial;
  form.elements.component.required = partial;
  if (!partial) form.elements.component.value = '';
}

async function findReturnAccession(query) {
  const value = query.trim();
  const byFile = await collectionRequest(`/rest/v1/collection_accessions?select=id&file_number=eq.${encodeURIComponent(value)}&limit=2`, undefined, 'GET');
  if (Array.isArray(byFile) && byFile.length === 1) return byFile[0].id;
  const items = await collectionRequest(`/rest/v1/collection_items?select=id&accession_number=eq.${encodeURIComponent(value)}&limit=2`, undefined, 'GET');
  if (!Array.isArray(items) || items.length !== 1) throw Error('No hay un expediente único con ese número.');
  const accessions = await collectionRequest(`/rest/v1/collection_accessions?select=id,status&collection_item_id=eq.${items[0].id}&order=created_at.desc`, undefined, 'GET');
  if (!Array.isArray(accessions) || !accessions.length) throw Error('La obra no tiene un expediente de ingreso.');
  return accessions[0].id;
}

async function loadReturnCase(accessionId) {
  const payload = await collectionRequest('/rest/v1/rpc/collection_return_case', { p_accession_id: accessionId });
  rememberReturn(payload);
}

async function storeReturnEvidence(item, files) {
  const stored = [];
  for (const file of files) {
    const photo = await collectionStorePhoto(item, file);
    stored.push({ path: photo.path, caption: file.name });
  }
  return stored;
}

function bindReturnModule() {
  if (!document.querySelector('#return-search')) return;
  museumSignature = new SignatureCapture(document.querySelector('[data-signature-museum]'), { signerRole: 'representante_museo' });
  receiverSignature = new SignatureCapture(document.querySelector('[data-signature-receiver]'), { signerRole: 'receptor_devolucion' });
  document.querySelector('#return-search').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await loadReturnCase(await findReturnAccession(event.currentTarget.elements.query.value));
      returnSay('');
    } catch (error) {
      returnSay(error.message || 'No se pudo recuperar el expediente.');
    }
  });
  document.querySelector('#return-scope')?.addEventListener('change', (event) => {
    syncReturnComponent(event.currentTarget.form);
  });
  document.querySelector('#return-correction-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const payload = await collectionRequest('/rest/v1/rpc/collection_correct_work_return', {
        p_id: form.elements.dossier.value,
        p_reason: form.elements.reason.value.trim(),
        p_note: form.elements.note.value.trim()
      });
      form.elements.reason.value = '';
      form.elements.note.value = '';
      rememberReturn(payload);
      returnSay('La corrección quedó en el historial. El documento original no se modificó.');
    } catch (error) {
      returnSay(error.message || 'No se pudo registrar la corrección.');
    }
  });
  document.querySelector('#return-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const item = returnCase?.item;
    if (!item?.id) return;
    try {
      const files = [...form.elements.photos.files];
      if (files.length) returnEvidence = await storeReturnEvidence(item, files);
      const fields = {
        p_scope: form.elements.scope.value,
        p_component: form.elements.scope.value === 'parcial' ? form.elements.component.value.trim() : null,
        p_reason: form.elements.reason.value.trim(),
        p_condition: form.elements.condition.value,
        p_notes: form.elements.notes.value.trim(),
        p_place: form.elements.place.value.trim(),
        p_returned_on: form.elements.returned_on.value,
        p_receiver_name: form.elements.receiver.value.trim(),
        p_receiver_capacity: form.elements.capacity.value,
        p_evidence: returnEvidence
      };
      const payload = returnDossier?.status === 'preparacion'
        ? await collectionRequest('/rest/v1/rpc/collection_update_work_return', { p_id: returnDossier.id, p_expected_version: returnDossier.version, ...fields })
        : await collectionRequest('/rest/v1/rpc/collection_prepare_work_return', { p_accession_id: returnCase.accession.id, p_procedure: returnCase.eligible_procedure, ...fields });
      rememberReturn(payload);
      returnSay(`Expediente ${payload.dossier.file_number} registrado. Falta la autorización correspondiente.`);
    } catch (error) {
      returnSay(error.message || 'No se pudo registrar la devolución.');
    }
  });
  document.querySelector('#return-authorize').addEventListener('click', async () => {
    if (!returnDossier?.id) return;
    try {
      const payload = await collectionRequest('/rest/v1/rpc/collection_authorize_work_return', {
        p_id: returnDossier.id,
        p_expected_version: returnDossier.version,
        p_note: document.querySelector('#return-auth-note').value.trim()
      });
      rememberReturn(payload);
      returnSay(payload.dossier.status === 'autorizada'
        ? 'La autorización del Director quedó registrada.'
        : 'La autorización no dejó el expediente listo para formalizar.');
    } catch (error) {
      returnSay(error.message || 'No se pudo registrar la autorización.');
    }
  });
  document.querySelector('#return-formalize').addEventListener('click', async () => {
    if (!returnDossier?.id) return;
    try {
      receiverSignature.setSigner(returnDossier?.receiver_name || document.querySelector('#return-receiver').value, 'receptor_devolucion');
      const museum = museumSignature.snapshot();
      const receiver = receiverSignature.snapshot();
      const payload = await collectionRequest('/rest/v1/rpc/collection_formalize_work_return', {
        p_id: returnDossier.id,
        p_expected_version: returnDossier.version,
        p_museum_method: museum.capture_method,
        p_museum_visual: museum.visual,
        p_receiver_method: receiver.capture_method,
        p_receiver_visual: receiver.visual
      });
      rememberReturn(payload);
      returnSay(payload.idempotent
        ? 'Esta entrega ya estaba formalizada.'
        : 'La entrega quedó formalizada. El historial de la obra se conserva.');
    } catch (error) {
      returnSay(error.message || 'No se pudo formalizar la entrega.');
    }
  });
  const requested = new URLSearchParams(location.search).get('expediente');
  if (requested) loadReturnCase(requested).catch((error) => returnSay(error.message));
}

document.addEventListener('DOMContentLoaded', async () => {
  for (let attempt = 0; attempt < 50 && typeof currentPermissionsLoaded === 'boolean' && !currentPermissionsLoaded; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  bindReturnModule();
});
