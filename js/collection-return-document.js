const returnDocumentProcedures = Object.freeze({
  ordinaria: 'Devolución de préstamo temporal',
  custodia: 'Devolución de custodia sin transferencia de titularidad'
});

function returnDocumentLines(rows) {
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

function returnSignatureFigure(signature) {
  const figure = document.createElement('figure');
  const caption = document.createElement('figcaption');
  caption.textContent = `${signature?.signer_name || 'Firma'} · ${signature?.signer_role || ''} · ${signature?.signed_at || ''}`;
  const dataUrl = signature?.visual?.raster?.dataUrl;
  if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/png;base64,')) {
    const image = document.createElement('img');
    image.alt = `Firma de ${signature.signer_name || 'la parte'}`;
    image.src = dataUrl;
    figure.append(image);
  }
  figure.append(caption);
  return figure;
}

function renderReturnDocument(host, printed) {
  const dossier = printed.dossier || {};
  host.replaceChildren();
  const header = document.createElement('header');
  const kicker = document.createElement('p');
  kicker.textContent = printed.museum_name || 'Museo';
  const title = document.createElement('h1');
  title.textContent = 'Documento oficial de devolución';
  header.append(kicker, title);
  const receipt = document.createElement('p');
  receipt.textContent = 'Constancia de recepción: quien firma como receptor reconoce haber recibido la obra descrita, en la condición y el lugar indicados. Esta constancia no transfiere ni extingue la titularidad.';
  host.append(header, returnDocumentLines([
    ['Expediente de devolución', dossier.file_number],
    ['Expediente de ingreso', printed.ingress_file_number],
    ['Número de inventario', printed.inventory_number],
    ['Obra', printed.title],
    ['Descripción', printed.description],
    ['Modalidad de ingreso', printed.modality],
    ['Procedimiento', returnDocumentProcedures[dossier.procedure] || dossier.procedure],
    ['Alcance', dossier.scope === 'parcial' ? 'Parcial' : 'Completa'],
    ['Componente entregado', dossier.scope === 'parcial' ? dossier.delivered_component : 'Entrega completa del expediente'],
    ['Titularidad', printed.ownership_status],
    ['Propietario o parte del ingreso', printed.party_name],
    ['Quien recibe', dossier.receiver_name],
    ['Capacidad de quien recibe', dossier.receiver_capacity === 'representante_autorizado' ? 'Representante autorizado' : 'Propietario'],
    ['Condición física', dossier.condition],
    ['Fecha de devolución', dossier.returned_on],
    ['Lugar de devolución', dossier.place],
    ['Observaciones', dossier.notes],
    ['Representante del museo', dossier.museum_representative_name],
    ['Cargo', dossier.museum_representative_title],
    ['Fecha de formalización', dossier.formalized_at],
    ['Custodia de la obra', printed.work_custody],
    ['Estado de la obra', printed.work_status]
  ]), receipt);
  const evidenceTitle = document.createElement('h2');
  evidenceTitle.textContent = 'Evidencia fotográfica';
  const evidence = document.createElement('ul');
  (printed.evidence || []).forEach((photo) => {
    const item = document.createElement('li');
    item.textContent = photo.caption || photo.path;
    evidence.append(item);
  });
  if (!printed.evidence?.length) {
    const empty = document.createElement('li');
    empty.textContent = 'Sin evidencia fotográfica adicional en este expediente.';
    evidence.append(empty);
  }
  host.append(evidenceTitle, evidence);
  const signatureTitle = document.createElement('h2');
  signatureTitle.textContent = 'Firmas';
  host.append(signatureTitle);
  (printed.signatures || []).forEach((signature) => host.append(returnSignatureFigure(signature)));
  const correctionTitle = document.createElement('h2');
  correctionTitle.textContent = 'Correcciones posteriores';
  const corrections = document.createElement('ol');
  (printed.corrections || []).forEach((correction) => {
    const item = document.createElement('li');
    item.textContent = `${correction.created_at || ''} · ${correction.actor_name || 'Responsable'} · ${correction.reason || ''} · ${correction.note || ''}`;
    corrections.append(item);
  });
  if (!printed.corrections?.length) {
    const empty = document.createElement('li');
    empty.textContent = 'No hay correcciones. El documento formalizado permanece como se firmó.';
    corrections.append(empty);
  }
  const preserved = document.createElement('p');
  preserved.textContent = 'Una corrección no sustituye el documento original, las firmas ni la evidencia de la entrega.';
  host.append(correctionTitle, corrections, preserved);
}

function bindReturnDocument() {
  const host = document.querySelector('#return-document');
  if (!host || typeof canReadCollections !== 'function' || !canReadCollections()) return;
  document.querySelector('#document-print').onclick = () => window.print();
  const id = new URLSearchParams(location.search).get('devolucion');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(id || ''))) {
    host.textContent = 'El documento se abre desde un expediente de devolución formalizado.';
    return;
  }
  collectionRequest('/rest/v1/rpc/collection_return_document', { p_id: id })
    .then((printed) => renderReturnDocument(host, printed))
    .catch((error) => {
      host.textContent = error.message || 'El documento se imprime cuando la devolución está formalizada.';
    });
}

document.addEventListener('DOMContentLoaded', bindReturnDocument);
