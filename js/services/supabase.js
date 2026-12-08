const employeeModuleProfiles = Object.freeze({"mantenimiento": "Mantenimiento", "gerente_museografica": "Gerente Museográfica", "contenido_marketing": "Creadora de Contenido y Marketing", "coordinadora_experiencia": "Coordinadora de Experiencia Museográfica", "tecnico_produccion": "Técnico de Producción", "asistente_administrativa": "Asistente Administrativa", "director_ejecutivo": "Director Ejecutivo", "administrador_general": "Administrador General", "gerente_administrativo": "Gerente Administrativo", "it_programador": "IT Programador"});
function employeeAccessLabel(code) {
  return employeeModuleProfiles[code] || (code ? code.charAt(0).toUpperCase() + code.slice(1) : "");
}
function employeeAccessCode(label) {
  return Object.keys(employeeModuleProfiles).find(code => employeeModuleProfiles[code] === label)
    || String(label || "").toLowerCase() || null;
}
'use strict';
async function supabaseGet(path) {
    const response = await fetch(`${supabaseUrl}${path}`, {
        headers: await supabaseAuthHeaders(),
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "No se pudo consultar el servicio de datos.");
    }

    return data;
    }


const signedAttendanceActions = new Set([
  "schedule_employee_shift", "cancel_employee_shift", "set_employee_day_off",
  "save_schedule_week_draft", "discard_schedule_week_draft", "publish_schedule_week",
  "set_attendance_exclusion"
]);

async function selectAttendanceSignature() {
  const employee = await fetchOwnSupabaseEmployee();
  if (!employee || !["administrador_general", "director_ejecutivo", "gerente_administrativo"].includes(employee.accessProfile)) return null;
  const dialog = document.createElement("dialog");
  dialog.innerHTML = '<form method="dialog"><label>Firmar edición con mi cargo <select required><option value="">Seleccione su cargo</option></select></label><p><button value="cancel" formnovalidate>Cancelar</button> <button value="sign">Confirmar</button></p></form>';
  const select = dialog.querySelector("select");
  select.add(new Option(employeeAccessLabel(employee.accessProfile), employee.accessProfile));
  document.body.append(dialog);
  const choice = new Promise(resolve => dialog.addEventListener("close", () => resolve(dialog.returnValue === "sign" && select.value), {once:true}));
  dialog.showModal();
  const role = await choice;
  dialog.remove();
  if (!role) throw new Error("Edición cancelada.");
  return role;
}

async function supabasePost(path, body, editorRole) {
    const action = path.split("/").pop();
    if (signedAttendanceActions.has(action) || (action === "decide_attendance_correction" && body.p_decision === "approved")) {
      editorRole = await selectAttendanceSignature();
    }
    const headers = await supabaseAuthHeaders();
    if (editorRole) headers["x-instituva-editor-role"] = editorRole;
    const response = await fetch(`${supabaseUrl}${path}`, {
        method: "POST", headers, body: JSON.stringify(body)
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "No se pudo consultar el servicio de datos.");
    }

    return data;
}

function employeeFromSupabase(row) {
  return {
    id: row.id,
    authUserId: row.profile_id || "",
    avatar: employeeInitials({ nombre: row.first_name, apellidos: row.last_name }),
    nombre: row.first_name || "",
    apellidos: row.last_name || "",
    nombreCompleto: `${row.first_name || ""} ${row.last_name || ""}`.trim(),
    foto: row.photo_url || "",
    photoReference: row.photo_url || "",
    posicion: row.position || "",
    departamento: row.department || "",
    correo: row.email || "",
    telefono: row.phone || "",
    direccion: row.address || "",
    fechaContratacion: row.hire_date || "",
    horario: row.work_schedule || "",
    educacion: row.education_level || "",
    condicion: row.medical_condition || "",
    usuario: row.email || "",
    passwordTemporal: "",
    acceso: employeeAccessLabel(row.access_profile || row.access_level),
    accessProfile: row.access_profile || "",
    statusCode: row.status || "",
    estado: row.status === "inactivo" ? "Inactivo" : "Activo",
    notificaciones: "",
    source: "supabase"
  };
}

function employeeToSupabasePayload(employee, museumId) {
  return {
    museum_id: museumId,
    first_name: employee.nombre,
    last_name: employee.apellidos,
    position: employee.posicion,
    department: employee.departamento,
    email: employee.correo?.trim() || null,
    phone: employee.telefono || null,
    address: employee.direccion || null,
    hire_date: employee.fechaContratacion || null,
    work_schedule: employee.horario || null,
    education_level: employee.educacion || null,
    status: employee.estado === "Inactivo" ? "inactivo" : "activo"
  };
}

async function fetchActiveMuseumEmployeeNames() {
  const data = await supabasePost("/rest/v1/rpc/inventory_active_employee_names", {});
  const rows = Array.isArray(data) ? data : [];
  const names = rows.map((row) => String(typeof row === "string" ? row : row?.full_name || "").trim()).filter(Boolean);
  return [...new Set(names)].sort((left, right) => left.localeCompare(right, "es"));
}

async function fetchSupabaseEmployees() {
  const data = await supabaseGet("/rest/v1/employees?select=id,profile_id,access_level,access_profile,first_name,last_name,photo_url,position,department,email,phone,address,hire_date,work_schedule,education_level,status,created_at&order=created_at.asc");
  return Promise.all(data.map(resolveSupabaseEmployeePhoto));
}
function subscriptionSeatMessage(message) {
  const text = String(message || "");
  if (text.includes("EMPLOYEE_SEAT_LIMIT")) return "El plan contratado no admite otro empleado activo. Los expedientes ya registrados permanecen intactos.";
  if (text.includes("EMPLOYEE_LIMIT_UNSET")) return "Empresarial no tiene todavía el cupo contratado. No hay altas hasta registrarlo.";
  if (text.includes("SUBSCRIPTION_NOT_ACTIVE")) return "La suscripción no está activa para nuevas altas. El acceso de las personas ya registradas se mantiene.";
  return "";
}
async function saveSupabaseEmployee(employee, museumId, id) {
  const payload = employeeToSupabasePayload(employee, museumId);
  const isSupabaseId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const path = isSupabaseId
    ? `/rest/v1/employees?id=eq.${encodeURIComponent(id)}`
    : "/rest/v1/employees";
  const response = await fetch(`${supabaseUrl}${path}`, {
    method: isSupabaseId ? "PATCH" : "POST",
    headers: {
      ...(await supabaseAuthHeaders()),
      Prefer: "return=representation"
    },
    body: JSON.stringify(payload)
  });
  const saved = await response.json();
  if (!response.ok) throw new Error(subscriptionSeatMessage(saved.message) || saved.message || "No se pudo guardar el empleado.");
  if (!saved?.[0]?.id) throw new Error("No se confirmó el guardado del empleado.");
  try { await persistSupabaseEmployeePhoto(saved[0].id, employee, museumId); }
  catch (error) { error.savedEmployeeId = saved[0].id; throw error; }
  return saved;
}

