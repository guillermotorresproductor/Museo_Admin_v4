// Approved-source incident runbooks for INSTITUVA operations.
// Guidance only: these are NOT live diagnoses or permissions to make changes.
// Each historical source must be distinguished from actual deployed behavior.
export type IncidentRunbook = {
 id:string; title:string; keywords:readonly string[]; source:string; commit:string;
 symptoms:string; verify:readonly string[]; safeActions:readonly string[]; uncertainty:string;
};
const MAIN_SNAPSHOT="a5c9cf42ab98c0af17fa3e5e18eae104e81ecde2";
export const INCIDENT_RUNBOOKS:readonly IncidentRunbook[]=[
 {id:"attendance-open",title:"Jornada abierta o ponches bloqueados",
  keywords:["ponche","ponchar","jornada abierta","entrada","salida","almuerzo","asistencia"],
  source:"docs/HORARIOS_CRITERIOS_ACEPTACION.md",commit:MAIN_SNAPSHOT,
  symptoms:"Una jornada sin cierre o una secuencia de eventos puede requerir revisión; el síntoma por sí solo no demuestra la causa.",
  verify:["Consultar historial autorizado de ponches y la fecha de la incidencia","Distinguir turno programado de marcaciones efectivas y eventos reemplazados","Confirmar quién tiene autorización vigente de corrección antes de escalar"],
  safeActions:["Documentar fecha, pantalla, mensaje de error y evidencia comprobable","Solicitar revisión al responsable autorizado sin inventar horas ni modificar eventos desde la IA"],
  uncertainty:"El procedimiento no comprueba en vivo cuál marcación está defectuosa."},
 {id:"schedules",title:"Turnos no visibles, borradores o publicación",
  keywords:["horario","horarios","turno","turnos","publicar","borrador","mi espacio"],
  source:"docs/HORARIOS_PUBLICACION_TRANSACCIONAL.md",commit:MAIN_SNAPSHOT,
  symptoms:"Un borrador no publicado no equivale a un turno visible para el empleado; el documento citado es diseño, no prueba de despliegue.",
  verify:["Comprobar si los turnos tienen estado publicado en la versión efectivamente desplegada","Confirmar permiso schedules.manage y el museo autorizado","Revisar conflictos de fechas, jornada semanal o solapamientos sin editar"],
  safeActions:["Remitir a administración competente para revisar publicación y bitácora","No ejecutar RPC antiguas ni publicar lotes sin las validaciones vigentes"],
  uncertainty:"La especificación de publicación transaccional no certifica que esté instalada."},
 {id:"finance-budget",title:"Presupuesto que no coincide con el resumen",
  keywords:["finanzas","presupuesto","balance","gasto","ingreso","total","categoría","categoria","importe"],
  source:"docs/finance-production-recovery.md",commit:MAIN_SNAPSHOT,
  symptoms:"Una diferencia puede relacionarse con año fiscal, clasificación, celdas ausentes o doble conteo; no se puede atribuir sin cotejar registros.",
  verify:["Confirmar museo, año fiscal y si son cifras presupuestadas o movimientos reales","Comparar valores guardados, categorías, partidas excluidas y totales en centavos","Verificar que nómina y beneficios no se contabilicen dos veces"],
  safeActions:["Generar comparación de solo lectura con registros originales por un usuario autorizado","Escalar diferencias documentadas; no modificar importes ni sembrar proyecciones"],
  uncertainty:"Una suma presupuestaria no demuestra pagos realizados ni conciliación bancaria."},
 {id:"finance-checks",title:"Factura, cheque o pago sin conciliación",
  keywords:["factura","facturas","cheque","cheques","pago","conciliación","conciliacion"],
  source:"docs/INSTITUVA_V4.1_BASELINE.md",commit:MAIN_SNAPSHOT,
  symptoms:"La existencia de un cheque o factura no demuestra que una obligación esté pagada o conciliada.",
  verify:["Distinguir estado del cheque, obligación de la factura y vínculo verificable","Consultar documentación autorizada en Finanzas y bitácora cuando el permiso lo permita","Confirmar fecha, valor y estado sin inferir movimientos bancarios"],
  safeActions:["Solicitar cotejo manual al personal autorizado antes de efectuar correcciones","No marcar como pagado, emitir cheques ni anular desde el asistente"],
  uncertainty:"Sin registros de pagos autorizados no se puede determinar conciliación."},
 {id:"collections",title:"Pieza, foto o historial de colección",
  keywords:["colección","colecciones","pieza","piezas","foto","fotografía","inventario museográfico","prestamo","préstamo"],
  source:"docs/COLLECTIONS_RECOVERY_20260917.md",commit:MAIN_SNAPSHOT,
  symptoms:"Una pieza no visible puede deberse a consulta, clasificación o acceso; no presupone pérdida de información.",
  verify:["Comprobar museo y permiso collections.read antes de buscar expediente","Revisar número de pieza, registro, ubicación e historial desde la interfaz autorizada","Separar titularidad, custodia y préstamo; verificar que una foto no esté simplemente protegida"],
  safeActions:["Escalar al responsable de Colecciones con identificador y evidencia, sin divulgar fotos privadas","No borrar, reasignar, importar ni sobrescribir expedientes"],
  uncertainty:"La documentación histórica no acredita el estado actual de cada pieza."},
 {id:"equipment-inventory",title:"Equipo del inventario no aparece o muestra datos inconsistentes",
  keywords:["equipo","equipos","inventario administrativo","inventario de equipos","mobiliario","activo","activos","fotografía de equipo"],
  source:"PROJECT_INVENTORY.md §4",commit:MAIN_SNAPSHOT,
  symptoms:"Un equipo que no aparece en la lista no demuestra que haya sido eliminado; podrían intervenir filtros, permisos o carga incompleta.",
  verify:["Distinguir Inventario administrativo de Colecciones museográficas","Revisar filtros y permisos de consulta en el museo autorizado","Comprobar la conexión y la pantalla de origen antes de concluir que falta un registro"],
  safeActions:["Reportar el identificador de equipo y la pantalla al personal responsable","No importar copias antiguas, modificar valores ni sobrescribir fotografías para resolver una visualización"],
  uncertainty:"El inventario técnico documenta una versión histórica y no confirma el estado del equipo en el sistema actual."},
 {id:"notifications",title:"Notificación o alerta no recibida",
  keywords:["notificación","notificaciones","aviso","avisos","alerta","alertas","correo no recibido","no llegó el aviso"],
  source:"PROJECT_INVENTORY.md §4 y §8",commit:MAIN_SNAPSHOT,
  symptoms:"Configurar preferencias de avisos no equivale por sí solo a comprobar que existe entrega automática por un canal.",
  verify:["Verificar preferencias del usuario y museo desde su interfaz autorizada","Distinguir alerta generada, evento detectado y entrega efectivamente confirmada","Comprobar qué canales están implementados en la versión desplegada"],
  safeActions:["Documentar evento, horario, canal y captura de error sin divulgar datos sensibles","Escalar a soporte si el evento está verificado pero no existe evidencia de entrega"],
  uncertainty:"El inventario de julio describía solo preferencias; no demuestra el alcance actual del sistema de notificaciones."},
 {id:"documents",title:"Documento institucional no disponible",
  keywords:["documento","documentos","formulario","formularios","archivo","archivos","descarga","descargar","pdf"],
  source:"PROJECT_INVENTORY.md §4; docs/COLLECTIONS_RECOVERY_20260917.md",commit:MAIN_SNAPSHOT,
  symptoms:"No poder abrir un documento puede relacionarse con permiso, vínculo, ruta o disponibilidad, sin demostrar pérdida del archivo.",
  verify:["Distinguir papelería institucional de documentos privados o fotografías de Colecciones","Verificar acceso autorizado, pantalla de origen y error mostrado","Comprobar si el archivo requiere acceso privado y no un enlace público"],
  safeActions:["Reportar el nombre del documento y el mensaje sin compartir datos confidenciales","Solicitar al custodio autorizado revisar la referencia; no cambiar permisos globales ni hacer público el almacenamiento"],
  uncertainty:"La documentación no demuestra existencia, integridad ni disponibilidad actual de un archivo concreto."},
 {id:"days-off",title:"Solicitud de día libre o ausencia con estado incorrecto",
  keywords:["día libre","dias libres","días libres","ausencia","ausencias","solicitud de días","vacaciones","día solicitado"],
  source:"docs/HORARIOS_AUDITORIA_20261027.md; docs/HORARIOS_CRITERIOS_ACEPTACION.md",commit:MAIN_SNAPSHOT,
  symptoms:"Una solicitud administrativa no demuestra aprobación, ni equivale a un evento de ponche o a una ausencia registrada.",
  verify:["Confirmar estado y fecha de solicitud en la interfaz autorizada","Verificar la autorización del aprobador y que no sea su propia solicitud","Distinguir día libre aprobado de turno publicado y de marcaciones reales"],
  safeActions:["Solicitar revisión del flujo con responsable autorizado y bitácora","No aprobar solicitudes ni cambiar ponches o nómina mediante la IA"],
  uncertainty:"El material citado es histórico y no confirma un expediente ni una aprobación específica."},
 {id:"access",title:"Usuario sin acceso o permiso inesperado",
  keywords:["acceso","permiso","permisos","perfil","iniciar sesión","login","autorización","autorizacion","rol"],
  source:"docs/INSTITUVA_V4.1_BASELINE.md",commit:MAIN_SNAPSHOT,
  symptoms:"Una pantalla bloqueada puede reflejar el permiso efectivo, estado de sesión u otra condición; no demuestra un fallo de la base.",
  verify:["Confirmar cuenta activa y museo, sin solicitar contraseñas ni tokens","Comparar la operación con permisos efectivos mediante el mecanismo autorizado","Distinguir el acceso al módulo de autorización para ejecutar una acción sensible"],
  safeActions:["Solicitar al administrador autorizado verificar perfiles por la interfaz existente","No recomendar elevar roles, deshabilitar RLS ni compartir credenciales"],
  uncertainty:"El asistente no inspecciona credenciales, políticas completas ni sesiones privadas."},
  {"id":"reconciliation-duplicate","title":"Posible duplicidad entre cheque directo y facturas confirmadas","keywords":["duplicidad","duplicado","doble conteo","reconciliation_amount_mismatch","reconciliation_invoice_already_used","invoice_already_paid","conciliar cheque","liberar conciliación"],"source":"supabase/migrations/202611200001_finance_check_invoice_matches.sql; supabase/migrations/202611200002_finance_reconciliation_lifecycle.sql; tests/finance-payment-reconciliation.test.cjs","commit":"ca4d93f0a4938ac8e362105fbbc96f8bdac9bf43","symptoms":"Un cheque y facturas pueden representar el mismo gasto, pero la coincidencia de importe no prueba la relación.","verify":["Confirmar elegibilidad, estado, obligación y vínculo autorizado de cheque y facturas","Comprobar que el total coincide en centavos y que no existe otra conciliación activa ni movimiento anulado","Distinguir una conciliación administrativa de una confirmación bancaria"],"safeActions":["Solicitar al responsable autorizado revisar o conciliar mediante el procedimiento vigente, conservando los movimientos originales","Si una conciliación es incorrecta, solicitar revisión de su liberación auditada; no borrar registros ni marcar pagos desde la IA"],"uncertainty":"La consulta presupuestaria del asistente no incluye por sí sola los vínculos de reconciliación; sin esa evidencia no puede confirmar un duplicado."},
  {"id":"historical-punch-overlap","title":"Corrección histórica bloqueada por jornada abierta","keywords":["corrección histórica","corregir ponche anterior","jornada abierta posterior","solapamiento","corregir jornada","ponche histórico"],"source":"supabase/migrations/20261124163000_attendance_historical_correction_future_open_guard.sql; tests/attendance-historical-correction-future-open.test.cjs","commit":"ca4d93f0a4938ac8e362105fbbc96f8bdac9bf43","symptoms":"Una jornada abierta posterior y un solapamiento real son condiciones diferentes.","verify":["Comparar el intervalo histórico solicitado con las entradas y salidas efectivas y su orden temporal","Comprobar coincidencias de entrada y solapamientos reales antes de explicar un bloqueo","Confirmar permiso de corrección y versión vigente del procedimiento"],"safeActions":["Solicitar revisión autorizada con horas verificadas y motivo","No cerrar jornadas ajenas, inventar marcaciones ni evadir el bloqueo para forzar una corrección"],"uncertainty":"El correctivo del repositorio no demuestra que un bloqueo concreto tenga esa causa ni que esté instalado en todos los museos."},
  {"id":"payroll-budget-assignment-conflict","title":"Asignación de plaza presupuestaria con vigencia solapada","keywords":["plaza presupuestaria","employee_plaza_overlap","asignación de plaza","vigencia solapada","asignación presupuestaria"],"source":"docs/payroll-production-runbook.md","commit":"ca4d93f0a4938ac8e362105fbbc96f8bdac9bf43","symptoms":"El procedimiento documentado rechaza una asignación nueva que se solapa con otra del mismo empleado.","verify":["Revisar vigencias y plaza existente con acceso autorizado","Distinguir la asignación presupuestaria de la compensación y del pago calculado"],"safeActions":["Solicitar al responsable autorizado revisar el cierre de vigencia y la asignación nueva conforme al procedimiento vigente","No modificar compensaciones ni sobrescribir asignaciones para eliminar el conflicto"],"uncertainty":"El asistente no dispone necesariamente de una consulta autorizada de asignaciones; no puede determinar el conflicto concreto solo a partir del manual."},
  {"id":"invitation-not-activation","title":"Expediente sin cuenta o invitación no activada","keywords":["enviar invitación","invitación de empleado","expediente sin cuenta","cuenta no activada","vincular perfil"],"source":"supabase/functions/invite-employee/index.ts","commit":"7570669b1c73f6fce6137e4307f21a373df087ae","symptoms":"Un expediente guardado o una invitación registrada no demuestran que exista una sesión ni un permiso efectivo.","verify":["Distinguir expediente, invitación enviada, vínculo de perfil y acceso efectivamente usado","Confirmar que la cuenta pertenece al mismo museo antes de hablar de un conflicto de identidad","Comprobar si Auth ya registró la invitación antes de proponer otro envío"],"safeActions":["Pedir al administrador autorizado usar la función existente de invitación","No crear contraseñas, no reenviar una invitación ya registrada y no cambiar roles desde la IA"],"uncertainty":"La función revisada no prueba que un correo se haya entregado ni que el permiso efectivo coincida con el nivel escrito en el expediente."},
  {"id":"exclusion-blocks-punch","title":"Exclusión activa que bloquea ponches","keywords":["exclusión activa","excluir jornada","restaurar exclusión","exclusion_active"],"source":"supabase/migrations/202609270001_attendance_exclusions.sql; supabase/tests/attendance-exclusions.sql","commit":"4696f5dd7763dbb4b32f281b3e21bff5c2640b65","symptoms":"Un ponche o una corrección pueden rechazarse porque la jornada está excluida, no porque falte el evento.","verify":["Consultar el historial de exclusiones y si la exclusión sigue activa","Distinguir la exclusión del permiso de corregir ponches y de una jornada simplemente abierta","Confirmar museo, intervalo y autorización de restauración"],"safeActions":["Solicitar a un perfil autorizado restaurar o mantener la exclusión por el procedimiento vigente","No borrar el historial de exclusión ni inventar el ponche excluido"],"uncertainty":"La prueba del repositorio no demuestra que la exclusión esté activa en un expediente concreto ni en todos los museos."},
  {"id":"extraordinary-not-payment","title":"Tiempo extraordinario que no es un pago efectuado","keywords":["horas extraordinarias","tiempo adicional aprobado","overtime pendiente","salario mensual no es tarifa"],"source":"supabase/migrations/202610260001_payroll_approved_additional.sql","commit":"a78b4d3823f24d36ee4b6dce556e6333bc415cbb","symptoms":"Un cálculo de minutos extraordinarios o un salario mensual puede confundirse con un pago ya entregado.","verify":["Separar minutos ordinarios, extraordinarios y solo el exceso aprobado","Confirmar que un salario mensual no se transformó en tarifa por hora","Distinguir el cálculo de nómina de un desembolso o de un cheque"],"safeActions":["Pedir revisión autorizada del cálculo oficial sin reescribir ponches ni compensaciones","No registrar un pago ni marcar una nómina como pagada desde la IA"],"uncertainty":"No hay en esta guía un registro de pagos de nómina efectuados; el cálculo no prueba que el dinero se haya entregado."},
  {"id":"transactional-publish-not-installed","title":"Publicación transaccional de horarios no desplegada","keywords":["publicación transaccional","publish_schedule_week","validación no-go"],"source":"docs/HORARIOS_VALIDACION_NO_GO_20261027.md","commit":"a5c9cf42ab98c0af17fa3e5e18eae104e81ecde2","symptoms":"Puede pedirse publicar la semana como una transacción única aunque esa vía no fue autorizada.","verify":["No asumir que la publicación transaccional está instalada","Comprobar en la versión desplegada si el turno está publicado o sigue en borrador","Tratar la autoedición de horarios como control no demostrado por esa validación"],"safeActions":["Usar solo el procedimiento de publicación que la versión vigente exponga a un usuario autorizado","No fusionar ni ejecutar la migración rechazada para forzar la publicación"],"uncertainty":"La validación es histórica y no sustituye una comprobación posterior del entorno desplegado."},
];
const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export function findIncidentRunbooks(question:string,max=2):IncidentRunbook[]{
 const q=normalize(question);
 const ranked=INCIDENT_RUNBOOKS.map(b=>{
  const score=b.keywords.reduce((n,k)=>n+(q.includes(normalize(k))?(k.includes(" ")?3:1):0),0);
  return {b,score};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.b.id.localeCompare(b.b.id));
 return ranked.slice(0,Math.max(1,Math.min(2,max))).map(x=>x.b);
}