async function updateSupabaseEmployee(id, employee, museumId) {
  const payload = employeeToSupabasePayload(employee, museumId);
  const response = await fetch(`${supabaseUrl}/rest/v1/employees?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { ...(await supabaseAuthHeaders()), Prefer: "return=representation" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const data = await response.json();
    throw new Error(subscriptionSeatMessage(data.message) || data.message || "No se pudo actualizar el empleado.");
  }
  const updated = await response.json();
  if (!updated?.[0]?.id) throw new Error("No se confirmó el guardado del empleado.");
  await persistSupabaseEmployeePhoto(id, employee, museumId);
}
async function updateSupabaseEmployeeStatus(id, status) {
  const response = await fetch(`${supabaseUrl}/functions/v1/set-employee-status`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify({ employee_id: id, status: status === "Inactivo" ? "inactivo" : "activo" })
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(subscriptionSeatMessage(data.error) || data.error || "No se pudo actualizar el estado del empleado.");
  }
}

async function fetchCurrentSupabasePermissions() {
  const data = await supabasePost("/rest/v1/rpc/current_user_permissions", {});
  return Array.isArray(data) ? data.map((item) => typeof item === "string" ? item : item.code).filter(Boolean) : [];
}

const employeeInvitationMessages = Object.freeze({
  existing_account: "El empleado ya tiene una cuenta vinculada. Puede iniciar sesión o usar Recuperar contraseña; no se envió otra invitación.",
  invite_failed: "No se envió una invitación en esta operación. Revise los requisitos con Administración.",
  invite_sent_link_pending: "La invitación fue enviada, pero la vinculación está pendiente. Puede repararla sin reenviar el correo.",
  invite_sent_linked: "Invitación enviada y vinculación completada. El destinatario puede activar su cuenta.",
  invite_status_unknown: "No se pudo confirmar el envío. Verifique o repare la vinculación sin reenviar el correo."
});
async function inviteSupabaseEmployee(employeeId, action = "invite", requestId = crypto.randomUUID()) {
  let response;
  try {
    response = await fetch(`${supabaseUrl}/functions/v1/invite-employee`, {
      method: "POST", headers: await supabaseAuthHeaders(),
      body: JSON.stringify({ employee_id: employeeId, action, request_id: requestId })
    });
  } catch {
    return { code: "invite_status_unknown", stage: "verification", message: employeeInvitationMessages.invite_status_unknown };
  }
  const data = await response.json().catch(() => ({}));
  const code = Object.hasOwn(employeeInvitationMessages, data.code) ? data.code : "invite_status_unknown";
  const stages = ["authorization", "validation", "send", "link", "audit", "complete", "verification", "resend", "cooldown"];
  return { code, stage: stages.includes(data.stage) ? data.stage : "verification", message: data.stage === "cooldown" ? "Espere un minuto antes de enviar otro correo." : code === "invite_sent_linked" && data.stage === "resend" ? "Invitación reenviada y vinculación verificada." : employeeInvitationMessages[code] };
}

async function callEmployeeAccessFunction(functionName, body) {
  const response = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "No se pudo completar la operación de acceso.");
    error.status = response.status;
    error.code = data.code || null;
    throw error;
  }
  return data;
}

async function resendSupabaseEmployeeInvitation(employeeId, requestId = crypto.randomUUID()) {
  return inviteSupabaseEmployee(employeeId, "resend", requestId);
}

async function fetchSupabaseEmployeeAccess(employeeId) {
  return callEmployeeAccessFunction("employee-access", { employee_id: employeeId, action: "status" });
}

async function requestSupabaseEmployeeRecovery(employeeId) {
  return callEmployeeAccessFunction("employee-access", { employee_id: employeeId, action: "recovery", request_id: crypto.randomUUID() });
}

async function deactivateSupabaseEmployeeAccess(employeeId) {
  return callEmployeeAccessFunction("deactivate-user-access", { employee_id: employeeId, confirmed: true, request_id: crypto.randomUUID() });
}

async function reactivateSupabaseEmployeeAccess(employeeId) {
  return callEmployeeAccessFunction("employee-access", { employee_id: employeeId, action: "reactivate", confirmed: true, request_id: crypto.randomUUID() });
}

async function fetchOwnSupabaseTimeEntries(limit = 7, employeeId) {
  const safeLimit = Math.min(Math.max(Number(limit) || 7, 1), 30);
  return supabaseGet(`/rest/v1/employee_time_entries?employee_id=eq.${encodeURIComponent(employeeId || (await fetchOwnSupabaseEmployee())?.id || "00000000-0000-0000-0000-000000000000")}&select=id,clock_in,clock_out,source,sync_status,excluded_at&order=clock_in.desc&limit=${safeLimit}`);
}

async function fetchOwnSupabaseAttendanceEvents(limit = 28, employeeId) {
  const safeLimit = Math.min(Math.max(Number(limit) || 28, 1), 100);
  return supabaseGet(`/rest/v1/attendance_events?employee_id=eq.${encodeURIComponent(employeeId || (await fetchOwnSupabaseEmployee())?.id || "00000000-0000-0000-0000-000000000000")}&select=id,shift_id,event_type,occurred_at,classification,supersedes_event_id,correction_request_id&order=occurred_at.desc&limit=${safeLimit}`);
}

async function clockSupabaseEmployeeTime(action, presence = {}) {
  const response = await fetch(`${supabaseUrl}/functions/v1/clock-employee-time`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify({ action, presence })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "No se pudo registrar el ponche.");
    error.code = data.code || "ATTENDANCE_ERROR";
    throw error;
  }
  return data;
}

function passwordRecoveryRedirectUrl() {
  if (typeof isMuseumProductionHost === "function" && isMuseumProductionHost()) return "https://mmdpr.org/login";
  const redirect = new URL("login.html", window.location.href);
  if (typeof isMuseumProductionHost !== "function" || !isMuseumProductionHost()) {
    redirect.searchParams.set("environment", museoEnvironment.name);
  }
  return redirect.href;
}

async function requestSupabasePasswordRecovery(email) {
  const redirectTo = passwordRecoveryRedirectUrl();
  const response = await fetch(`${supabaseUrl}/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "POST",
    headers: supabaseHeaders(),
    body: JSON.stringify({ email })
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw passwordSetupError(response.status === 429 ? "rate_limited" : "request_failed");
  }
}

async function verifySupabaseEmailToken({ token_hash, type }) {
  const response = await fetch(`${supabaseUrl}/auth/v1/verify`, {
    method: "POST",
    headers: supabaseHeaders(),
    body: JSON.stringify({ token_hash, type })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw passwordSetupError(response.status === 429 ? "rate_limited" : response.status >= 500 ? "request_failed" : data.error_code === "otp_expired" || data.code === "otp_expired" ? "link_unavailable" : "invalid_link");
  }
  return data;
}

async function redeemSupabaseEmployeeInvitation(invitation_token) {
  const response = await fetch(`${supabaseUrl}/functions/v1/accept-employee-invitation`, {
    method: 'POST', headers: supabaseHeaders(), body: JSON.stringify({action:'redeem',invitation_token})
  });
  const data = await response.json().catch(()=>({}));
  if(!response.ok) throw passwordSetupError(data.code || 'request_failed');
  return data;
}

async function fetchOwnSupabaseCorrectionShifts(days = 45) {
  const safeDays = Math.min(Math.max(Number(days) || 45, 1), 180);
  const from = encodeURIComponent(new Date(Date.now() - safeDays * 86400000).toISOString());
  const to = encodeURIComponent(new Date(Date.now() + 86400000).toISOString());
  return supabaseGet(`/rest/v1/employee_shifts?employee_id=eq.${encodeURIComponent((await fetchOwnSupabaseEmployee())?.id || "00000000-0000-0000-0000-000000000000")}&select=id,starts_at,ends_at,shift_type,status&starts_at=gte.${from}&starts_at=lte.${to}&order=starts_at.desc&limit=200`);
}

async function fetchOwnSupabaseCorrectionRequests() {
  return supabaseGet(`/rest/v1/attendance_correction_requests?requested_by=eq.${encodeURIComponent((await supabaseGet("/auth/v1/user")).id)}&select=id,shift_id,original_event_id,requested_event_type,requested_occurred_at,reason,status,requested_at,decided_at,decision_reason,corrected_event_id&order=requested_at.desc&limit=100`);
}

async function fetchSupabasePendingCorrections() {
  return supabaseGet("/rest/v1/attendance_correction_requests?select=id,employee_id,shift_id,original_event_id,requested_event_type,requested_occurred_at,reason,status,requested_by,requested_at&status=eq.pending&order=requested_at.asc&limit=200");
}

async function manageSupabaseAttendanceCorrection(action, payload = {}) {
  const response = await fetch(`${supabaseUrl}/functions/v1/manage-attendance-corrections`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify({ action, ...payload })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "No se pudo procesar la correccion de asistencia.");
  return data;
}

async function requestSupabaseAttendanceCorrection(payload) {
  return supabasePost("/rest/v1/rpc/request_own_attendance_correction", {
    p_shift_id: payload.shift_id,
    p_event_type: payload.event_type,
    p_proposed_occurred_at: payload.proposed_occurred_at,
    p_reason: payload.reason
  });
}

async function fetchAttendanceCorrections() {
  return supabasePost("/rest/v1/rpc/list_attendance_corrections", {});
}

async function decideAttendanceCorrection(requestId, decision, reason) {
  return supabasePost("/rest/v1/rpc/decide_attendance_correction", {
    p_request_id: requestId,
    p_decision: decision,
    p_reason: reason
  });
}

async function decideSupabaseAttendanceCorrection(requestId, decision, reason) {
  return decideAttendanceCorrection(requestId, decision, reason);
}

async function fetchOwnSupabaseNotifications(limit = 5) {
  const safeLimit = Math.min(Math.max(Number(limit) || 5, 1), 20);
  return supabaseGet(`/rest/v1/employee_notifications?select=id,title,message,category,read_at,created_at&order=created_at.desc&limit=${safeLimit}`);
}

async function fetchOvertimeReviews() {
  return supabasePost("/rest/v1/rpc/list_overtime_reviews", {});
}

async function decideOvertimeReview(reviewId, decision, approvedMinutes, reason) {
  return supabasePost("/rest/v1/rpc/decide_overtime_review", {
    p_review_id: reviewId,
    p_decision: decision,
    p_approved_minutes: approvedMinutes,
    p_reason: reason
  });
}

async function fetchAttendanceAlerts() {
  const data = await supabasePost("/rest/v1/rpc/sync_attendance_operational_alerts", {});
  return Array.isArray(data) ? data : [];
}

async function reviewAttendanceAlert(alertId, comment) {
  const data = await supabasePost("/rest/v1/rpc/review_attendance_operational_alert", { p_alert_id: alertId, p_comment: comment || null });
  return Array.isArray(data) ? data : [];
}

async function fetchTodayStaffStatus() {
  const data = await supabasePost("/rest/v1/rpc/list_today_staff_status", {});
  return Array.isArray(data) ? data : [];
}

async function fetchAttendanceHistory(from, to, includeFormer = false) {
  return supabasePost("/rest/v1/rpc/list_attendance_history", {
    p_from: from,
    p_to: to,
    p_include_former: Boolean(includeFormer)
  });
}

async function fetchShiftPunchEditor(employeeId, shiftDate) {
  return supabasePost("/rest/v1/rpc/list_shift_punch_editor", { p_employee_id: employeeId, p_shift_date: shiftDate });
}

async function fetchShiftPunchHistory(employeeId, shiftDate) {
  return supabasePost("/rest/v1/rpc/list_shift_punch_history", { p_employee_id: employeeId, p_shift_date: shiftDate });
}

async function fetchAttendanceCorrectionAuthorizers() {
  const data = await supabasePost("/rest/v1/rpc/list_attendance_correction_authorizers", {});
  return Array.isArray(data) ? data : [];
}

async function correctShiftAttendancePunches(shiftId, motive, explanation, authorizedEmployeeId, changes, editorRole) {
  return supabasePost("/rest/v1/rpc/correct_shift_attendance_punches", {
    p_shift_id: shiftId,
    p_motive: motive,
    p_explanation: explanation,
    p_authorized_employee_id: authorizedEmployeeId,
    p_changes: changes
  }, editorRole);
}

async function setAttendanceExclusion(shiftId, eventId, action, motive, explanation) {
  return supabasePost("/rest/v1/rpc/set_attendance_exclusion", {
    p_shift_id: shiftId,
    p_event_id: eventId,
    p_action: action,
    p_motive: motive,
    p_explanation: explanation
  });
}

async function fetchSupabaseAttendance({ from, to, employeeId } = {}) {
  const filters = ["select=id,employee_id,clock_in,clock_out,source,sync_status,excluded_at"];
  if (from) filters.push(`clock_in=gte.${encodeURIComponent(new Date(`${from}T00:00:00-04:00`).toISOString())}`);
  if (to) filters.push(`clock_in=lte.${encodeURIComponent(new Date(`${to}T23:59:59-04:00`).toISOString())}`);
  if (employeeId) filters.push(`employee_id=eq.${encodeURIComponent(employeeId)}`);
  filters.push("order=clock_in.desc");
  filters.push("limit=500");
  return supabaseGet(`/rest/v1/employee_time_entries?${filters.join("&")}`);
}

async function fetchSupabaseScheduleRules() {
  return supabaseGet("/rest/v1/attendance_schedule_rules?select=id,employee_id,weekdays,starts_local,ends_local,effective_from,effective_until,shift_type,expected_lunch_minutes,timezone,active,version_no,supersedes_rule_id&active=eq.true&order=effective_from.desc");
}

async function manageSupabaseSchedule(action, payload = {}) {
  const response = await fetch(`${supabaseUrl}/functions/v1/manage-attendance-schedules`, { method: "POST", headers: await supabaseAuthHeaders(), body: JSON.stringify({ action, ...payload }) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "No se pudo administrar el horario.");
  return data;
}

async function createSupabaseScheduleRule(rule) { return manageSupabaseSchedule(rule.supersedes_rule_id ? "revise_rule" : "create_rule", { rule }); }
async function deactivateSupabaseScheduleRule(ruleId, reason) { return manageSupabaseSchedule("deactivate_rule", { rule_id: ruleId, reason }); }
async function createSupabaseScheduleException(exception) { return manageSupabaseSchedule("create_exception", { exception }); }
async function listEmployeeShifts(employeeId, from, to) {
  return supabasePost("/rest/v1/rpc/list_employee_shifts", {
    p_employee_id: employeeId,
    p_from: from || null,
    p_to: to || null
  });
}

async function listMyAssignedShifts(from, to) {
  return supabasePost("/rest/v1/rpc/list_my_assigned_shifts", {
    p_from: from || null,
    p_to: to || null
  });
}

async function fetchMyCurrentPunchState() {
  return supabasePost("/rest/v1/rpc/my_current_punch_state", {});
}

async function fetchWeeklyHourWarnings(onDate, employeeId) {
  return supabasePost("/rest/v1/rpc/list_weekly_hour_warnings", {
    p_on: onDate || null,
    p_employee_id: employeeId || null
  });
}

async function scheduleEmployeeShift(shift) {
  return supabasePost("/rest/v1/rpc/schedule_employee_shift", {
    p_employee_id: shift.employeeId,
    p_shift_date: shift.shiftDate,
    p_starts_local: shift.startsLocal,
    p_ends_local: shift.endsLocal,
    p_shift_id: shift.shiftId || null,
    p_expected_lunch_minutes: shift.setLunch ? shift.lunchMinutes : null,
    p_set_lunch: Boolean(shift.setLunch),
    p_shift_type: shift.shiftType || null,
    p_expected_updated_at: shift.expectedUpdatedAt || null,
    p_reason: shift.reason || null
  });
}

async function cancelEmployeeShift(shiftId, expectedUpdatedAt, reason) {
  return supabasePost("/rest/v1/rpc/cancel_employee_shift", {
    p_shift_id: shiftId,
    p_expected_updated_at: expectedUpdatedAt,
    p_reason: reason
  });
}

async function setEmployeeDayOff(employeeId, shiftDate, reason, expectedShifts) {
  return supabasePost("/rest/v1/rpc/set_employee_day_off", {
    p_employee_id: employeeId,
    p_shift_date: shiftDate,
    p_reason: reason,
    p_expected_shifts: expectedShifts || []
  });
}

async function getScheduleWeekDraft(weekStart) {
  return supabasePost("/rest/v1/rpc/get_schedule_week_draft", { p_week_start: weekStart });
}

async function saveScheduleWeekDraft(weekStart, items, draftId, expectedRevision) {
  return supabasePost("/rest/v1/rpc/save_schedule_week_draft", {
    p_week_start: weekStart,
    p_items: items,
    p_draft_id: draftId || null,
    p_expected_revision: Number.isInteger(expectedRevision) ? expectedRevision : null
  });
}

async function discardScheduleWeekDraft(draftId, expectedRevision) {
  return supabasePost("/rest/v1/rpc/discard_schedule_week_draft", {
    p_draft_id: draftId,
    p_expected_revision: expectedRevision
  });
}

async function publishScheduleWeek(draftId, expectedRevision) {
  return supabasePost("/rest/v1/rpc/publish_schedule_week", {
    p_draft_id: draftId,
    p_expected_revision: expectedRevision
  });
}

async function fetchSupabaseUpcomingShifts(limit = 30) {
  const now = encodeURIComponent(new Date().toISOString());
  return supabaseGet(`/rest/v1/employee_shifts?select=id,employee_id,starts_at,ends_at,shift_type,status,schedule_rule_id&starts_at=gte.${now}&status=eq.scheduled&order=starts_at.asc&limit=${Math.min(Math.max(Number(limit)||30,1),100)}`);
}

async function fetchEmployeeCompensation(employeeId, onDate) {
  return supabasePost("/rest/v1/rpc/get_employee_compensation", {
    p_employee_id: employeeId,
    p_on: onDate || null
  });
}

async function saveEmployeeCompensation(employeeId, compensation) {
  return supabasePost("/rest/v1/rpc/save_employee_compensation", {
    p_employee_id: employeeId,
    p_compensation_type: compensation.compensation_type,
    p_hourly_rate: compensation.hourly_rate === "" ? null : compensation.hourly_rate,
    p_salary_amount: compensation.salary_amount === "" ? null : compensation.salary_amount,
    p_salary_period: compensation.salary_period || null,
    p_pay_frequency: compensation.pay_frequency || null,
    p_standard_hours_week: compensation.standard_hours_week === "" ? null : compensation.standard_hours_week,
    p_overtime_eligible: compensation.overtime_eligible !== "false",
    p_bonus_type: compensation.bonus_type || null,
    p_bonus_amount: compensation.bonus_amount === "" ? null : compensation.bonus_amount,
    p_bonus_percent: compensation.bonus_percent === "" ? null : compensation.bonus_percent,
    p_other_description: compensation.other_description || null,
    p_effective_from: compensation.effective_from
  });
}

const supabaseInventoryPhotosBucket = "inventory-photos";

function inventoryServiceError(data, fallback) {
  const message = String(data?.message || data?.error || fallback || "No se pudo completar la operación.");
  const lower = message.toLowerCase();
  if (data?.code === "23505" || lower.includes("duplicate key")) {
    return new Error("El número de sello o la serie ya existe en este museo.");
  }
  if (data?.code === "40001" || lower.includes("another user")) {
    const error = new Error("Otra persona modificó este equipo. Recargue el listado antes de intentar nuevamente.");
    error.code = "INVENTORY_CONFLICT";
    return error;
  }
  if (data?.code === "42501" || lower.includes("authorized") || lower.includes("permission")) {
    return new Error("Su cuenta no tiene permiso para administrar Inventario.");
  }
  return new Error(message);
}

async function inventoryRpc(functionName, body) {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw inventoryServiceError(data, "No se pudo guardar el equipo.");
  return data;
}

async function fetchSupabaseInventoryItems({ includeArchived = false } = {}) {
  const archivedFilter = includeArchived ? "" : "&archived_at=is.null";
  return supabaseGet(`/rest/v1/inventory_items?select=*&order=updated_at.desc${archivedFilter}`);
}

async function createSupabaseInventoryItem(item) {
  return inventoryRpc("inventory_create", { p_item: item });
}

async function updateSupabaseInventoryItem(id, expectedVersion, item) {
  return inventoryRpc("inventory_update", {
    p_id: id,
    p_expected_version: expectedVersion,
    p_item: item
  });
}

async function archiveSupabaseInventoryItem(id, expectedVersion) {
  return inventoryRpc("inventory_archive", { p_id: id, p_expected_version: expectedVersion });
}

function inventoryPhotoPath(item) {
  return `${item.museum_id}/${item.id}/main.webp`;
}

async function uploadSupabaseInventoryPhoto(item, webpBlob) {
  const path = inventoryPhotoPath(item);
  // New photos need INSERT only; replacement of an attached photo requires UPDATE.
  // Keeping these separate lets Marketing register equipment without manage rights.
  const headers = {
    ...(await supabaseAuthHeaders()),
    "Content-Type": "image/webp"
  };
  if (item.photo_path) headers["x-upsert"] = "true";
  const response = await fetch(`${supabaseUrl}/storage/v1/object/${supabaseInventoryPhotosBucket}/${path}`, {
    method: "POST",
    headers,
    body: webpBlob
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw inventoryServiceError(data, "No se pudo guardar la fotografía.");
  try {
    return await inventoryRpc("inventory_set_photo", { p_id: item.id, p_expected_version: item.version });
  } catch (error) {
    // Una creación fallida no debe dejar un objeto sin referencia en la base de datos.
    if (!item.photo_path) await deleteSupabaseInventoryPhoto(path).catch(() => {});
    throw error;
  }
}

async function deleteSupabaseInventoryPhoto(path) {
  const response = await fetch(`${supabaseUrl}/storage/v1/object/${supabaseInventoryPhotosBucket}/${path}`, {
    method: "DELETE",
    headers: await supabaseAuthHeaders()
  });
  if (!response.ok && response.status !== 404) {
    const data = await response.json().catch(() => ({}));
    throw inventoryServiceError(data, "No se pudo limpiar la fotografía incompleta.");
  }
}

async function signSupabaseInventoryPhoto(path, expiresIn = 900) {
  if (!path) return "";
  const response = await fetch(`${supabaseUrl}/storage/v1/object/sign/${supabaseInventoryPhotosBucket}/${path}`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify({ expiresIn })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw inventoryServiceError(data, "No se pudo mostrar la fotografía.");
  const signedPath = data.signedURL || data.signedUrl || data.signed_url;
  return signedPath ? `${supabaseUrl}/storage/v1${signedPath.startsWith("/") ? "" : "/"}${signedPath}` : "";
}

async function fetchSupabaseCalendarEvents(calendarType = "general") {
  return supabaseGet(`/rest/v1/calendar_events?select=id,calendar_type,title,classification,description,event_date,start_time,end_time,location,assigned_employee_id,status,created_at,updated_at&calendar_type=eq.${encodeURIComponent(calendarType)}&archived_at=is.null&order=event_date.asc,created_at.asc`);
}

async function saveSupabaseCalendarEvent(event, id = "") {
  const profile = await currentMuseumContext();
  const isUpdate = Boolean(id);
  const payload = {
    ...event,
    museum_id: profile.museum_id,
    updated_by: profile.id,
    updated_at: new Date().toISOString()
  };
  if (!isUpdate) payload.created_by = profile.id;
  const response = await fetch(`${supabaseUrl}/rest/v1/calendar_events${isUpdate ? `?id=eq.${encodeURIComponent(id)}` : ""}`, {
    method: isUpdate ? "PATCH" : "POST",
    headers: { ...(await supabaseAuthHeaders()), Prefer: "return=representation" },
    body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ([]));
  if (!response.ok) throw new Error(data.message || "No se pudo guardar el evento.");
  return data[0] || null;
}

async function archiveSupabaseCalendarEvent(id) {
  const profile = await currentMuseumContext();
  const response = await fetch(`${supabaseUrl}/rest/v1/calendar_events?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { ...(await supabaseAuthHeaders()), Prefer: "return=minimal" },
    body: JSON.stringify({ archived_at: new Date().toISOString(), updated_by: profile.id, updated_at: new Date().toISOString() })
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "No se pudo archivar el evento.");
  }
}

async function fetchSupabaseMaintenanceTasks(recordType) {
  return supabaseGet(`/rest/v1/maintenance_tasks?select=id,employee_id,area,task,task_date,status,observations,record_type,details,created_at,updated_at&record_type=eq.${encodeURIComponent(recordType)}&archived_at=is.null&order=task_date.asc,created_at.asc`);
}

async function saveSupabaseMaintenanceTask(task, id = "") {
  const profile = await currentMuseumContext();
  const isUpdate = Boolean(id);
  const payload = { ...task, museum_id: profile.museum_id, updated_by: profile.id, updated_at: new Date().toISOString() };
  if (!isUpdate) payload.created_by = profile.id;
  const response = await fetch(`${supabaseUrl}/rest/v1/maintenance_tasks${isUpdate ? `?id=eq.${encodeURIComponent(id)}` : ""}`, {
    method: isUpdate ? "PATCH" : "POST",
    headers: { ...(await supabaseAuthHeaders()), Prefer: "return=representation" },
    body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ([]));
  if (!response.ok) throw new Error(data.message || "No se pudo guardar el registro de mantenimiento.");
  return data[0] || null;
}

async function archiveSupabaseMaintenanceTask(id) {
  const profile = await currentMuseumContext();
  const response = await fetch(`${supabaseUrl}/rest/v1/maintenance_tasks?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { ...(await supabaseAuthHeaders()), Prefer: "return=minimal" },
    body: JSON.stringify({ archived_at: new Date().toISOString(), updated_by: profile.id, updated_at: new Date().toISOString() })
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "No se pudo archivar el registro de mantenimiento.");
  }
}

const passwordSetupMessages = Object.freeze({
  invitation_expired: "La invitación venció: han pasado sus 24 horas de vigencia. Solicite a Administración una nueva invitación.",
  invitation_replaced: "Esta invitación fue reemplazada por otra. Abra el correo más reciente.",
  invitation_used: "Esta invitación ya se utilizó. Inicie sesión; si no terminó de crear su contraseña, use Recuperar contraseña.",
  invitation_preparing: "La vinculación todavía se está preparando. Espere un momento y vuelva a abrir el enlace; si continúa, contacte a Administración.",
  invitation_processing: "La activación ya se inició con este enlace. Si no pudo terminar, use Recuperar contraseña o contacte a Administración.",
  invalid_link: "No se pudo validar este enlace. Use el correo más reciente o solicite a Administración una nueva invitación. Si ya creó su contraseña, inicie sesión o use Recuperar contraseña.",
  link_unavailable: "El enlace venció o ya fue utilizado. Si no creó su contraseña, solicite a Administración reenviar la invitación y abra el correo más reciente. Si ya la creó, inicie sesión o use Recuperar contraseña.",
  rate_limited: "Se solicitaron demasiados correos o intentos. Espere unos minutos y use el último enlace recibido.",
  invalid_profile: "No se pudo validar la vinculación del perfil. Contacte a Administración.",
  invalid_employee: "No se pudo validar la vinculación del empleado y museo. Contacte a Administración.",
  invalid_role: "No se pudo validar la vinculación del rol. Contacte a Administración.",
  unconfirmed: "El correo no está confirmado. Solicite un enlace válido.",
  wrong_account: "La sesión no corresponde a la cuenta del enlace.",
  verifier_missing: "Abra el enlace en el navegador que inició la solicitud o solicite uno nuevo.",
  request_failed: "No se pudo completar la solicitud. Inténtelo más tarde.",
  acceptance_failed: "No se pudo completar la activación. Solicite un enlace válido o contacte a Administración."
});
function passwordSetupError(code) {
  const safeCode = Object.hasOwn(passwordSetupMessages, code) ? code : "acceptance_failed";
  const error = new Error(passwordSetupMessages[safeCode]);
  error.code = safeCode;
  return error;
}
function safePasswordSetupMessage(error) {
  return Object.hasOwn(passwordSetupMessages, error?.code) ? passwordSetupMessages[error.code] : passwordSetupMessages.acceptance_failed;
}
function clearPasswordSetupVerifier() {
  const ref = new URL(supabaseUrl).hostname.split(".")[0];
  localStorage.removeItem(`sb-${ref}-auth-token-code-verifier`);
}
async function passwordSetupRequest(path, session, options = {}) {
  let response;
  try {
    response = await fetch(`${supabaseUrl}${path}`, {
      ...options, headers: { ...supabaseHeaders(), Authorization: `Bearer ${session.access_token}` }
    });
  } catch { throw passwordSetupError("acceptance_failed"); }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = passwordSetupError(response.status === 401 ? "invalid_link" : "acceptance_failed");
    if (response.status === 404 && data.code === "PGRST205") {
      if (path.startsWith("/rest/v1/roles?")) error.code = "roles_unavailable";
      if (path.startsWith("/rest/v1/user_roles?")) error.code = "assignments_unavailable";
    }
    throw error;
  }
  return response.status === 204 ? {} : response.json().catch(() => { throw passwordSetupError("acceptance_failed"); });
}
async function exchangeSupabasePasswordSetupCode(code) {
  const ref = new URL(supabaseUrl).hostname.split(".")[0];
  const stored = localStorage.getItem(`sb-${ref}-auth-token-code-verifier`);
  clearPasswordSetupVerifier();
  let verifier = stored;
  try { verifier = JSON.parse(stored); } catch { /* Raw SDK storage is also accepted. */ }
  if (typeof verifier !== "string" || !verifier) throw passwordSetupError("verifier_missing");
  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=pkce`, {
      method: "POST", headers: supabaseHeaders(),
      body: JSON.stringify({ auth_code: code, code_verifier: verifier.split("/")[0] })
    });
    if (!response.ok) throw passwordSetupError("invalid_link");
    return await response.json();
  } catch { throw passwordSetupError("invalid_link"); }
  finally { verifier = null; code = null; }
}
async function validateSupabasePasswordSetupSession(session, type) {
  if (!session?.access_token) throw passwordSetupError("invalid_link");
  const user = await passwordSetupRequest("/auth/v1/user", session);
  if (!user.id || !user.email_confirmed_at) throw passwordSetupError("unconfirmed");
  if (type === "invite" && !user.invited_at) throw passwordSetupError("invalid_link");
  if (session.user?.id && session.user.id !== user.id) throw passwordSetupError("wrong_account");
  const profiles = await passwordSetupRequest(`/rest/v1/profiles?select=id,museum_id,email,role,status&id=eq.${encodeURIComponent(user.id)}&limit=2`, session);
  if (profiles.length === 0 || (profiles.length === 1 && profiles[0].role === 'instituva_support')) {
    const assigned = await passwordSetupRequest("/rest/v1/rpc/has_instituva_support_invitation", session, {
      method: "POST", body: "{}"
    });
    if (assigned !== true) throw passwordSetupError("invalid_profile");
    return {
      access_token: session.access_token, refresh_token: session.refresh_token,
      user: { id: user.id }, setup_type: type, support_technician: true
    };
  }
  const profile = profiles[0];
  if (profiles.length !== 1 || profile.id !== user.id || !profile.museum_id || !["active", "activo"].includes(String(profile.status).toLowerCase()) ||
      String(profile.email).toLowerCase() !== String(user.email).toLowerCase()) throw passwordSetupError("invalid_profile");
  if (type === "invite" || user.invited_at) {
    const employees = await passwordSetupRequest(`/rest/v1/employees?select=id,museum_id,email,profile_id&profile_id=eq.${encodeURIComponent(user.id)}&limit=2`, session);
    // External accountants are intentionally NOT employees. Only when no employee
    // exists, verify the scoped accountant membership with the server; never
    // bypass the existing employee invitation and role validation.
    if (employees.length === 0) {
      const external = await passwordSetupRequest("/functions/v1/external-accountant-access", session, {
        method: "POST", body: JSON.stringify({ action: "verify" })
      });
      if (external?.accountant !== true || external.verified !== true) throw passwordSetupError("invalid_employee");
      return {
        access_token: session.access_token, refresh_token: session.refresh_token,
        user: { id: user.id }, setup_type: type || (user.invited_at ? "invite" : "recovery"),
        invitation_id: null, external_accountant: true
      };
    }
    if (employees.length !== 1 || employees[0].profile_id !== user.id || employees[0].museum_id !== profile.museum_id ||
        String(employees[0].email).toLowerCase() !== String(user.email).toLowerCase()) throw passwordSetupError("invalid_employee");
    let usesLegacyRbac = false;
    try {
      const roles = await passwordSetupRequest(`/rest/v1/roles?select=id&code=eq.${encodeURIComponent(profile.role)}`, session);
      if (roles.length !== 1) throw passwordSetupError("invalid_role");
    } catch (error) {
      if (error.code !== "roles_unavailable") throw error;
      try {
        await passwordSetupRequest("/rest/v1/user_roles?select=user_id&limit=0", session);
      } catch (probeError) {
        if (probeError.code !== "assignments_unavailable") throw probeError;
        usesLegacyRbac = true;
      }
      if (!usesLegacyRbac || !["empleado", "ejecutivo", "administrador"].includes(profile.role)) throw passwordSetupError("invalid_role");
    }
    if (!usesLegacyRbac) {
      const roles = await passwordSetupRequest(`/rest/v1/user_roles?select=museum_id,valid_until,roles!inner(code)&user_id=eq.${encodeURIComponent(user.id)}&museum_id=eq.${encodeURIComponent(profile.museum_id)}&roles.code=eq.${encodeURIComponent(profile.role)}`, session);
      if (!roles.some(role => role.museum_id === profile.museum_id && role.roles?.code === profile.role &&
          (!role.valid_until || Date.parse(role.valid_until) > Date.now()))) throw passwordSetupError("invalid_role");
    }
  }
  return { access_token: session.access_token, refresh_token: session.refresh_token,
    user: { id: user.id }, setup_type: type || (user.invited_at ? "invite" : "recovery"), invitation_id: session.invitation_id };
}
async function updateSupabaseSetupPassword(session, password) {
  const validated = await validateSupabasePasswordSetupSession(session, session.setup_type);
  try {
    const user = await passwordSetupRequest("/auth/v1/user", validated, { method: "PUT", body: JSON.stringify({ password }) });
    if (user.id !== validated.user.id) throw passwordSetupError("wrong_account");
    if(!validated.support_technician && !validated.external_accountant && (validated.invitation_id || validated.setup_type==='recovery')) {
      const completed = await passwordSetupRequest('/functions/v1/accept-employee-invitation',validated,{
        method:'POST',body:JSON.stringify({action:'complete',invitation_id:validated.invitation_id})
      });
      if(completed.accepted!==true)throw passwordSetupError('acceptance_failed');
    }
    return { id: user.id };
  } finally {
    validated.access_token = null; validated.refresh_token = null; validated.user = null; password = null;
  }
}
async function closeSupabasePasswordSetupSession(session) {
  await passwordSetupRequest("/auth/v1/logout?scope=local", session, { method: "POST" });
}

async function fetchOwnSupabaseEmployee() {
  const user = await supabaseGet("/auth/v1/user");
  const rows = await supabaseGet("/rest/v1/employees?select=id,profile_id,access_level,access_profile,photo_url,first_name,last_name,email,phone,work_schedule,position&profile_id=eq." + encodeURIComponent(user.id));
  if (rows.length > 1) throw new Error("Vínculo personal ambiguo.");
  return rows[0] ? resolveSupabaseEmployeePhoto(rows[0]) : null;
}
async function fetchSupabaseEmployeeLevel(employeeId) {
  return callEmployeeAccessFunction("assign-sensitive-role", { action: "read", employee_id: employeeId });
}
async function assignSupabaseEmployeeLevel(employeeId, role, expectedRole) {
  return callEmployeeAccessFunction("assign-sensitive-role", { employee_id: employeeId, role_code: role, expected_role: expectedRole });
}

// Store a durable private object reference, never a signed URL or an inline image.
const employeePhotoPrefix = "storage:employee-photos/";
async function resolveSupabaseEmployeePhoto(row) {
  const employee = employeeFromSupabase(row);
  if (!employee.foto.startsWith(employeePhotoPrefix)) return employee;
  const path = employee.foto.slice(employeePhotoPrefix.length);
  const data = await supabasePost(`/storage/v1/object/sign/employee-photos/${path}`, { expiresIn: 3600 });
  const signed = data.signedURL || data.signedUrl;
  if (!signed) throw new Error("No se pudo consultar la fotografía guardada.");
  employee.foto = `${supabaseUrl}/storage/v1${signed}`;
  return employee;
}

async function persistSupabaseEmployeePhoto(id, employee, museumId) {
  const photo = employee.foto || "";
  if (!photo.startsWith("data:") && (photo || !employee.photoReference)) return;
  let path = null;
  if (photo) {
    const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(photo);
    if (!match) throw new Error("La foto debe ser PNG, JPEG o WebP.");
    const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
    if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw new Error("La foto debe pesar hasta 5 MB.");
    path = `${museumId}/${id}/${crypto.randomUUID()}.${match[1]}`;
    const response = await fetch(`${supabaseUrl}/storage/v1/object/employee-photos/${path}`, {
      method: "POST", headers: { ...(await supabaseAuthHeaders()), "Content-Type": `image/${match[1]}` }, body: bytes
    });
    if (!response.ok) throw new Error("No se pudo subir la fotografía. Los demás datos pueden haberse guardado; reintente.");
  }
  const result = await supabasePost("/rest/v1/rpc/set_employee_photo", {
    p_employee_id: id, p_path: path, p_expected_photo: employee.photoReference || null
  });
  if (result?.saved !== true) throw new Error("No se confirmó la fotografía guardada.");
  employee.photoReference = path ? employeePhotoPrefix + path : "";
}

const supabaseFinanceDocumentsBucket = "finance-documents";
const invoiceBudgetCategories = ["Gastos Operacionales", "Servicios Contratados", "Otros Gastos"];

async function fetchPendingFinanceDocuments() {
  return supabaseGet("/rest/v1/finance_documents?select=id,status,original_filename,original_mime,original_path,uploaded_at,vendor_name,invoice_number,invoice_date,total,payment_method,description,budget_line_id&status=eq.pending_review&order=uploaded_at.desc");
}

async function fetchProcessedFinanceDocuments() {
  return supabaseGet("/rest/v1/finance_documents?select=id,status,original_filename,original_mime,original_path,vendor_name,invoice_number,invoice_date,total,payment_method,description,confirmed_at,rejected_at&status=in.(confirmed,rejected)");
}

async function fetchFinanceReconciledCheckMovements() {
  // Read-only, actor- and museum-scoped reconciliation projection.
  return supabasePost("/rest/v1/rpc/list_finance_reconciled_check_movements", {});
}

async function fetchActiveFinanceMovements(museumId, offset = 0) {
  return supabaseGet(`/rest/v1/finance_movements?select=id,budget_line_id,occurred_on,amount,voided_at,finance_budget_lines(record_type,category,name,sort_order,counts_in_operating_balance)&museum_id=eq.${encodeURIComponent(museumId)}&voided_at=is.null&order=id.asc&limit=1000&offset=${offset}`);
}

async function fetchInvoiceBudgetLines() {
  const list = invoiceBudgetCategories.map((category) => `"${category}"`).join(",");
  return supabaseGet(`/rest/v1/finance_budget_lines?select=id,category,name,sort_order,record_type&record_type=eq.expense&category=in.(${encodeURI(list)})&order=sort_order.asc,name.asc`);
}

async function signSupabaseFinanceDocument(path, expiresIn = 900) {
  if (!path) return "";
  const response = await fetch(`${supabaseUrl}/storage/v1/object/sign/${supabaseFinanceDocumentsBucket}/${path}`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify({ expiresIn })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "No se pudo mostrar el archivo.");
  const signedPath = data.signedURL || data.signedUrl || data.signed_url;
  return signedPath ? `${supabaseUrl}/storage/v1${signedPath.startsWith("/") ? "" : "/"}${signedPath}` : "";
}

async function updateFinanceDocumentReview(review) {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/update_finance_document_review`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify({
      p_document_id: review.documentId,
      p_expected_vendor_name: review.expected.vendor_name,
      p_expected_invoice_number: review.expected.invoice_number,
      p_expected_invoice_date: review.expected.invoice_date,
      p_expected_total: review.expected.total,
      p_expected_description: review.expected.description,
      p_expected_budget_line_id: review.expected.budget_line_id,
      p_expected_payment_method: review.expected.payment_method,
      p_vendor_name: review.vendor_name,
      p_invoice_number: review.invoice_number,
      p_invoice_date: review.invoice_date,
      p_total: review.total,
      p_description: review.description,
      p_budget_line_id: review.budget_line_id,
      p_payment_method: review.payment_method
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = String(data.message || data.details || "");
    const error = new Error(message || "No se pudo guardar la revisión.");
    if (message.includes("DOCUMENT_REVIEW_STALE")) error.code = "DOCUMENT_REVIEW_STALE";
    else if (message.includes("DOCUMENT_NOT_PENDING")) error.code = "DOCUMENT_NOT_PENDING";
    else if (message.includes("BUDGET_LINE_NOT_INVOICE_ELIGIBLE") || message.includes("BUDGET_LINE_NOT_FOUND") || message.includes("BUDGET_LINE_MUSEUM_MISMATCH")) error.code = "BUDGET_LINE_REJECTED";
    else if (message.includes("Invalid amount")) error.code = "INVALID_TOTAL";
    else if (message.includes("Invalid vendor")) error.code = "INVALID_VENDOR";
    else if (message.includes("Invalid invoice number")) error.code = "INVALID_INVOICE_NUMBER";
    else if (message.includes("Invalid description")) error.code = "INVALID_DESCRIPTION";
    else if (message.includes("PAYMENT_METHOD_INVALID")) error.code = "PAYMENT_METHOD_INVALID";
    throw error;
  }
  return data;
}

async function ingestFinanceDocument(file) {
  const headers = await supabaseAuthHeaders();
  delete headers["Content-Type"];
  const body = new FormData();
  body.append("file", file, file.name);
  let response;
  try {
    response = await fetch(`${supabaseUrl}/functions/v1/ingest-finance-document`, {
      method: "POST",
      headers,
      body
    });
  } catch {
    const error = new Error("No se pudo cargar la factura. Verifique su conexión.");
    error.code = "NETWORK";
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error("No se pudo cargar la factura.");
    error.code = data.code || "";
    error.status = response.status;
    throw error;
  }
  return data;
}

async function financeDocumentCanDecide() {
  return (await supabasePost("/rest/v1/rpc/finance_document_can_decide", {})) === true;
}

async function confirmFinanceDocument(documentId) {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/confirm_finance_document`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify({ p_document_id: documentId })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = String(data.message || data.details || "");
    const error = new Error(message || "No se pudo confirmar la factura.");
    if (message.includes("DOCUMENT_NOT_READY") || message.includes("Invalid amount")) error.code = "DOCUMENT_NOT_READY";
    else if (message.includes("DOCUMENT_NOT_PENDING")) error.code = "DOCUMENT_NOT_PENDING";
    else if (message.includes("BUDGET_LINE_NOT_INVOICE_ELIGIBLE") || message.includes("BUDGET_LINE_NOT_FOUND") || message.includes("BUDGET_LINE_MUSEUM_MISMATCH")) error.code = "BUDGET_LINE_NOT_INVOICE_ELIGIBLE";
    else if (message.includes("IDEMPOTENCY_CONFLICT")) error.code = "IDEMPOTENCY_CONFLICT";
    else if (message.includes("Missing financial authorization") || message.includes("PROFILE_REQUIRED") || message.includes("MUSEUM_MISMATCH") || data.code === "42501") error.code = "UNAUTHORIZED";
    throw error;
  }
  return data;
}

async function rejectFinanceDocument(documentId, reason) {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/reject_finance_document`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify({
      p_document_id: documentId,
      p_rejection_reason: reason
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = String(data.message || data.details || "");
    const error = new Error(message || "No se pudo rechazar la factura.");
    if (message.includes("INVALID_REJECTION_REASON")) error.code = "INVALID_REJECTION_REASON";
    else if (message.includes("DOCUMENT_NOT_PENDING")) error.code = "DOCUMENT_NOT_PENDING";
    throw error;
  }
  return data;
}
