const appPages = {
  "asistente-ia.html": { title: "Asistente INSTITUVA", subtitle: "Diagnóstico autorizado de solo lectura." },
  "index.html": { title: "Dashboard", subtitle: "Panel principal del sistema." },
  "dashboard.html": { title: "Dashboard", subtitle: "Panel principal del sistema." },
  "login.html": { title: "Entrar a mi cuenta", subtitle: "Acceso administrativo del Museo de la Música." },
  "empleados.html": { title: "Solicitud de Empleo", subtitle: "Formulario para candidatos." },
  "ujieres.html": { title: "Calendario de Ujieres", subtitle: "Calendario mensual de ujieres, horarios y áreas asignadas." },
  "mantenimiento.html": { title: "Mantenimiento", subtitle: "Operación preventiva y correctiva." },
  "calendario.html": { title: "Calendario de Eventos del Museo", subtitle: "Actividades, eventos y compromisos oficiales del Museo." },
  "calendario-obras.html": { title: "Calendario de Obras", subtitle: "Asignación mensual de empleados, tareas y áreas de trabajo." },
  "solicitud-materiales.html": { title: "Solicitud de Materiales", subtitle: "Registro de solicitudes de mantenimiento." },
  "ruta-digital.html": { title: "Ruta Digital de Mantenimiento", subtitle: "Control de recorrido por áreas." },
  "renta-espacios.html": { title: "Renta de Espacios", subtitle: "Solicitud de áreas y tarifas oficiales." },
  "renta-espacio.html": { title: "Renta de Espacios", subtitle: "Ficha, fotografías y condiciones del espacio." },
  "membresias.html": { title: "Membresías", subtitle: "Socios, beneficios, renovaciones y participación." },
  "departamento-museologico.html": { title: "Departamento Museológico", subtitle: "Museología, salas, colecciones y formularios museográficos." },
  "colecciones-museograficas.html": { title: "Colecciones museográficas", subtitle: "Registro, documentación, conservación y gestión de colecciones." },
  "inventario-colecciones.html": { title: "Inventario de Colecciones", subtitle: "Expedientes de piezas y patrimonio museográfico." },
  "ingreso-articulo.html": { title: "Ingreso de artículo", subtitle: "Préstamo temporal o donación permanente hacia el inventario de colecciones." },
  "documento-ingreso.html": { title: "Documento de ingreso", subtitle: "Impresión del expediente desde el snapshot contractual." },
  "devolucion-obras.html": { title: "Devolución de obras", subtitle: "Entrega documentada de custodia, sin transferir titularidad ni borrar el expediente." },
  "documento-devolucion.html": { title: "Documento de devolución", subtitle: "Impresión del expediente oficial de devolución." },
  "suscripciones.html": { title: "Cuenta INSTITUVA", subtitle: "Plan, cupo de empleados y estado de la suscripción del museo." },
  "horarios.html": { title: "Horarios", subtitle: "Programación semanal del personal." },
  "administracion.html": { title: "Administración", subtitle: "Dirección ejecutiva, recursos humanos, notificaciones, nómina y finanzas." },
  "recursos-humanos.html": { title: "Recursos Humanos", subtitle: "Directorio de empleados del museo." },
  "perfil-empleado.html": { title: "Perfil de Empleado", subtitle: "Información administrativa del empleado." },
  "notificaciones.html": { title: "Notificaciones", subtitle: "Alertas internas del sistema administrativo." },
  "reportes.html": { title: "Nómina", subtitle: "Estado del personal hoy." },
  "finanzas.html": { title: "Finanzas", subtitle: "Acceso restringido pendiente para firewall." },
  "direccion-ejecutiva.html": { title: "Dirección Ejecutiva", subtitle: "Aprobaciones, seguimientos y supervisión operacional (INSTITUVA)." },
  "reglamento.html": { title: "Reglamento del Museo", subtitle: "Normas oficiales, impresión y descarga." },
  "documentos.html": { title: "Formularios y Papelería", subtitle: "Stationary, reglamento, solicitud de empleo y formularios oficiales." },
  "deposito-artes.html": { title: "Depósito de Artes", subtitle: "Logos oficiales, artes y guías de marca del Museo." },
  "recibo-prestamo.html": { title: "Formulario de Préstamo a Colección", subtitle: "Registro de artículos recibidos en préstamo para la colección del museo." },
  "boletin.html": { title: "Boletín Board", subtitle: "Publicaciones, anuncios y comunicaciones internas." },
  "inventario.html": { title: "Inventario de equipos", subtitle: "Registro, consulta y localización de artículos del museo." }
};

const iconPaths = {
  arrowLeft: '<path d="M19 12H5"></path><path d="m12 19-7-7 7-7"></path>',
  dashboard: '<path d="M3 10.5 12 3l9 7.5"></path><path d="M5 10v10h5v-6h4v6h5V10"></path>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5 5L3 18l3 3 6.7-6.7a4 4 0 0 0 5-5l-2.6 2.6-3-3 2.6-2.6Z"></path>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><path d="M3 12h18"></path>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2"></rect><path d="M8 2v4"></path><path d="M16 2v4"></path><path d="M3 10h18"></path><path d="M8 14h.01"></path><path d="M12 14h.01"></path><path d="M16 14h.01"></path><path d="M8 18h.01"></path><path d="M12 18h.01"></path>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"></path><path d="M13.7 21a2 2 0 0 1-3.4 0"></path>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"></path><path d="M14 2v6h6"></path><path d="M8 13h8"></path><path d="M8 17h6"></path>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"></path><path d="M9 12l2 2 4-4"></path>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3Z"></path><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"></path>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><path d="M16 17l5-5-5-5"></path><path d="M21 12H9"></path>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="m9 14 2 2 4-4"></path>',
  building: '<path d="M3 21h18"></path><path d="M5 21V8l7-5 7 5v13"></path><path d="M9 21v-6h6v6"></path>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15Z"></path>',
  chart: '<path d="M3 3v18h18"></path><path d="M8 17V9"></path><path d="M13 17V5"></path><path d="M18 17v-6"></path>',
  dollar: '<path d="M12 2v20"></path><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7H14a3.5 3.5 0 0 1 0 7H6"></path>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="9" cy="9" r="2"></circle><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"></path>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><path d="M7 10l5 5 5-5"></path><path d="M12 15V3"></path>',
  chevron: '<path d="m6 9 6 6 6-6"></path>'
};

const navigationGroups = [
  {
    label: "Menu",
    items: [
      { href: "dashboard.html", label: "Dashboard", icon: "dashboard" },
      { href: "departamento-museologico.html", label: "Departamento Museológico", icon: "building", activePages: ["colecciones-museograficas.html", "inventario-colecciones.html", "ingreso-articulo.html", "documento-ingreso.html", "devolucion-obras.html", "documento-devolucion.html", "recibo-prestamo.html"] },
      { href: "calendario.html", label: "Calendario de Eventos del Museo", icon: "calendar" },
      { href: "renta-espacios.html", label: "Renta de Espacios", icon: "building", activePages: ["renta-espacio.html"] },
      { href: "membresias.html", label: "Membresías", icon: "users" },
      { href: "ujieres.html", label: "Ujieres", icon: "users" },
      { href: "mantenimiento.html", label: "Mantenimiento", icon: "wrench", activePages: ["calendario-obras.html", "solicitud-materiales.html", "ruta-digital.html"] },
      { href: "documentos.html", label: "Formularios y Papelería", icon: "file", activePages: ["deposito-artes.html", "empleados.html", "reglamento.html"] },
      { href: "administracion.html", label: "Administración", icon: "shield", activePages: ["recursos-humanos.html", "perfil-empleado.html", "notificaciones.html", "reportes.html", "finanzas.html", "direccion-ejecutiva.html", "suscripciones.html"] },
      { href: "boletin.html", label: "Boletín Board", icon: "megaphone" },
      { href: "inventario.html", label: appPages["inventario.html"].title, icon: "briefcase" },
      { href: "employee-portal.html", label: "Mi cuenta", icon: "users" }
    ]
  }
];

const moduleShortcutGroups = [
  {
    pages: ["recibo-prestamo.html", "inventario-colecciones.html", "ingreso-articulo.html", "devolucion-obras.html", "documento-devolucion.html"],
    backHref: "colecciones-museograficas.html",
    homeLabel: "Inicio",
    links: [
      { href: "departamento-museologico.html", label: "Departamento Museológico", icon: "building" },
      { href: "colecciones-museograficas.html", label: "Colecciones museográficas", icon: "image" }
    ]
  },
  {
    pages: ["mantenimiento.html", "calendario-obras.html", "solicitud-materiales.html", "ruta-digital.html"],
    links: [
      { href: "calendario-obras.html", label: "Calendario de Obras", icon: "calendar" },
      { href: "solicitud-materiales.html", label: "Solicitud de Materiales", icon: "briefcase" },
      { href: "ruta-digital.html", label: "Ruta Digital", icon: "clipboard" }
    ]
  },
  {
    pages: ["documentos.html", "deposito-artes.html", "reglamento.html", "empleados.html"],
    links: [
      { href: "documentos.html", label: "Formularios y Papelería", icon: "file" },
      { href: "deposito-artes.html", label: "Depósito de Artes", icon: "image" },
      { href: "reglamento.html", label: "Reglamento", icon: "book" },
      { href: "empleados.html", label: "Solicitud de Empleo", icon: "users" }
    ]
  },
  {
    pages: ["administracion.html", "recursos-humanos.html", "perfil-empleado.html", "notificaciones.html", "reportes.html", "finanzas.html", "direccion-ejecutiva.html", "suscripciones.html"],
    links: [
      { href: "direccion-ejecutiva.html", label: "Dirección Ejecutiva", icon: "briefcase" },
      { href: "recursos-humanos.html", label: "Recursos Humanos", icon: "users" },
      { href: "notificaciones.html", label: "Notificaciones", icon: "bell" },
      { href: "finanzas.html", label: "Finanzas", icon: "dollar" },
      { href: "suscripciones.html", label: "Cuenta INSTITUVA", icon: "shield" }
    ]
  }
];

const officialMuseumAreas = [
  "Estacionamiento",
  "Baños externos",
  "Salón Multiuso",
  "Plazoleta y Entrada de Museo",
  "Lobby",
  "Mezzanine Raíces",
  "Cine Bienvenida",
  "Sala Clásica",
  "Pasillo Instrumentos",
  "Sala Bailable",
  "Baños del Museo",
  "Escalera a segundo piso",
  "Sala Romántica",
  "Pasillo Alternativo",
  "Sala Urbana",
  "Almacén",
  "Sala Experimental Guaynabo",
  "Área Itinerante con Foyer frente a los elevadores",
  "Ball Room",
  "Escaleras de salida"
];

const officialActivityClassifications = [
  "Actividades culturales o educativas",
  "Exhibiciones temporeras",
  "Presentaciones artísticas",
  "Actividades cívicas",
  "Conferencias y talleres",
  "Actividades institucionales",
  "Actividades Gubernamentales",
  "Concesiones comerciales compatibles con la naturaleza del Museo",
  "Colaboraciones con entidades públicas o privadas"
];

const activityClassificationThemes = {
  "Actividades culturales o educativas": "theme-green",
  "Exhibiciones temporeras": "theme-purple",
  "Presentaciones artísticas": "theme-gold",
  "Actividades cívicas": "theme-blue",
  "Conferencias y talleres": "theme-teal",
  "Actividades institucionales": "theme-red",
  "Actividades Gubernamentales": "theme-government",
  "Concesiones comerciales compatibles con la naturaleza del Museo": "theme-orange",
  "Colaboraciones con entidades públicas o privadas": "theme-slate"
};

const demoEmployeeProfiles = {
  "guillermo-torres": {
    id: "guillermo-torres",
    avatar: "GT",
    nombre: "Guillermo",
    apellidos: "Torres",
    nombreCompleto: "Guillermo Torres",
    direccion: "Guaynabo, Puerto Rico",
    telefono: "787-000-0000",
    correo: "guillermotorrespr@gmail.com",
    educacion: "Graduado",
    condicion: "Ninguna registrada",
    posicion: "Administrador",
    departamento: "Administración",
    horario: "Lunes a viernes, 8:00 a. m. – 5:00 p. m.",
    notificaciones: "Recibe notificaciones administrativas, cambios de horario y alertas internas.",
    acceso: "Administrador",
    fechaContratacion: "2026-07-01",
    estado: "Activo",
    foto: ""
  },
  "juan-perez": {
    id: "juan-perez",
    avatar: "JP",
    nombre: "Juan",
    apellidos: "Pérez",
    nombreCompleto: "Juan Pérez",
    direccion: "Guaynabo, Puerto Rico",
    telefono: "787-000-0000",
    correo: "juan.perez@museodelamusica.pr",
    educacion: "Graduado",
    condicion: "Ninguna registrada",
    posicion: "Mantenimiento",
    departamento: "Mantenimiento",
    horario: "Lunes a viernes, 8:00 a. m. – 5:00 p. m.",
    notificaciones: "Recibe avisos de ruta digital, materiales y calendario de obras.",
    acceso: "Empleado",
    fechaContratacion: "2026-07-01",
    estado: "Activo",
    foto: ""
  },
  "dora-ortiz": {
    id: "dora-ortiz",
    avatar: "DO",
    nombre: "Dora",
    apellidos: "Ortiz",
    nombreCompleto: "Dora Ortiz",
    direccion: "Guaynabo, Puerto Rico",
    telefono: "787-000-0000",
    correo: "dora.ortiz@museodelamusica.pr",
    educacion: "Estudiante",
    condicion: "Ninguna registrada",
    posicion: "Mantenimiento",
    departamento: "Mantenimiento",
    horario: "Martes a sábado, 8:00 a. m. – 5:00 p. m.",
    notificaciones: "Recibe avisos de inspección, mantenimiento preventivo y tareas asignadas.",
    acceso: "Empleado",
    fechaContratacion: "2026-07-01",
    estado: "Activo",
    foto: ""
  },
  "ana-rivera": {
    id: "ana-rivera",
    avatar: "AR",
    nombre: "Ana",
    apellidos: "Rivera",
    nombreCompleto: "Ana Rivera",
    direccion: "Guaynabo, Puerto Rico",
    telefono: "787-000-0000",
    correo: "ana.rivera@museodelamusica.pr",
    educacion: "Graduado",
    condicion: "Ninguna registrada",
    posicion: "Ujier",
    departamento: "Operaciones",
    horario: "Según calendario de eventos",
    notificaciones: "Recibe asignaciones de ujieres, cambios de horario y áreas asignadas.",
    acceso: "Empleado",
    fechaContratacion: "2026-07-01",
    estado: "Activo",
    foto: ""
  },
  "carlos-mendez": {
    id: "carlos-mendez",
    avatar: "CM",
    nombre: "Carlos",
    apellidos: "Méndez",
    nombreCompleto: "Carlos Méndez",
    direccion: "Guaynabo, Puerto Rico",
    telefono: "787-000-0000",
    correo: "carlos.mendez@museodelamusica.pr",
    educacion: "Estudiante",
    condicion: "Ninguna registrada",
    posicion: "Ujier",
    departamento: "Operaciones",
    horario: "Según calendario de eventos",
    notificaciones: "Recibe asignaciones de ujieres, cambios de horario y áreas asignadas.",
    acceso: "Empleado",
    fechaContratacion: "2026-07-01",
    estado: "Activo",
    foto: ""
  }
};

const supabaseUrl = museoEnvironment.supabaseUrl;
const supabasePublishableKey = museoEnvironment.supabasePublishableKey;
const supabaseSessionKey = `museo-admin-supabase-session-${museoEnvironment.name}`;
const supabaseSystemRecordsTable = "app_records";
const supabaseRentalDocumentsBucket = "rental-documents";
const currentUserKey = "museo-admin-current-user";
const currentUserPhotoKey = "museo-admin-current-user-photo";
const currentAccessLevelKey = "museo-admin-access-level";
const currentAccessLevel = () => localStorage.getItem(currentAccessLevelKey) || "Empleado";
const SUPABASE_REFRESH_MARGIN_SECONDS = 60;
const SESSION_IDLE_MS = 15 * 60 * 1000;
let employeeRecords = museoEnvironmentName === "staging"
  ? Object.values(demoEmployeeProfiles).map((employee) => ({ ...employee, source: "demo" }))
  : [];
let currentPermissions = new Set();
let currentPermissionsLoaded = false;
const hasPermission = (permission) => currentPermissions.has(permission);
const hasModuleProfile = () => hasPermission("module_profiles.active");
const profilePageModules = {
  "employee-portal.html": "personal",
  "departamento-museologico.html": "collections", "colecciones-museograficas.html": "collections",
  "inventario-colecciones.html": "collections", "ingreso-articulo.html": "collections", "documento-ingreso.html": "collections", "devolucion-obras.html": "collections", "documento-devolucion.html": "collections", "recibo-prestamo.html": "collections",
  "calendario.html": "calendar", "renta-espacios.html": "rentals", "renta-espacio.html": "rentals", "solicitud-renta.html": "rentals",
  "membresias.html": "memberships", "ujieres.html": "ushers",
  "mantenimiento.html": "maintenance", "calendario-obras.html": "maintenance",
  "solicitud-materiales.html": "maintenance", "ruta-digital.html": "maintenance",
  "documentos.html": "documents", "deposito-artes.html": "documents", "empleados.html": "documents", "reglamento.html": "documents",
  "administracion.html": "administration", "horarios.html": "administration", "recursos-humanos.html": "administration", "perfil-empleado.html": "administration",
  "notificaciones.html": "administration", "reportes.html": "administration", "finanzas.html": "administration", "direccion-ejecutiva.html": "administration", "suscripciones.html": "administration",
  "boletin.html": "announcements", "inventario.html": "inventory"
};
function profilePageAllowed(page) {
  const module = profilePageModules[page];
  if (!module || !hasPermission(`modules.${module}.read`)) return false;
  // Entering Administración does not grant access to protected administrative operations.
  const extra = {
    "recursos-humanos.html": () => hasPermission("employees.read.all"),
    "horarios.html": () => hasPermission("schedules.manage"),
    "perfil-empleado.html": () => canManageEmployees() || hasPermission("roles.assign"),
    "notificaciones.html": () => hasPermission("notifications.manage"),
    "finanzas.html": () => hasPermission("finance.read"),
    "reportes.html": () => hasPermission("attendance.today.read") || hasPermission("attendance.history.read"),
    "direccion-ejecutiva.html": () => hasPermission("executive.case.read"),
    "recibo-prestamo.html": () => canWriteCollections(),
    "ingreso-articulo.html": () => canWriteCollections() || canSignCollectionDirector(),
    "documento-ingreso.html": () => canReadCollections(),
    "devolucion-obras.html": () => canWriteCollections(),
    "documento-devolucion.html": () => canReadCollections(),
    "suscripciones.html": () => hasPermission("system.configure")
  };
  return extra[page] ? extra[page]() : true;
}
const canManageEmployees = () => hasPermission("employees.create") || hasPermission("employees.update.basic");
const hasAdministrativeWorkspaceAccess = () =>
  hasPermission("system.configure") || (hasPermission("audit.read") && hasPermission("notifications.manage"));
const canWriteCollections = () => hasAdministrativeWorkspaceAccess() || hasPermission("collections.write");
const canSignCollectionDirector = () => hasPermission("collections.sign.director");
const canReadCollections = () => canWriteCollections() || hasPermission("collections.read");
const canAccessAdministrationHub = () => hasModuleProfile() ? hasPermission("modules.administration.read") : hasAdministrativeWorkspaceAccess();
const postLoginDestination = () => "dashboard.html";
const canAccessPersonalSpace = () => ["profile.read.self", "employees.read.self", "schedules.read.self", "time.clock", "time.read.self"].some(hasPermission);

const EXECUTIVE_MODULE_ACCESS = {
  "usuarios-externos.html": () => hasPermission("users.invite") && hasPermission("roles.assign"),
  "administracion.html": () => canAccessAdministrationHub(),
  "horarios.html": () => hasPermission("schedules.manage"),
  "renta-espacios.html": () => hasPermission("rentals.manage"),
  "renta-espacio.html": () => hasPermission("rentals.manage"),
  // Compatibilidad: si aún no existe memberships.manage en el entorno, usar acceso ejecutivo.
  "membresias.html": () => hasPermission("memberships.manage") || hasAdministrativeWorkspaceAccess()
};

const SENSITIVE_MODULE_ACCESS = {
  "finanzas.html": () => hasPermission("finance.read"),
  "direccion-ejecutiva.html": () => hasPermission("executive.case.read"),
  "reportes.html": () => hasPermission("attendance.today.read") || hasPermission("attendance.history.read")
};

const moduleAccessChecks = {
  "finanzas.html": () => hasPermission("finance.read"),
  "employee-portal.html": () => canAccessPersonalSpace(),
  "departamento-museologico.html": () => hasAdministrativeWorkspaceAccess() || hasPermission("collections.read") || hasPermission("collections.write"),
  "colecciones-museograficas.html": () => hasAdministrativeWorkspaceAccess() || hasPermission("collections.read") || hasPermission("collections.write"),
  "inventario-colecciones.html": () => canReadCollections(),
  "recibo-prestamo.html": () => hasAdministrativeWorkspaceAccess() || hasPermission("collections.write"),
  "ingreso-articulo.html": () => hasAdministrativeWorkspaceAccess() || hasPermission("collections.write") || hasPermission("collections.sign.director"),
  "documento-ingreso.html": () => canReadCollections(),
  "devolucion-obras.html": () => canWriteCollections(),
  "documento-devolucion.html": () => canReadCollections(),
  "suscripciones.html": () => hasPermission("system.configure"),
  "calendario.html": () => hasPermission("calendar.manage") || hasPermission("schedules.read.team"),
  "renta-espacios.html": () => hasPermission("rentals.manage"),
  "membresias.html": () => hasPermission("memberships.manage"),
  "ujieres.html": () => hasPermission("usher.schedule.read.own") || hasPermission("usher.schedule.read.all") || hasPermission("usher.schedule.manage"),
  "mantenimiento.html": () => hasPermission("maintenance.manage") || hasAdministrativeWorkspaceAccess(),
  "calendario-obras.html": () => hasPermission("maintenance.manage") || hasAdministrativeWorkspaceAccess(),
  "solicitud-materiales.html": () => hasPermission("maintenance.manage") || hasAdministrativeWorkspaceAccess(),
  "ruta-digital.html": () => hasPermission("maintenance.manage") || hasAdministrativeWorkspaceAccess(),
  "documentos.html": () => hasAdministrativeWorkspaceAccess(),
  "administracion.html": () => canAccessAdministrationHub(),
  "boletin.html": () => hasPermission("announcements.read") || hasPermission("announcements.publish"),
  "inventario.html": () => hasPermission("inventory.manage")
};

function loginUrlWithReturn(page) {
  const params = new URLSearchParams();
  if (typeof isMuseumProductionHost !== "function" || !isMuseumProductionHost()) {
    params.set("environment", museoEnvironment.name);
  }
  if (page) params.set("next", page);
  const query = params.toString();
  return `login.html${query ? `?${query}` : ""}`;
}

function resolvePostLoginDestination() {
  if (typeof isMuseumProductionHost === "function" && isMuseumProductionHost()) {
    return postLoginDestination();
  }
  const next = new URLSearchParams(window.location.search).get("next");
  if (next && !next.includes("..") && !next.includes("://")) {
    return next.endsWith(".html") ? next : `${next}.html`;
  }
  return postLoginDestination();
}

function showProtectedAccessDenied(message) {
  const main = document.querySelector(".page-content");
  if (!main) return;
  main.innerHTML = `
    <section class="card panel">
      <span class="module-icon theme-red" data-icon="shield"></span>
      <h3>Acceso denegado</h3>
      <p>${safeHtml(message || "No tiene autorización para abrir este módulo.")}</p>
      <a class="button secondary" href="dashboard.html">Volver al dashboard</a>
    </section>
  `;
  if (typeof renderInlineIcons === "function") renderInlineIcons();
  // Reveal only the replacement denial view; protected modules stay uninitialized.
  document.body.classList.add("app-ready");
}

async function recordSecurityAuditEvent(action, moduleId, result, details = {}) {
  if (!getSupabaseSession()?.access_token || typeof supabasePost !== "function") return null;
  try {
    return await supabasePost("/rest/v1/rpc/record_security_audit_event", {
      p_action: action,
      p_module: moduleId,
      p_result: result,
      p_details: details && typeof details === "object" ? details : {}
    });
  } catch {
    return null;
  }
}

function enforceAuthenticatedPageAccess() {
  const page = getCurrentPage();
  if (page === "login.html") return false;

  const session = getSupabaseSession()?.access_token;
  if (!session) {
    window.location.replace(loginUrlWithReturn(page === "dashboard.html" || page === "index.html" ? "" : page));
    return true;
  }
  if (!currentPermissionsLoaded) return true;
  if (page === "asistente-ia.html") {
    if (!instituvaAiUiEnabled) {
      showProtectedAccessDenied("INSTITUVA AI no está habilitado.");
      return true;
    }
    // The independent assistant checks the precise employee profile after
    // loading the authorized session-scoped employee cache.
    return false;
  }
  // Independent invitation screen: existing director/admin museum profiles
  // pass only with BOTH existing administrative permissions. This check
  // runs before the employee-module routing branch, which otherwise
  // rejects pages absent from its fixed module map.
  if (page === "usuarios-externos.html") {
    if (hasPermission("users.invite") && hasPermission("roles.assign")) return false;
    showProtectedAccessDenied("Su perfil no autoriza administrar contables externos.");
    return true;
  }
  if (hasModuleProfile()) {
    if (page === "dashboard.html" || page === "index.html") return false;
    if (profilePageAllowed(page)) return false;
    showProtectedAccessDenied("Su perfil no autoriza este módulo o la operación solicitada.");
    return true;
  }
  if (page === "dashboard.html" || page === "index.html") return false;
  if (page === "inventario-colecciones.html") {
    if (moduleAccessChecks[page]()) return false;
    showProtectedAccessDenied("Solicite permiso de consulta o catalogación de Colecciones.");
    return true;
  }

  const executiveChecker = EXECUTIVE_MODULE_ACCESS[page];
  const sensitiveChecker = SENSITIVE_MODULE_ACCESS[page];
  const protectedChecker = executiveChecker || sensitiveChecker;

  if (page === "employee-portal.html") {
    if (canAccessPersonalSpace()) return false;
    showProtectedAccessDenied("No tiene permisos personales disponibles.");
    return true;
  }

  if (protectedChecker) {
    if (!session) {
      window.location.replace(loginUrlWithReturn(page));
      return true;
    }
    if (!currentPermissionsLoaded) return false;
    if (!protectedChecker()) {
      const moduleId = page.replace(/\.html$/, "");
      void recordSecurityAuditEvent("MODULE_ACCESS_DENIED", moduleId, "denied", {
        reason: "missing_permission"
      });
      showProtectedAccessDenied("No tienes permiso para acceder a esta sección");
      return true;
    }
    return false;
  }

  if (page === "horarios.html") {
    if (hasPermission("schedules.manage")) return false;
    showProtectedAccessDenied("No tiene permisos para administrar horarios.");
    return true;
  }

  if (page === "suscripciones.html") {
    if (hasPermission("system.configure")) return false;
    showProtectedAccessDenied("Su perfil no autoriza administrar la suscripción del museo.");
    return true;
  }

  if (hasAdministrativeWorkspaceAccess()) return false;

  const allowedPages = new Map([
    ["departamento-museologico.html", moduleAccessChecks["departamento-museologico.html"]],
    ["colecciones-museograficas.html", moduleAccessChecks["colecciones-museograficas.html"]],
    ["recibo-prestamo.html", moduleAccessChecks["recibo-prestamo.html"]],
    ["ingreso-articulo.html", moduleAccessChecks["ingreso-articulo.html"]],
    ["documento-ingreso.html", moduleAccessChecks["documento-ingreso.html"]],
    ["devolucion-obras.html", moduleAccessChecks["devolucion-obras.html"]],
    ["documento-devolucion.html", moduleAccessChecks["documento-devolucion.html"]],
    ["suscripciones.html", moduleAccessChecks["suscripciones.html"]],
    ["recursos-humanos.html", () => hasPermission("employees.read.all")],
    ["perfil-empleado.html", () => hasPermission("roles.assign")],
    ["calendario.html", () => hasPermission("calendar.manage") || hasPermission("schedules.read.team")],
    ["ujieres.html", moduleAccessChecks["ujieres.html"]],
    ["boletin.html", moduleAccessChecks["boletin.html"]],
    ["inventario.html", () => hasPermission("inventory.manage")],
    ["calendario-obras.html", moduleAccessChecks["calendario-obras.html"]],
    ["solicitud-materiales.html", moduleAccessChecks["solicitud-materiales.html"]],
    ["ruta-digital.html", moduleAccessChecks["ruta-digital.html"]]
  ]);
  if (allowedPages.get(page)?.()) return false;
  window.location.replace("employee-portal.html");
  return true;
}

async function refreshCurrentPermissions() {
  if (!getSupabaseSession()?.access_token) {
    currentPermissions.clear();
    currentPermissionsLoaded = false;
    return;
  }
  currentPermissions = new Set(await fetchCurrentSupabasePermissions());
  currentPermissionsLoaded = true;
}
function getSupabaseSession() {
  return JSON.parse(localStorage.getItem(supabaseSessionKey) || "null");
}

function saveSupabaseSession(session) {
  localStorage.setItem(supabaseSessionKey, JSON.stringify(session));
}

function clearSupabaseSession() {
  localStorage.removeItem(supabaseSessionKey);
}

function clearLoginState(redirect = true, reason = "") {
  clearAllSensitiveModuleUnlocks();
  clearPasswordSetupPending();
  clearSupabaseSession();
  // Only same-tab temporary AI presentation data, never operational records.
  try {
    sessionStorage.removeItem("instituva-ai-conversation-v1");
    sessionStorage.removeItem("instituva-ai-dock-open-v1");
  } catch {}
  currentPermissions.clear();
  currentPermissionsLoaded = false;
  localStorage.removeItem(currentUserKey);
  localStorage.removeItem(currentUserPhotoKey);
  localStorage.removeItem(currentAccessLevelKey);
  if (redirect && !isLoginPage()) {
    const params = new URLSearchParams();
    params.set("environment", museoEnvironment.name);
    if (reason) params.set("reason", reason);
    window.location.href = `login.html?${params.toString()}`;
  }
}

function supabaseHeaders(requireAuth = false) {
  const session = getSupabaseSession();
  const headers = {
    apikey: supabasePublishableKey,
    "Content-Type": "application/json"
  };
  if (requireAuth) {
    if (!session?.access_token) throw new Error("Debe entrar a su cuenta antes de consultar Supabase.");
    headers.Authorization = `Bearer ${session.access_token}`;
  }
  return headers;
}

async function refreshSupabaseSession() {
  const session = getSupabaseSession();
  if (!session?.refresh_token) return null;

  const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: supabaseHeaders(),
    body: JSON.stringify({ refresh_token: session.refresh_token })
  });
  const data = await response.json();
  if (!response.ok) {
    clearSupabaseSession();
    throw new Error("La sesión de Supabase expiró. Entre nuevamente por Mi cuenta.");
  }
  saveSupabaseSession(data);
  return data;
}

async function supabaseAuthHeaders() {
  let session = getSupabaseSession();
  const expiresAt = Number(session?.expires_at || 0);
  const expiresSoon = expiresAt && Date.now() / 1000 > expiresAt - SUPABASE_REFRESH_MARGIN_SECONDS;

  if (!session?.access_token || expiresSoon) {
    session = await refreshSupabaseSession();
  }

  if (!session?.access_token) throw new Error("Debe entrar a su cuenta antes de consultar Supabase.");
  return {
    ...supabaseHeaders(),
    Authorization: `Bearer ${session.access_token}`
  };
}

async function signInWithSupabase(email, password) {
  const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: supabaseHeaders(),
    body: JSON.stringify({ email, password })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.msg || "No se pudo entrar a Supabase.");
  const assigned = await passwordSetupRequest('/rest/v1/rpc/has_instituva_support_invitation', data, {
    method: 'POST', body: '{}'
  });
  let session = data;
  if (assigned === true) {
    const { verifySupportFactor } = await import('./services/support-mfa.mjs');
    const authRequest = (path, body) => passwordSetupRequest('/auth/v1' + path, data,
      body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) });
    session = await verifySupportFactor(data, authRequest);
  }
  saveSupabaseSession(session);
  return session;
}

const sensitiveUnlockMemory = new Map();

function sensitiveModuleStorageKey(moduleId) {
  return `museo-sensitive-unlock-${museoEnvironment.name}-${moduleId}`;
}

function writeSensitiveModuleUnlock(moduleId) {
  sensitiveUnlockMemory.set(moduleId, {
    unlockedAt: Date.now(),
    userId: getSupabaseSession()?.user?.id || null
  });
}

function clearSensitiveModuleUnlock(moduleId) {
  sensitiveUnlockMemory.delete(moduleId);
  try {
    sessionStorage.removeItem(sensitiveModuleStorageKey(moduleId));
  } catch {
    /* ignore storage failures */
  }
}

function clearAllSensitiveModuleUnlocks() {
  sensitiveUnlockMemory.clear();
  try {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(`museo-sensitive-unlock-${museoEnvironment.name}-`))
      .forEach((key) => sessionStorage.removeItem(key));
  } catch {
    /* ignore storage failures */
  }
}

function isSensitiveModuleUnlocked(moduleId) {
  const unlock = sensitiveUnlockMemory.get(moduleId);
  const session = getSupabaseSession();
  if (!unlock || !session?.access_token) return false;
  if (unlock.userId && session.user?.id && unlock.userId !== session.user.id) return false;
  return true;
}

function bindSensitiveModuleGate({
  moduleId,
  permission,
  gate,
  content,
  loginForm,
  loginMessage,
  loginFallbackLink,
  onUnlock
}) {
  if (!gate || !content) return { init() {} };

  let reinforcedOpen = false;

  const lockModule = ({ auditLoss = false } = {}) => {
    const wasOpen = reinforcedOpen || isSensitiveModuleUnlocked(moduleId);
    clearSensitiveModuleUnlock(moduleId);
    reinforcedOpen = false;
    gate.hidden = false;
    gate.style.display = "";
    content.hidden = true;
    content.style.display = "none";
    if (auditLoss && wasOpen) {
      void recordSecurityAuditEvent("SENSITIVE_AUTH_LOST", moduleId, "revoked", {
        reason: "tab_or_navigation"
      });
    }
  };

  const showGate = (message, { showForm = true, error = false } = {}) => {
    lockModule();
    if (loginForm) loginForm.hidden = !showForm;
    if (loginFallbackLink) loginFallbackLink.hidden = Boolean(showForm);
    if (loginMessage) {
      loginMessage.textContent = message || "";
      loginMessage.className = error ? "form-message error" : "form-message";
    }
  };

  const revealContent = async () => {
    gate.hidden = true;
    gate.style.display = "none";
    content.hidden = false;
    content.style.display = "";
    writeSensitiveModuleUnlock(moduleId);
    reinforcedOpen = true;
    if (onUnlock) await onUnlock();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && reinforcedOpen) {
      showGate("", { showForm: true });
      void recordSecurityAuditEvent("SENSITIVE_AUTH_LOST", moduleId, "revoked", {
        reason: "visibilitychange"
      });
    }
  });

  window.addEventListener("pagehide", () => {
    if (reinforcedOpen) {
      clearSensitiveModuleUnlock(moduleId);
      reinforcedOpen = false;
    }
  });

  loginForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(loginForm);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");
    const activeEmail = String(getSupabaseSession()?.user?.email || "").trim().toLowerCase();
    if (loginMessage) {
      loginMessage.textContent = "Verificando acceso...";
      loginMessage.className = "form-message";
    }
    try {
      if (activeEmail && email.toLowerCase() !== activeEmail) {
        throw new Error("Debe confirmar el correo de la sesión activa.");
      }
      await signInWithSupabase(email, password);
      await refreshCurrentPermissions();
      if (!hasPermission(permission) && !(moduleId === "reports" && hasPermission("attendance.today.read"))) {
        void recordSecurityAuditEvent("SENSITIVE_REAUTH_DENIED", moduleId, "denied", {
          reason: "missing_permission",
          permission
        });
        throw new Error("Su cuenta no tiene el permiso necesario para este módulo.");
      }
      void recordSecurityAuditEvent("SENSITIVE_REAUTH_SUCCESS", moduleId, "allowed", { permission });
      void recordSecurityAuditEvent("SENSITIVE_MODULE_ENTER", moduleId, "allowed", { permission });
      await revealContent();
    } catch (error) {
      const deniedByPermission = String(error.message || "").includes("permiso necesario");
      if (!deniedByPermission) {
        void recordSecurityAuditEvent("SENSITIVE_REAUTH_FAILED", moduleId, "denied", {
          reason: "invalid_credentials"
        });
      }
      showGate(error.message || "No se pudo verificar el acceso.", { showForm: true, error: true });
    }
  });

  const init = () => {
    clearSensitiveModuleUnlock(moduleId);
    lockModule();
    if (!getSupabaseSession()?.access_token) {
      showGate("Entre primero por Mi cuenta.", { showForm: false });
      if (loginFallbackLink) {
        loginFallbackLink.hidden = false;
        loginFallbackLink.href = loginUrlWithReturn(getCurrentPage());
      }
      return;
    }
    if (!hasPermission(permission) && !(moduleId === "reports" && hasPermission("attendance.today.read"))) {
      void recordSecurityAuditEvent("MODULE_ACCESS_DENIED", moduleId, "denied", {
        reason: "missing_permission",
        permission
      });
      showGate("Su cuenta no tiene el permiso necesario para abrir este módulo.", { showForm: false, error: true });
      if (loginFallbackLink) {
        loginFallbackLink.hidden = false;
        loginFallbackLink.href = loginUrlWithReturn(getCurrentPage());
      }
      return;
    }
    const emailField = loginForm?.querySelector('[name="email"]');
    const sessionEmail = getSupabaseSession()?.user?.email;
    if (emailField && sessionEmail) emailField.value = sessionEmail;
    showGate("", { showForm: true });
  };

  return { init, showGate };
}

async function fetchSupabaseProfile() {
  const session = getSupabaseSession();
  if (!session?.user?.id) return null;
  const data = await supabaseGet(`/rest/v1/profiles?select=*&id=eq.${encodeURIComponent(session.user.id)}&limit=1`);
  if (!data.length || data[0].role === 'instituva_support') {
    return passwordSetupRequest('/rest/v1/rpc/current_support_context', session, {
      method: 'POST', body: '{}'
    });
  }
  return data[0];
}

async function currentMuseumContext() {
  const profile = await fetchSupabaseProfile();
  if (!profile?.museum_id) throw new Error("No se encontró el museo asociado a esta cuenta.");
  return profile;
}

function explainSystemRecordsError(error, action = "usar") {
  const message = String(error?.message || error || "");
  const lower = message.toLowerCase();
  if (lower.includes("app_records") || lower.includes("schema cache") || lower.includes("relation")) {
    return "El sistema central todavía no está listo para guardar esta información. Avise a Administración.";
  }
  if (lower.includes("jwt") || lower.includes("token") || lower.includes("sesión") || lower.includes("session")) {
    return "Para enviar esta solicitud, primero entre por Mi cuenta y vuelva a intentar.";
  }
  if (lower.includes("permission") || lower.includes("policy") || lower.includes("row-level") || lower.includes("rls")) {
    return "Su cuenta no tiene permiso para guardar esta información. Avise a Administración.";
  }
  return `No se pudo ${action} la información. Avise a Administración si el problema continúa.`;
}

async function fetchSystemCollection(module, recordKey, fallback = []) {
  const session = getSupabaseSession();
  if (!session?.access_token) throw new Error("Para ver esta información, primero entre por Mi cuenta.");
  const profile = await currentMuseumContext();
  const response = await fetch(`${supabaseUrl}/rest/v1/${supabaseSystemRecordsTable}?select=payload&museum_id=eq.${encodeURIComponent(profile.museum_id)}&module=eq.${encodeURIComponent(module)}&record_key=eq.${encodeURIComponent(recordKey)}&limit=1`, {
    headers: await supabaseAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) throw new Error(explainSystemRecordsError(data, "cargar"));
  if (!data.length) return fallback;
  return data[0].payload || fallback;
}

async function saveSystemCollection(module, recordKey, payload) {
  const session = getSupabaseSession();
  if (!session?.access_token) throw new Error("Para enviar esta solicitud, primero entre por Mi cuenta y vuelva a intentar.");
  const profile = await currentMuseumContext();
  const body = {
    museum_id: profile.museum_id,
    module,
    record_key: recordKey,
    payload,
    created_by: profile.id,
    updated_by: profile.id,
    updated_at: new Date().toISOString()
  };
  const response = await fetch(`${supabaseUrl}/rest/v1/${supabaseSystemRecordsTable}?on_conflict=museum_id,module,record_key`, {
    method: "POST",
    headers: {
      ...(await supabaseAuthHeaders()),
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(explainSystemRecordsError(data, "guardar"));
  }
}

function safeStorageFileName(fileName = "documento") {
  return String(fileName)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase() || "documento";
}

async function uploadRentalDocuments(requestId, fileInputs) {
  const profile = await currentMuseumContext();
  const files = fileInputs.flatMap((input) => (
    Array.from(input.files || []).map((file) => ({ field: input.name, file }))
  ));
  if (!files.length) return [];

  const allowedTypes = new Set([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png",
    "image/webp"
  ]);
  const maximumSize = 15 * 1024 * 1024;
  files.forEach(({ file }) => {
    if (!allowedTypes.has(file.type)) {
      throw new Error(`El archivo ${file.name} no tiene un formato permitido.`);
    }
    if (file.size > maximumSize) {
      throw new Error(`El archivo ${file.name} excede el máximo de 15 MB.`);
    }
  });

  const uploaded = [];
  try {
    for (const { field, file } of files) {
      const uniquePart = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const path = `${profile.museum_id}/${requestId}/${uniquePart}-${safeStorageFileName(file.name)}`;
      const response = await fetch(
        `${supabaseUrl}/storage/v1/object/${supabaseRentalDocumentsBucket}/${path.split("/").map(encodeURIComponent).join("/")}`,
        {
          method: "POST",
          headers: {
            ...(await supabaseAuthHeaders()),
            "Content-Type": file.type,
            "x-upsert": "false"
          },
          body: file
        }
      );
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || `No se pudo guardar ${file.name} en el expediente digital.`);
      }
      uploaded.push({
        campo: field,
        nombre: file.name,
        tipo: file.type,
        tamano: file.size,
        bucket: supabaseRentalDocumentsBucket,
        ruta: path,
        cargadoEn: new Date().toISOString(),
        cargadoPorId: profile.id
      });
    }
    return uploaded;
  } catch (error) {
    if (uploaded.length) {
      await deleteRentalDocuments(uploaded.map((document) => document.ruta)).catch(() => {});
    }
    throw error;
  }
}

async function deleteRentalDocuments(paths = []) {
  if (!paths.length) return;
  const response = await fetch(`${supabaseUrl}/storage/v1/object/${supabaseRentalDocumentsBucket}`, {
    method: "DELETE",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify({ prefixes: paths })
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || "No se pudieron retirar los documentos incompletos.");
  }
}

async function createRentalDocumentDownloadUrl(path, expiresIn = 300) {
  if (!["Administrador", "Ejecutivo"].includes(currentAccessLevel())) {
    throw new Error("Solo Administradores y Ejecutivos pueden abrir documentos de renta.");
  }
  const encodedPath = String(path).split("/").map(encodeURIComponent).join("/");
  const response = await fetch(
    `${supabaseUrl}/storage/v1/object/sign/${supabaseRentalDocumentsBucket}/${encodedPath}`,
    {
      method: "POST",
      headers: await supabaseAuthHeaders(),
      body: JSON.stringify({ expiresIn })
    }
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.signedURL) {
    throw new Error(data.message || "No se pudo crear el enlace privado del documento.");
  }
  return `${supabaseUrl}/storage/v1${data.signedURL}`;
}

function getEmployeeRecords() {
  return employeeRecords;
}

function saveEmployeeRecords(records) {
  employeeRecords = Array.isArray(records) ? records : [];
}

async function syncEmployeeCacheFromSupabase() {
  const session = getSupabaseSession();
  if (!session?.access_token) return false;
  const records = await fetchSupabaseEmployees();
  saveEmployeeRecords(records);
  return true;
}

function getEmployeeById(id) {
  return getEmployeeRecords().find((employee) => employee.id === id) || getEmployeeRecords()[0];
}

function buildEmployeeId(nombre, apellidos) {
  const base = `${nombre}-${apellidos}`.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const records = getEmployeeRecords();
  let id = base || `empleado-${Date.now()}`;
  let index = 2;
  while (records.some((employee) => employee.id === id)) {
    id = `${base}-${index}`;
    index += 1;
  }
  return id;
}

function employeeInitials(employee) {
  const source = `${employee.nombre || ""} ${employee.apellidos || ""}`.trim() || employee.nombreCompleto || "Empleado";
  return source.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function employeeDisplayName(employee) {
  return employee.nombreCompleto || `${employee.nombre || ""} ${employee.apellidos || ""}`.trim();
}

function isSupportAccountDisplay() {
  return Boolean(getSupabaseSession()?.user?.id) &&
    localStorage.getItem(currentAccessLevelKey) === "Soporte Técnico INSTITUVA";
}

function updateCurrentUserFromEmployeeCache() {
  if (isSupportAccountDisplay()) {
    localStorage.removeItem(currentUserPhotoKey);
    return;
  }
  const userName = localStorage.getItem(currentUserKey);
  const sessionEmail = getSupabaseSession()?.user?.email || "";
  if (!userName && !sessionEmail) return;
  const normalizedName = String(userName || "").trim().toLowerCase();
  const normalizedEmail = String(sessionEmail || "").trim().toLowerCase();
  const employee = getEmployeeRecords().find((record) =>
    String(record.correo || "").trim().toLowerCase() === normalizedEmail ||
    employeeDisplayName(record).trim().toLowerCase() === normalizedName
  );
  if (!employee) return;
  localStorage.setItem(currentUserKey, employeeDisplayName(employee));
  if (employee.foto) {
    localStorage.setItem(currentUserPhotoKey, employee.foto);
  } else {
    localStorage.removeItem(currentUserPhotoKey);
  }
}

const legacyFinanceProjectionRows = [
  { id: "ing-aportacion", type: "income", category: "Ingresos", concept: "Aportación Municipal", values: [100000,0,0,0,0,0,0,0,0,0,0,0] },
  { id: "ing-adultos", type: "income", category: "Entradas al Museo", concept: "Entradas Adultos", values: [0,0,26000,26000,26000,26000,26000,26000,26000,26000,26000,26000] },
  { id: "ing-ninos", type: "income", category: "Entradas al Museo", concept: "Entradas Niños", values: [0,0,8666.67,8666.67,8666.67,8666.67,8666.67,8666.67,8666.67,8666.67,8666.67,8666.67] },
  { id: "ing-tabletas", type: "income", category: "Entradas al Museo", concept: "Alquiler de Tabletas", values: [0,0,433.33,433.33,433.33,433.33,433.33,433.33,433.33,433.33,433.33,433.33] },
  { id: "ing-auspicios", type: "income", category: "Ingresos", concept: "Auspicios", values: [0,0,30000,0,30000,30000,0,30000,30000,0,0,30000] },
  { id: "ing-membresias", type: "income", category: "Ingresos", concept: "Membresías", values: [0,0,250,250,250,250,250,250,250,250,250,250] },
  { id: "ing-salas", type: "income", category: "Ingresos", concept: "Alquiler de Salas", values: [0,0,0,1700,1700,1700,1700,1700,1700,1700,1700,1700] },
  { id: "ing-actividades", type: "income", category: "Ingresos", concept: "Actividades", values: [0,0,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000] },
  { id: "ing-tienda", type: "income", category: "Ingresos", concept: "Tienda", values: [0,0,750,750,750,750,750,750,750,750,750,750] },
  { id: "ing-restaurante", type: "income", category: "Ingresos", concept: "Restaurante", values: [0,0,6000,6000,6000,6000,6000,6000,6000,6000,6000,6000] },
  { id: "ing-galas", type: "income", category: "Ingresos", concept: "Galas de Recaudación", values: [0,0,0,0,0,0,0,0,0,0,0,20000] },
  { id: "ing-donaciones", type: "income", category: "Ingresos", concept: "Donaciones", values: Array(12).fill(0) },
  { id: "ing-otros", type: "income", category: "Ingresos", concept: "Otros Ingresos", values: Array(12).fill(0) },
  { id: "exp-asistente-ejecutivo-1", type: "expense", category: "Nómina", concept: "Asistente Ejecutivo 1", values: Array(12).fill(0) },
  { id: "exp-asistente-ejecutivo-2", type: "expense", category: "Nómina", concept: "Asistente Ejecutivo 2", values: Array(12).fill(0) },
  { id: "exp-asistente-ejecutivo-3", type: "expense", category: "Nómina", concept: "Asistente Ejecutivo 3", values: Array(12).fill(0) },
  { id: "exp-produccion", type: "expense", category: "Nómina", concept: "Asistente de producción 1", values: Array(12).fill(2166.67) },
  { id: "exp-produccion-2", type: "expense", category: "Nómina", concept: "Asistente de producción 2", values: Array(12).fill(0) },
  { id: "exp-produccion-3", type: "expense", category: "Nómina", concept: "Asistente de producción 3", values: Array(12).fill(0) },
  { id: "exp-mantenimiento", type: "expense", category: "Nómina", concept: "Personal de Mantenimiento 1", values: [0,1200,1200,1200,1200,1200,1200,1200,1200,1200,1200,1200] },
  { id: "exp-mantenimiento-2", type: "expense", category: "Nómina", concept: "Personal de Mantenimiento 2", values: Array(12).fill(0) },
  { id: "exp-mantenimiento-3", type: "expense", category: "Nómina", concept: "Personal de Mantenimiento 3", values: Array(12).fill(0) },
  { id: "exp-ujieres", type: "expense", category: "Nómina", concept: "Ujier Ejecutivo", values: [0,10240,10240,10240,10240,10240,10240,10240,10240,10240,10240,10240] },
  { id: "exp-ujier-regular-1", type: "expense", category: "Nómina", concept: "Ujier Regular 1", values: Array(12).fill(0) },
  { id: "exp-ujier-regular-2", type: "expense", category: "Nómina", concept: "Ujier Regular 2", values: Array(12).fill(0) },
  { id: "exp-ujier-regular-3", type: "expense", category: "Nómina", concept: "Ujier Regular 3", values: Array(12).fill(0) },
  { id: "exp-ujier-regular-4", type: "expense", category: "Nómina", concept: "Ujier Regular 4", values: Array(12).fill(0) },
  { id: "exp-ujier-regular-5", type: "expense", category: "Nómina", concept: "Ujier Regular 5", values: Array(12).fill(0) },
  { id: "exp-ujier-regular-6", type: "expense", category: "Nómina", concept: "Ujier Regular 6", values: Array(12).fill(0) },
  { id: "exp-ujier-regular-7", type: "expense", category: "Nómina", concept: "Ujier Regular 7", values: Array(12).fill(0) },
  { id: "exp-ujier-regular-8", type: "expense", category: "Nómina", concept: "Ujier Regular 8", values: Array(12).fill(0) },
  { id: "exp-ujier-regular-9", type: "expense", category: "Nómina", concept: "Ujier Regular 9", values: Array(12).fill(0) },
  { id: "exp-ujier-regular-10", type: "expense", category: "Nómina", concept: "Ujier Regular 10", values: Array(12).fill(0) },
  { id: "exp-guias", type: "expense", category: "Nómina", concept: "Guías", values: [0,500,500,500,500,500,500,500,500,500,500,500] },
  { id: "exp-seguridad", type: "expense", category: "Nómina", concept: "Seguridad", values: [0,0,3520,3520,3520,3520,3520,3520,3520,3520,3520,3520] },
  { id: "exp-beneficios", type: "expense", category: "Beneficios", concept: "Seguro Social", values: Array(12).fill(1050) },
  { id: "exp-desempleo", type: "expense", category: "Beneficios", concept: "Desempleo", values: Array(12).fill(0) },
  { id: "exp-vacaciones", type: "expense", category: "Beneficios", concept: "Vacaciones", values: Array(12).fill(0) },
  { id: "exp-bono", type: "expense", category: "Beneficios", concept: "Bono de Navidad", values: Array(12).fill(0) },
  { id: "exp-electricidad", type: "expense", category: "Gastos Operacionales", concept: "Electricidad", values: Array(12).fill(10000) },
  { id: "exp-agua", type: "expense", category: "Gastos Operacionales", concept: "Agua", values: Array(12).fill(500) },
  { id: "exp-internet", type: "expense", category: "Gastos Operacionales", concept: "Internet / Telefonía", values: Array(12).fill(250) },
  { id: "exp-uniformes", type: "expense", category: "Gastos Operacionales", concept: "Uniformes", values: [0,2100,0,0,0,0,0,2100,0,0,0,0] },
  { id: "exp-gastos-produccion", type: "expense", category: "Gastos Operacionales", concept: "Gastos de Producción", values: Array(12).fill(0) },
  { id: "exp-materiales", type: "expense", category: "Gastos Operacionales", concept: "Materiales de producción", values: [0,1000,200,200,200,200,200,200,200,200,200,200] },
  { id: "exp-limpieza", type: "expense", category: "Gastos Operacionales", concept: "Materiales de limpieza", values: [0,1650,1650,1650,1650,1650,1650,1650,1650,1650,1650,1650] },
  { id: "exp-oficina", type: "expense", category: "Gastos Operacionales", concept: "Materiales de oficina", values: [0,1000,200,200,200,200,200,200,200,200,200,200] },
  { id: "exp-publicidad", type: "expense", category: "Gastos Operacionales", concept: "Publicidad", values: Array(12).fill(5000) },
  { id: "exp-reparaciones", type: "expense", category: "Gastos Operacionales", concept: "Reparaciones", values: [0,0,0,0,0,2000,0,0,0,0,0,2000] },
  { id: "exp-seguros", type: "expense", category: "Gastos Operacionales", concept: "Seguros", values: Array(12).fill(1400) },
  { id: "exp-director", type: "expense", category: "Servicios Contratados", concept: "ArtBiz", values: Array(12).fill(4000) },
  { id: "exp-admin", type: "expense", category: "Servicios Contratados", concept: "ArteGrafiko", values: Array(12).fill(3000) },
  { id: "exp-miscelaneos", type: "expense", category: "Otros Gastos", concept: "Misceláneos", values: [0,1500,1500,1500,1500,1500,1500,1500,1500,1500,1500,1500] },
  { id: "exp-reserva", type: "expense", category: "Otros Gastos", concept: "Gastos de representación", values: [0,3000,3000,3000,3000,3000,3000,3000,3000,3000,3000,3000] }
];

// Preserve the historical template and defaults as reference; never seed or overwrite stored amounts.
const defaultFinanceRows = legacyFinanceProjectionRows;

const rentalGeneralRules = [
  "Toda solicitud requiere la aprobación previa del Municipio Autónomo de Guaynabo y se formalizará mediante el documento correspondiente.",
  "La actividad deberá ser compatible con los fines culturales, educativos e institucionales del Museo. No se permiten actividades político-partidistas.",
  "El solicitante deberá presentar identificación con fotografía o, para una entidad jurídica, la resolución corporativa correspondiente.",
  "Se requiere una póliza de responsabilidad pública vigente, con relevo de responsabilidad a favor del Municipio y el Municipio como asegurado adicional, salvo que se autorice una cubierta mediante un programa del MAG.",
  "El pago deberá realizarse antes de la actividad en la Oficina de Recaudaciones del MAG y la evidencia del pago deberá presentarse antes del uso del espacio.",
  "El montaje, la decoración, la escenografía y la instalación o remoción de equipos deberán informarse en la solicitud y coordinarse previamente con la Administración.",
  "No se permite alterar, perforar o afectar paredes, pisos, techos, pintura, superficies ni elementos permanentes del Museo.",
  "El área deberá entregarse en condiciones adecuadas de orden y limpieza. El usuario responderá por los daños ocasionados a las facilidades, equipos o propiedad del Museo.",
  "El solicitante será responsable por la conducta, la seguridad y el cumplimiento de las normas por parte de invitados, empleados, suplidores y contratistas.",
  "El MAG podrá revocar, suspender o modificar una autorización para proteger el interés público, la seguridad, las facilidades o la operación del Museo."
];

const defaultRentalSpaces = [
  {
    id: "ballroom",
    slug: "salon-lito-pena",
    name: "Salón Lito Peña",
    regulatoryName: "Ballroom",
    description: "Espacio exclusivo, elegante y versátil para conferencias, galas, eventos corporativos, actividades culturales y eventos de formato mediano. La renta incluye el foyer frente a los elevadores, ideal para recepción, registro, cóctel, mesas altas o barra de bienvenida.",
    canon: 1000,
    deposit: 500,
    billing: "por evento",
    area: "2,596 pies²",
    capacity: 100,
    capacityLabel: "100 personas en conferencia / 80 con mesas",
    schedule: "6:00 p.m. - 12:00 a.m.",
    setup: "Según horario coordinado con la Administración",
    breakdown: "12:00 a.m. - 1:00 a.m.",
    status: "Disponible",
    equipment: ["Sonido básico", "Iluminación básica", "Aire acondicionado", "Foyer o área de cóctel"],
    idealFor: ["Galas y bodas", "Conferencias", "Eventos corporativos", "Actividades culturales"],
    requirements: ["Proveedores y detalles del montaje con un mínimo de dos semanas de anticipación", "Aprobación previa para catering, DJ, sonido adicional, tarima y equipo audiovisual", "Decoración previamente ensamblada", "No se permite confeti, humo ni chispas frías"],
    images: [
      "assets/rentals/salon-lito-pena-03.webp",
      "assets/rentals/salon-lito-pena-01.webp",
      "assets/rentals/salon-lito-pena-02.webp",
      "assets/rentals/salon-lito-pena-foyer-01.webp",
      "assets/rentals/salon-lito-pena-foyer-02.webp",
      "assets/rentals/salon-lito-pena-foyer-03.webp"
    ]
  },
  {
    id: "mezzanine",
    slug: "mezzanine-raices",
    name: "Mezzanine Raíces",
    regulatoryName: "Mezzanine",
    description: "Espacio interior amplio y contemporáneo en el primer nivel, integrado a la experiencia cultural del Museo. Su distribución abierta permite conferencias, presentaciones artísticas, exhibiciones temporeras, recepciones y lanzamientos de productos.",
    canon: 1000,
    deposit: 500,
    billing: "por evento",
    area: "3,131 pies²",
    capacity: 150,
    capacityLabel: "Sujeta al plano de montaje aprobado",
    schedule: "Según disponibilidad y autorización del Museo",
    setup: "Coordinado previamente con la Administración",
    breakdown: "Coordinado previamente con la Administración",
    status: "Disponible",
    equipment: ["Área abierta", "Aire acondicionado", "Podio disponible sujeto a coordinación"],
    idealFor: ["Conferencias", "Presentaciones culturales", "Exhibiciones temporeras", "Lanzamientos de productos"],
    requirements: ["El montaje debe proteger las vitrinas, obras y elementos museográficos", "Los pasillos, salidas y accesos deberán permanecer despejados"],
    images: [
      "assets/rentals/mezzanine-raices-01.webp",
      "assets/rentals/mezzanine-raices-02.webp",
      "assets/rentals/mezzanine-raices-03.webp"
    ]
  },
  {
    id: "cine-bienvenida",
    slug: "cine-180",
    name: "Cine 180°",
    regulatoryName: "Espacio audiovisual del Museo",
    description: "Sala audiovisual inmersiva con pantalla panorámica curva para documentales, conferencias, talleres, lanzamientos, presentaciones educativas y experiencias multimedia.",
    canon: 600,
    deposit: 300,
    billing: "por evento",
    area: "Configuración fija",
    capacity: 24,
    capacityLabel: "24 butacas",
    schedule: "Según disponibilidad y autorización del Museo",
    setup: "1 hora, coordinada previamente",
    breakdown: "1 hora",
    status: "Disponible",
    equipment: ["Pantalla panorámica de hasta 180°", "Sistema profesional de proyección", "Sistema profesional de sonido", "Aire acondicionado", "Butacas fijas"],
    idealFor: ["Presentaciones culturales", "Presentaciones de productos", "Conferencias", "Proyecciones educativas"],
    requirements: ["Todo contenido audiovisual deberá entregarse con anticipación para prueba técnica", "La operación de los sistemas estará a cargo de personal autorizado"],
    images: [
      "assets/rentals/cine-180-presentacion-producto.webp",
      "assets/rentals/cine-180-presentacion-cultural.webp",
      "assets/rentals/cine-180-conferenciante.webp"
    ]
  },
  {
    id: "lobby",
    slug: "el-lobby",
    name: "El Lobby",
    regulatoryName: "Vestíbulo (Lobby)",
    description: "Vestíbulo principal del Museo, diseñado para recepciones, registros, cócteles y actividades de bienvenida compatibles con la misión institucional.",
    canon: 600,
    deposit: 300,
    billing: "por evento",
    area: "1,300 pies²",
    capacity: 100,
    capacityLabel: "Sujeta al plano de montaje aprobado",
    schedule: "Según disponibilidad y autorización del Museo",
    setup: "Coordinado previamente con la Administración",
    breakdown: "1 hora",
    status: "Disponible",
    equipment: ["Área abierta", "Aire acondicionado", "Mostradores de recepción"],
    idealFor: ["Recepciones", "Registro de invitados", "Cócteles", "Actividades institucionales"],
    requirements: ["Deberán mantenerse despejadas las entradas, salidas, escaleras y rutas de circulación", "La actividad no podrá interferir con la operación regular sin autorización"],
    images: [
      "assets/rentals/el-lobby-coctel-nocturno.webp",
      "assets/rentals/el-lobby-recepcion-formal.webp",
      "assets/rentals/el-lobby-registro-bienvenida.webp"
    ]
  },
  {
    id: "plazoleta",
    slug: "terraza-de-la-musica",
    name: "La Terraza de la Música",
    regulatoryName: "Plazoleta",
    description: "Espacio exterior contiguo al anfiteatro, ideal para cafés culturales, música en vivo, encuentros sociales y actividades comunitarias.",
    canon: 600,
    deposit: 300,
    billing: "por evento",
    area: "1,158 pies²",
    capacity: 200,
    capacityLabel: "Sujeta al plano de montaje aprobado",
    schedule: "Según disponibilidad y autorización del Museo",
    setup: "Coordinado previamente con la Administración",
    breakdown: "Coordinado previamente con la Administración",
    status: "Disponible",
    equipment: ["Área exterior parcialmente cubierta"],
    idealFor: ["Café cultural", "Música en vivo", "Recepciones", "Actividades comunitarias"],
    requirements: ["El plan deberá considerar condiciones del tiempo y seguridad de equipos", "Tarimas, sonido, iluminación y mobiliario requieren aprobación previa"],
    images: [
      "assets/rentals/la-terraza-cafe-vista-frontal.webp",
      "assets/rentals/la-terraza-cafe-vista-amplia.webp",
      "assets/rentals/la-terraza-cafe-vista-inversa.webp"
    ]
  },
  {
    id: "salon-adiestramiento",
    slug: "salon-multiuso",
    name: "Salón Multiuso",
    regulatoryName: "Salón de Adiestramiento (Usos Múltiples)",
    description: "Salón flexible para actividades educativas, ensayos, talleres, clases, reuniones, conferencias y presentaciones compatibles con los fines del Museo.",
    canon: 300,
    deposit: 50,
    billing: "evento completo · $40 por hora",
    hourlyRate: 40,
    minimumHours: 2,
    fullEventHours: 8,
    area: "Configuración flexible",
    capacity: 60,
    capacityLabel: "60 personas, sujeto al plano de montaje aprobado",
    schedule: "8:00 a. m. - 10:00 p. m.",
    setup: "1 hora, coordinada previamente",
    breakdown: "1 hora",
    status: "Disponible",
    equipment: ["No incluye equipos"],
    idealFor: ["Talleres y clases", "Ensayos", "Reuniones", "Presentaciones de productos"],
    requirements: [
      "Evento completo: $300 por un máximo de 8 horas",
      "La fianza para bloquear la fecha del evento completo es de $50",
      "Alquiler por hora: $40, con reservación mínima de 2 horas y costo mínimo de $80",
      "En el alquiler por horas no aplica fianza",
      "La distribución deberá conservar rutas de salida y circulación",
      "Equipos especiales, mobiliario y sonido requieren coordinación y aprobación previa"
    ],
    images: [
      "assets/rentals/salon-multiuso-ensayo-orquesta.webp",
      "assets/rentals/salon-multiuso-presentacion-productos.webp",
      "assets/rentals/salon-multiuso-clase-de-baile.webp"
    ]
  },
  {
    id: "anfiteatro",
    slug: "anfiteatro-andy-montanez",
    name: "Anfiteatro Andy Montañez",
    regulatoryName: "Anfiteatro",
    description: "Anfiteatro techado al aire libre para conciertos, presentaciones artísticas, actividades culturales, charlas y eventos institucionales. Incluye un camerino privado para el artista con baño y un camerino comunal para músicos y bailarines.",
    canon: 1000,
    deposit: 500,
    billing: "por evento",
    area: "Anfiteatro techado al aire libre",
    capacity: 120,
    capacityLabel: "120 personas aproximadamente",
    schedule: "Según disponibilidad y autorización del Museo",
    setup: "Coordinado previamente con la Administración",
    breakdown: "Coordinado previamente con la Administración",
    status: "Disponible",
    equipment: ["Tarima fija", "Camerino privado con baño", "Camerino comunal para músicos y bailarines", "Infraestructura para producción sujeta a evaluación técnica"],
    idealFor: ["Conciertos", "Presentaciones artísticas", "Charlas", "Actividades institucionales"],
    requirements: ["Luces, sonido, instrumentos y producción técnica requieren coordinación y aprobación previa", "La capacidad y los accesos de seguridad no podrán alterarse"],
    images: [
      "assets/rentals/anfiteatro-concierto-vista-general.webp",
      "assets/rentals/anfiteatro-concierto-desde-tarima.webp",
      "assets/rentals/anfiteatro-camerino-privado.webp",
      "assets/rentals/anfiteatro-camerino-privado-bano.webp",
      "assets/rentals/anfiteatro-camerino-comunal.webp"
    ]
  },
  {
    id: "estacionamiento",
    slug: "estacionamiento",
    name: "Estacionamiento",
    regulatoryName: "Estacionamiento",
    description: "Área exterior de gran escala disponible para eventos masivos, festivales, ferias y actividades autorizadas compatibles con las operaciones y fines del Museo.",
    canon: 2500,
    deposit: 500,
    billing: "por evento",
    area: "Área exterior del Museo",
    capacity: 0,
    capacityLabel: "Según plan operacional, de seguridad y emergencias aprobado",
    schedule: "Según disponibilidad y autorización del Museo",
    setup: "Según plan de producción aprobado",
    breakdown: "Según plan de producción aprobado",
    status: "Disponible",
    equipment: ["Área exterior; producción, tarima, sonido, iluminación y kioscos no incluidos"],
    idealFor: ["Eventos masivos", "Festivales", "Ferias", "Conciertos exteriores"],
    requirements: ["Requiere plan operacional, técnico, de seguridad, emergencias, tránsito, accesos y manejo de desperdicios", "Tarimas, kioscos, generadores, sonido e iluminación requieren aprobación previa"],
    images: [
      "assets/rentals/estacionamiento-evento-vista-aerea-general.webp",
      "assets/rentals/estacionamiento-evento-vista-aerea-cercana.webp",
      "assets/rentals/estacionamiento-evento-vista-baja.webp"
    ]
  }
];

function iconSvg(name) {
  return `<svg class="svg-icon" viewBox="0 0 24 24" aria-hidden="true">${iconPaths[name] || iconPaths.file}</svg>`;
}

function getCurrentPage() {
  const segment = window.location.pathname.split("/").pop() || "index.html";
  if (segment.includes(".")) return segment;
  return `${segment}.html`;
}

function isLoginPage() {
  return getCurrentPage() === "login.html";
}

const passwordSetupPendingKey = `museo-password-setup-pending-${museoEnvironment.name}`;

function getAuthCallbackParams() {
  if (window.__instituvaAuthCallback) return window.__instituvaAuthCallback;
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const query = new URLSearchParams(window.location.search);
  const read = (key) => hash.get(key) || query.get(key);
  return {
    invitation_token: read("invitation_token"),
    access_token: read("access_token"),
    refresh_token: read("refresh_token"),
    type: read("type"),
    token_hash: read("token_hash"),
    code: read("code"),
    error_description: read("error_description"),
    error: read("error"),
    error_code: read("error_code"),
    expires_in: read("expires_in"),
    token_type: read("token_type")
  };
}

function isPasswordSetupCallback(params = getAuthCallbackParams()) {
  if (params.invitation_token || params.error_description || params.error || params.code) return true;
  return ["invite", "recovery"].includes(params.type || "");
}

function markPasswordSetupPending() {
  sessionStorage.setItem(passwordSetupPendingKey, "1");
}

function clearPasswordSetupPending() {
  sessionStorage.removeItem(passwordSetupPendingKey);
}

function isPasswordSetupPending() {
  return sessionStorage.getItem(passwordSetupPendingKey) === "1";
}

function resolvePageMeta() {
  const currentPage = getCurrentPage();
  const meta = appPages[currentPage] || appPages["dashboard.html"];
  if (currentPage === "dashboard.html" || currentPage === "index.html") {
    const loggedUser = isSupportAccountDisplay() ? "INSTITUVA IT" : localStorage.getItem(currentUserKey);
    return {
      ...meta,
      subtitle: loggedUser ? `Bienvenido, ${loggedUser}` : "Panel principal del sistema."
    };
  }
  return meta;
}

function resolveShortcutGroup(page = getCurrentPage()) {
  return moduleShortcutGroups.find((group) => group.pages.includes(page));
}

function renderPageShortcuts() {
  const currentPage = getCurrentPage();
  const basePages = ["index.html", "dashboard.html", "login.html"];
  const group = resolveShortcutGroup(currentPage);
  const utilityLinks = basePages.includes(currentPage)
    ? []
    : [
        group?.backHref
          ? { href: group.backHref, label: "Atrás", icon: "arrowLeft" }
          : { type: "back", label: "Atrás", icon: "arrowLeft" },
        { href: "dashboard.html", label: group?.homeLabel || "Home", icon: "dashboard" }
      ];
  const groupLinks = (group?.links || []).filter(link => !hasModuleProfile() || profilePageAllowed(link.href));
  const links = [...utilityLinks, ...groupLinks];

  if (!links.length) return "";

  return `
    <nav class="page-shortcuts" aria-label="Accesos rápidos de la página">
      ${links.map((link) => {
        const href = link.instituvaPath && typeof instituvaAppUrl === "function"
          ? instituvaAppUrl(link.instituvaPath)
          : link.href;
        const isActive = href === currentPage || link.href === currentPage;
        const attributes = link.type === "back"
          ? 'href="#" data-history-back'
          : `href="${href}"`;
        return `
          <a class="page-shortcut${isActive ? " is-active" : ""}" ${attributes} aria-current="${isActive ? "page" : "false"}">
            ${iconSvg(link.icon)}
            <span>${safeHtml(link.label)}</span>
          </a>
        `;
      }).join("")}
    </nav>
  `;
}

function renderSidebar() {
  const sidebar = document.querySelector("[data-sidebar]");
  if (!sidebar) return;

  const currentPage = getCurrentPage();
  const groupsMarkup = navigationGroups.map((group) => {
    const links = group.items.filter((item) => {
      if (hasModuleProfile()) return profilePageAllowed(item.href);
      if (item.href === "dashboard.html" || item.href === "login.html") return true;
      if (hasAdministrativeWorkspaceAccess()) return true;
      return Boolean(moduleAccessChecks[item.href]?.());
    }).map((item) => {
      const isActive = item.href === currentPage || (item.activePages || []).includes(currentPage) || (currentPage === "index.html" && item.href === "dashboard.html");
      return `
        <li>
          <a class="nav-link${isActive ? " is-active" : ""}" href="${item.href}" aria-current="${isActive ? "page" : "false"}">
            <span class="nav-icon">${iconSvg(item.icon)}</span>
            <span>${hasModuleProfile() && item.href === "employee-portal.html" ? "Mi espacio" : item.href === "ujieres.html" ? "Calendario de Ujieres" : item.label}</span>
          </a>
        </li>
      `;
    }).join("");

    return `
      <nav class="sidebar-section" aria-label="${group.label}">
        <p class="sidebar-section-title">${group.label}</p>
        <ul class="nav-list">${links}</ul>
      </nav>
    `;
  }).join("");

  sidebar.innerHTML = `
    <a class="brand" href="dashboard.html" aria-label="Museo de la Música de Puerto Rico">
      <img class="brand-logo" src="images/logo-horizontal.jpg" alt="Museo de la Música de Puerto Rico">
      <span class="brand-mark">${iconSvg("file")}</span>
      <span class="brand-copy">
        <span class="brand-title">Museo de la Música</span>
        <span class="brand-subtitle">Puerto Rico - Guaynabo</span>
      </span>
    </a>
    ${groupsMarkup}
  `;

  const logo = sidebar.querySelector(".brand-logo");
  const brand = sidebar.querySelector(".brand");
  if (logo && brand) {
    if (logo.complete && logo.naturalWidth > 0) brand.classList.add("has-logo");
    logo.addEventListener("load", () => brand.classList.add("has-logo"));
    logo.addEventListener("error", () => brand.classList.remove("has-logo"));
  }
}

function filterDashboardModules() {
  if (!["dashboard.html", "index.html"].includes(getCurrentPage()) || (!hasModuleProfile() && hasAdministrativeWorkspaceAccess())) return;
  document.querySelectorAll(".module-grid .module-card[href]").forEach((card) => {
    const href = card.getAttribute("href");
    card.hidden = !(hasModuleProfile() ? profilePageAllowed(href) : Boolean(moduleAccessChecks[href]?.()));
  });
}

function filterProfileModuleLinks() {
  if (!hasModuleProfile()) return;
  document.querySelectorAll('.page-content a[href]').forEach(link => {
    const page = (link.getAttribute('href') || '').split('?')[0];
    if (profilePageModules[page]) link.hidden = !profilePageAllowed(page);
  });
}

function renderHeader() {
  const header = document.querySelector("[data-header]");
  if (!header) return;

  const meta = resolvePageMeta();
  const supportAccount = isSupportAccountDisplay();
  const loggedUser = supportAccount ? "INSTITUVA IT" : localStorage.getItem(currentUserKey);
  const loggedUserPhoto = supportAccount ? "assets/brand/instituva-ai-symbol.svg" : localStorage.getItem(currentUserPhotoKey);
  const accountLabel = loggedUser || "Entrar a mi cuenta";
  const accountVisual = loggedUserPhoto
    ? `<img class="account-photo" src="${loggedUserPhoto}" alt="Foto de ${safeHtml(accountLabel)}">`
    : iconSvg("users");
  const accountControl = loggedUser
    ? `
      <div class="account-menu-wrap">
        <button class="account-button is-logged-in" type="button" data-account-menu-button aria-expanded="false">
          ${accountVisual}
          <span>${safeHtml(accountLabel)}</span>
          ${iconSvg("chevron")}
        </button>
        <div class="account-menu" data-account-menu hidden>
          <a href="employee-portal.html">Mi cuenta</a>
          <button type="button" data-logout-button>Cerrar sesión</button>
        </div>
      </div>
    `
    : `
      <a class="account-button" href="login.html">
        ${iconSvg("users")}
        <span>${safeHtml(accountLabel)}</span>
        ${iconSvg("chevron")}
      </a>
    `;
  header.innerHTML = `
    <div class="header-left">
      <button class="menu-toggle" type="button" aria-label="Abrir navegacion" data-menu-toggle>
        <span class="menu-lines"></span>
      </button>
      <div class="header-title">
        <h1>${meta.title}</h1>
        <p>${meta.subtitle}</p>
        ${renderPageShortcuts()}
      </div>
    </div>
    <div class="header-right">
      <button class="notification-button" type="button" aria-label="Notificaciones" data-notification-menu-button aria-expanded="false">
        ${iconSvg("bell")}
        <span class="notification-badge">3</span>
      </button>
      <div class="notification-menu" data-notification-menu hidden>
        <p class="page-kicker">Notificaciones</p>
        <h3>Alertas del Sistema</h3>
        <a href="notificaciones.html">
          <strong>Temperatura y humedad</strong>
          <span>Revise las alertas ambientales de exhibiciones.</span>
        </a>
        <a href="calendario.html">
          <strong>Calendario de eventos</strong>
          <span>Hay actividades administrativas pendientes de revisión.</span>
        </a>
        <a href="recursos-humanos.html">
          <strong>Recursos Humanos</strong>
          <span>Verifique asistencia, perfiles y accesos del personal.</span>
        </a>
      </div>
      ${accountControl}
    </div>
  `;
}

function bindHeaderActions() {
  document.querySelector("[data-history-back]")?.addEventListener("click", (event) => {
    event.preventDefault();
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    window.location.href = "dashboard.html";
  });

  const accountButton = document.querySelector("[data-account-menu-button]");
  const accountMenu = document.querySelector("[data-account-menu]");
  if (accountButton && accountMenu) {
    accountButton.addEventListener("click", (event) => {
      event.stopPropagation();
      const nextState = !accountMenu.hidden;
      accountMenu.hidden = nextState;
      accountButton.setAttribute("aria-expanded", String(!nextState));
    });

    document.addEventListener("click", (event) => {
      if (accountMenu.hidden) return;
      if (accountMenu.contains(event.target) || accountButton.contains(event.target)) return;
      accountMenu.hidden = true;
      accountButton.setAttribute("aria-expanded", "false");
    });
  }

  document.querySelector("[data-logout-button]")?.addEventListener("click", () => {
    clearLoginState(true, "logout");
  });
}

function renderFooter() {
  const footer = document.querySelector("[data-footer]");
  if (!footer) return;

  footer.innerHTML = `
    <span>© 2026 INSTITUVA. Todos los derechos reservados.</span>
    <span>Sistema Administrativo v4.0</span>
  `;
}

function bindSidebarToggle() {
  const toggle = document.querySelector("[data-menu-toggle]");
  const backdrop = document.querySelector("[data-sidebar-backdrop]");

  if (toggle) {
    toggle.addEventListener("click", () => {
      document.body.classList.toggle("sidebar-open");
    });
  }

  if (backdrop) {
    backdrop.addEventListener("click", () => {
      document.body.classList.remove("sidebar-open");
    });
  }

  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      document.body.classList.remove("sidebar-open");
    });
  });
}

function bindNotificationMenu() {
  const button = document.querySelector("[data-notification-menu-button]");
  const menu = document.querySelector("[data-notification-menu]");
  if (!button || !menu) return;

  button.addEventListener("click", (event) => {
    event.stopPropagation();
    const nextState = !menu.hidden;
    menu.hidden = nextState;
    button.setAttribute("aria-expanded", String(!nextState));
  });

  document.addEventListener("click", (event) => {
    if (menu.hidden) return;
    if (menu.contains(event.target) || button.contains(event.target)) return;
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
  });
}

function bindPasswordVisibility() {
  document.querySelectorAll('[data-password-visibility]').forEach(button => {
    const input = document.getElementById(button.dataset.passwordVisibility);
    if (!input) return;
    const label = button.getAttribute('aria-label').replace(/^Mostrar /, '');
    const reset = () => {
      input.type = 'password';
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', `Mostrar ${label}`);
      button.title = `Mostrar ${label}`;
      const slash = button.querySelector('[data-visibility-slash]');
      if (slash) slash.hidden = true;
    };
    button.addEventListener('click', () => {
      if (input.disabled) return;
      const start = input.selectionStart, end = input.selectionEnd;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(reveal));
      button.setAttribute('aria-label', `${reveal ? 'Ocultar' : 'Mostrar'} ${label}`);
      button.title = button.getAttribute('aria-label');
      const slash = button.querySelector('[data-visibility-slash]');
      if (slash) slash.hidden = !reveal;
      // Synchronous user gesture preserves mobile keyboard and caret.
      input.focus({ preventScroll: true });
      if (start !== null && end !== null) input.setSelectionRange(start, end);
    });
    input.form?.addEventListener('reset', reset);
  });
}

function bindLoginDemo() {
  const form = document.querySelector("[data-login-form]");
  if (!form) return;
  bindPasswordVisibility();

  const loginCard = document.querySelector("[data-login-card]");
  const message = document.querySelector("[data-login-message]");
  const inviteCard = document.querySelector("[data-invite-acceptance]");
  const inviteForm = document.querySelector("[data-invite-password-form]");
  const inviteMessage = document.querySelector("[data-invite-password-message]");
  const recoveryCard = document.querySelector("[data-recovery-card]");
  const recoveryForm = document.querySelector("[data-recovery-form]");
  const recoveryMessage = document.querySelector("[data-recovery-message]");
  const reason = new URLSearchParams(window.location.search).get("reason");
  const capturedCallback = getAuthCallbackParams();
  const callback = { ...capturedCallback };
  Object.keys(capturedCallback).forEach(key => { capturedCallback[key] = null; delete capturedCallback[key]; });
  delete window.__instituvaAuthCallback;

  const callbackPresent = isPasswordSetupCallback(callback);
  let setupSession = null;
  let pendingSession = null;
  let setupGeneration = 0;
  const setupSessionKey = `${passwordSetupPendingKey}-session`;
  const setupSubmit = inviteForm?.querySelector('button[type="submit"]');
  const setupCancel = document.querySelector("[data-password-setup-cancel]");
  const setupContinue = document.querySelector("[data-password-setup-continue]");
  let pendingEmailToken = null;
  const disableSetup = (disabled) => {
    inviteForm?.querySelectorAll('input, button[type="submit"]').forEach(field => { field.disabled = disabled; });
    if (setupSubmit) setupSubmit.disabled = disabled;
  };
  disableSetup(true);
  if (inviteForm) inviteForm.hidden = true;
  const cleanCallbackUrl = () => {
    const clean = new URL(window.location.href);
    ["invitation_token", "access_token", "refresh_token", "token_hash", "code", "type", "expires_in", "token_type", "error_description", "error", "error_code"].forEach(key => clean.searchParams.delete(key));
    window.history.replaceState(null, "", `${clean.pathname}${clean.search}`);
  };
  cleanCallbackUrl();
  const wipe = (value) => {
    if (!value) return;
    Object.keys(value).forEach(key => { value[key] = null; delete value[key]; });
  };
  const releaseSession = (session) => {
    if (!session) return;
    // Best-effort revocation uses only the acceptance token, never a previous account.
    if (session.access_token) void closeSupabasePasswordSetupSession({ access_token: session.access_token }).catch(() => {});
    wipe(session);
  };
  const clearSetup = (revoke = true) => {
    ++setupGeneration;
    if (revoke) { releaseSession(setupSession); if (pendingSession !== setupSession) releaseSession(pendingSession); }
    else { wipe(setupSession); wipe(pendingSession); }
    setupSession = null;
    pendingSession = null;
    wipe(pendingEmailToken);
    pendingEmailToken = null;
    if (setupContinue) setupContinue.hidden = true;
    sessionStorage.removeItem(setupSessionKey);
    sessionStorage.removeItem(`${passwordSetupPendingKey}-callback`);
    clearPasswordSetupVerifier();
    clearPasswordSetupPending();
    wipe(callback);
    delete window.__instituvaAuthCallback;
    inviteForm?.reset();
    disableSetup(true);
    if (inviteForm) inviteForm.hidden = true;
    cleanCallbackUrl();
  };
  window.addEventListener("pagehide", () => clearSetup());
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      clearSetup();
      if (inviteCard) inviteCard.hidden = true;
      if (loginCard) loginCard.hidden = false;
    }
  });
  const showPasswordSetup = () => {
    if (loginCard) loginCard.hidden = true;
    if (recoveryCard) recoveryCard.hidden = true;
    if (inviteCard) inviteCard.hidden = false;
    markPasswordSetupPending();
  };
  const failSetup = (error) => {
    clearSetup();
    if (setupCancel) setupCancel.disabled = false;
    if (loginCard) loginCard.hidden = false;
    if (inviteCard) inviteCard.hidden = true;
    if (message) {
      message.textContent = safePasswordSetupMessage(error);
      message.className = "login-help error";
    }
  };
  const prepareSetup = async (sessionPromise, type) => {
    const generation = ++setupGeneration;
    showPasswordSetup();
    disableSetup(true);
    if (inviteMessage) { inviteMessage.textContent = "Validando enlace y vinculación..."; inviteMessage.className = "login-help"; }
    let candidate = null;
    try {
      candidate = await sessionPromise;
      if (generation !== setupGeneration) { releaseSession(candidate); return; }
      pendingSession = candidate;
      const validated = await validateSupabasePasswordSetupSession(candidate, type);
      if (generation !== setupGeneration) { releaseSession(validated); return; }
      setupSession = validated;
      // No session tokens or user data are persisted in browser storage.
      if (candidate !== validated) wipe(candidate);
      pendingSession = null;
      disableSetup(false);
      if (inviteForm) inviteForm.hidden = false;
      if (inviteMessage) { inviteMessage.textContent = "Enlace validado. Toque Nueva contraseña para escribir y después confírmela."; inviteMessage.className = "login-help success"; }
    } catch (error) {
      if (generation === setupGeneration) failSetup(error);
    } finally { candidate = null; sessionPromise = null; }
  };
  sessionStorage.removeItem(setupSessionKey); // Remove sessions left by the previous implementation.
  if (callback.error_description || callback.error) {
    failSetup(passwordSetupError(callback.error_code === "otp_expired" ? "link_unavailable" : "invalid_link"));
  } else if (callbackPresent && inviteCard && inviteForm) {
    if (callback.invitation_token) {
      pendingEmailToken = { invitation_token: callback.invitation_token, type: 'invite' };
      showPasswordSetup();
      if (setupContinue) { setupContinue.hidden = false; setupContinue.disabled = false; }
      if (inviteMessage) inviteMessage.textContent = "Primero pulse Continuar y validar invitación. Después aparecerán los campos para crear su contraseña. La invitación dura 24 horas.";
    } else if (callback.access_token && ["invite", "recovery"].includes(callback.type)) {
      void prepareSetup(Promise.resolve({ access_token: callback.access_token, refresh_token: callback.refresh_token }), callback.type);
    } else if (callback.token_hash && ["invite", "recovery"].includes(callback.type)) {
      // Opening/prefetching the email landing page must not consume its token.
      // Keep it only in memory, and exchange exactly once after an explicit click.
      pendingEmailToken = { token_hash: callback.token_hash, type: callback.type };
      showPasswordSetup();
      if (setupContinue) { setupContinue.hidden = false; setupContinue.disabled = false; }
      if (inviteMessage) inviteMessage.textContent = "Pulse Continuar para validar el enlace y crear su contraseña. Abrir esta página todavía no acepta la invitación.";
    } else if (callback.code) {
      void prepareSetup(exchangeSupabasePasswordSetupCode(callback.code), callback.type);
    } else { failSetup(passwordSetupError("invalid_link")); }
  } else if (isPasswordSetupPending()) {
    failSetup(passwordSetupError("invalid_link"));
  }
  wipe(callback);
  delete window.__instituvaAuthCallback;
  clearPasswordSetupVerifier();
  setupContinue?.addEventListener("click", () => {
    if (!pendingEmailToken || setupContinue.disabled) return;
    setupContinue.disabled = true;
    setupContinue.hidden = true;
    const token = pendingEmailToken;
    pendingEmailToken = null;
    const type = token.type;
    const verification = token.invitation_token ? redeemSupabaseEmployeeInvitation(token.invitation_token) : verifySupabaseEmailToken(token);
    wipe(token);
    void prepareSetup(verification, type);
  });

  if (message && reason === "invalid-link" && !callbackPresent) {
    message.textContent = safePasswordSetupMessage(passwordSetupError("invalid_link"));
    message.className = "login-help error";
  }
  if (message && reason === "password-created" && !callbackPresent) {
    message.textContent = "Activación completada. Inicie sesión con su nueva contraseña.";
    message.className = "login-help success";
  }
  if (message && reason === "password-created-logout-pending" && !callbackPresent) {
    message.textContent = "Contraseña guardada. No se pudo confirmar el cierre de la sesión temporal. Contacte a Administración.";
    message.className = "login-help error";
  }
  if (message && reason === "idle") {
    message.textContent = "La sesión se cerró automáticamente por inactividad.";
    message.className = "login-help";
  }
  if (message && reason === "logout") {
    message.textContent = "Sesión cerrada correctamente.";
    message.className = "login-help";
  }

  const returnToLoginAccess = () => {
    clearSetup();
    if (inviteCard) inviteCard.hidden = true;
    if (recoveryCard) recoveryCard.hidden = true;
    if (loginCard) loginCard.hidden = false;
    if (message) { message.textContent = "Activación cancelada. Use un enlace válido para volver a intentarlo."; message.className = "login-help"; }
  };

  document.querySelector("[data-recovery-toggle]")?.addEventListener("click", () => {
    recoveryForm.elements.email.value = form.elements.username.value || "";
    loginCard.hidden = true;
    recoveryCard.hidden = false;
  });
  document.querySelector("[data-recovery-cancel]")?.addEventListener("click", () => {
    recoveryCard.hidden = true;
    loginCard.hidden = false;
  });
  document.querySelector("[data-password-setup-cancel]")?.addEventListener("click", () => {
    returnToLoginAccess();
  });
  recoveryForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = recoveryForm.querySelector('button[type="submit"]');
    button.disabled = true;
    recoveryMessage.textContent = "Solicitando enlace seguro...";
    recoveryMessage.className = "login-help";
    try {
      await requestSupabasePasswordRecovery(String(new FormData(recoveryForm).get("email") || "").trim());
      recoveryMessage.textContent = "Si el correo está registrado, recibirá un enlace para crear una nueva contraseña.";
      recoveryMessage.className = "login-help success";
    } catch (error) {
      const raw = safePasswordSetupMessage(error);
      const rateLimited = error?.code === "rate_limited";
      recoveryMessage.textContent = rateLimited
        ? "Se enviaron demasiados correos en poco tiempo. Espere unos minutos o use el último enlace recibido. También puede volver al acceso e entrar con su contraseña actual."
        : (raw || "No se pudo solicitar el enlace.");
      recoveryMessage.className = "login-help error";
    } finally { button.disabled = false; }
  });

  inviteForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!setupSession || setupSubmit?.disabled) return;
    const formData = new FormData(inviteForm);
    let password = String(formData.get("password") || "");
    let confirmation = String(formData.get("passwordConfirmation") || "");
    const strongPassword = password.length >= 12 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password);

    if (!strongPassword) {
      if (inviteMessage) {
        inviteMessage.textContent = "La contraseña debe tener 12 caracteres o más, con mayúscula, minúscula, número y símbolo.";
        inviteMessage.className = "login-help error";
      }
      return;
    }
    if (password !== confirmation) {
      if (inviteMessage) {
        inviteMessage.textContent = "Las contraseñas no coinciden.";
        inviteMessage.className = "login-help error";
      }
      return;
    }

    const submitButton = inviteForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    if (inviteMessage) {
      inviteMessage.textContent = "Activando la cuenta...";
      inviteMessage.className = "login-help";
    }

    disableSetup(true);
    if (setupCancel) setupCancel.disabled = true;
    const generation = setupGeneration;
    try {
      if (!setupSession) throw passwordSetupError("invalid_link");
      await updateSupabaseSetupPassword(setupSession, password);
      if (generation !== setupGeneration) return;
      const logoutSession = { access_token: setupSession.access_token };
      clearSetup(false);
      let logoutPending = false;
      try { await closeSupabasePasswordSetupSession(logoutSession); }
      catch { logoutPending = true; }
      finally { wipe(logoutSession); }
      const destination = new URL(passwordRecoveryRedirectUrl());
      destination.searchParams.set("reason", logoutPending ? "password-created-logout-pending" : "password-created");
      window.location.replace(destination.href);
    } catch (error) {
      if (generation === setupGeneration) failSetup(error);
    } finally {
      password = ""; confirmation = "";
      formData.delete("password"); formData.delete("passwordConfirmation");
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const username = formData.get("username");
    const password = formData.get("password");

    if (username.includes("@")) {
      try {
        if (message) {
          message.textContent = "Verificando acceso...";
          message.className = "login-help";
        }
        const session = await signInWithSupabase(username, password);
        const profile = await fetchSupabaseProfile();
        localStorage.setItem(currentUserKey, profile?.full_name || session.user.email || username);
        localStorage.setItem(currentAccessLevelKey, profile?.role === "instituva_support" ? "Soporte Técnico INSTITUVA" : profile?.role === "administrador" ? "Administrador" : profile?.role === "ejecutivo" ? "Ejecutivo" : "Empleado");
        localStorage.removeItem(currentUserPhotoKey);
        await refreshCurrentPermissions();
        window.location.href = resolvePostLoginDestination();
        return;
      } catch (error) {
        clearLoginState(false);
        if (message) {
          message.textContent = "No se pudo entrar. Verifique el correo electrónico y la contraseña asignados por Administración.";
          message.className = "login-help error";
        }
        return;
      }
    }

    if (message) {
      message.textContent = "Use el correo electrónico y la contraseña asignados por Administración.";
      message.className = "login-help error";
    }
  });
}
function bindIdleLogout() {
  let timer = null;
  const hasSession = () => Boolean(getSupabaseSession()?.access_token);

  const schedule = () => {
    if (timer) window.clearTimeout(timer);
    if (!hasSession()) return;
    timer = window.setTimeout(async () => {
      clearAllSensitiveModuleUnlocks();
      await recordSecurityAuditEvent("SESSION_IDLE_LOGOUT", "session", "closed", {
        idle_ms: SESSION_IDLE_MS
      });
      clearLoginState(true, "idle");
    }, SESSION_IDLE_MS);
  };

  ["click", "keydown", "mousemove", "scroll", "touchstart"].forEach((eventName) => {
    window.addEventListener(eventName, schedule, { passive: true });
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) schedule();
  });

  schedule();
}

function rentalMoney(value) {
  return Number(value || 0).toLocaleString("es-PR", { style: "currency", currency: "USD" });
}

function rentalSpaceCard(space) {
  const cover = space.images?.[0] || "";
  const displayName = space.slug === "salon-lito-pena"
    ? "Salón<br>Lito Peña"
    : safeHtml(space.name);
  return `
    <article class="rental-space-card">
      <a class="rental-space-card-image" href="renta-espacio.html?espacio=${encodeURIComponent(space.slug)}">
        <img src="${safeHtml(cover)}" alt="${safeHtml(space.name)}" loading="lazy">
      </a>
      <div class="rental-space-card-body">
        <div class="rental-space-card-heading">
          <div>
            <p class="rental-regulatory-name">${safeHtml(space.regulatoryName)}</p>
            <h3>${displayName}</h3>
          </div>
          <span class="rental-status-badge">${safeHtml(space.status)}</span>
        </div>
        <p>${safeHtml(space.description)}</p>
        <div class="rental-card-facts">
          <span><strong>${rentalMoney(space.canon)}</strong> ${safeHtml(space.billing)}</span>
          <span>${space.slug === "salon-multiuso"
            ? `<strong>${rentalMoney(space.deposit)}</strong> fianza solo evento completo`
            : `<strong>${rentalMoney(space.deposit)}</strong> fianza`}</span>
          <span><strong>${safeHtml(space.area)}</strong></span>
        </div>
        <a class="button rental-card-button" href="renta-espacio.html?espacio=${encodeURIComponent(space.slug)}">Ver espacio y solicitar</a>
      </div>
    </article>
  `;
}

function bindRentalCatalog() {
  const catalog = document.querySelector("[data-rental-catalog]");
  if (!catalog) return;
  catalog.innerHTML = defaultRentalSpaces.map(rentalSpaceCard).join("");
}

function bindRentalGeneralRules() {
  document.querySelectorAll("[data-rental-general-rules]").forEach((list) => {
    list.innerHTML = rentalGeneralRules.map((rule) => `<li>${safeHtml(rule)}</li>`).join("");
  });
}

function bindRentalSpacePage() {
  const detail = document.querySelector("[data-rental-public-detail]");
  if (!detail) return;

  const params = new URLSearchParams(window.location.search);
  const requestedSlug = params.get("espacio");
  const space = defaultRentalSpaces.find((item) => item.slug === requestedSlug) || defaultRentalSpaces[0];
  const displayName = space.slug === "salon-lito-pena"
    ? "Salón<br>Lito Peña"
    : safeHtml(space.name);
  const pageTitle = document.querySelector("[data-rental-public-title]");
  const pageSubtitle = document.querySelector("[data-rental-public-subtitle]");
  if (pageTitle) pageTitle.textContent = space.name;
  if (pageSubtitle) pageSubtitle.textContent = space.regulatoryName;
  document.title = `${space.name} | Renta de Espacios`;
  const priceDescription = space.slug === "salon-multiuso"
    ? `${rentalMoney(space.canon)} evento completo (hasta ${space.fullEventHours} horas) · ${rentalMoney(space.hourlyRate)} por hora (mínimo ${space.minimumHours} horas)`
    : `${rentalMoney(space.canon)} ${safeHtml(space.billing)}`;
  const depositDescription = space.slug === "salon-multiuso"
    ? `${rentalMoney(space.deposit)} solo para evento completo · No aplica por horas`
    : rentalMoney(space.deposit);

  const listMarkup = (items) => items.map((item) => `<li>${safeHtml(item)}</li>`).join("");
  detail.innerHTML = `
    <section class="rental-detail-hero">
      <div class="rental-detail-main-image">
        <img src="${safeHtml(space.images[0])}" alt="${safeHtml(space.name)}" data-rental-main-image>
      </div>
      <div class="rental-detail-copy" data-rental-space-slug="${safeHtml(space.slug)}">
        <p class="page-kicker">${safeHtml(space.regulatoryName)}</p>
        <h2>${displayName}</h2>
        <p>${safeHtml(space.description)}</p>
        <div class="rental-price-block">
          <div><span>Canon</span><strong>${priceDescription}</strong></div>
          <div><span>Fianza reembolsable</span><strong>${depositDescription}</strong></div>
        </div>
        <a class="button submit-button" href="solicitud-renta.html?espacio=${encodeURIComponent(space.id)}">Solicitar este espacio</a>
      </div>
    </section>

    <div class="rental-thumbnail-grid" aria-label="Galería de ${safeHtml(space.name)}">
      ${space.images.map((image, index) => `
        <button type="button" class="${index === 0 ? "is-active" : ""}" data-rental-thumbnail="${safeHtml(image)}" aria-label="Ver fotografía ${index + 1}">
          <img src="${safeHtml(image)}" alt="" loading="lazy">
        </button>
      `).join("")}
    </div>

    <section class="rental-detail-facts">
      <div><span>Área</span><strong>${safeHtml(space.area)}</strong></div>
      <div><span>Capacidad</span><strong>${safeHtml(space.capacityLabel)}</strong></div>
      <div><span>Horario</span><strong>${safeHtml(presentClock(space.schedule))}</strong></div>
      <div><span>Montaje</span><strong>${safeHtml(presentClock(space.setup))}</strong></div>
      <div><span>Desmontaje</span><strong>${safeHtml(presentClock(space.breakdown))}</strong></div>
    </section>

    <section class="rental-detail-columns">
      <article>
        <h3>Ideal para</h3>
        <ul>${listMarkup(space.idealFor || [])}</ul>
      </article>
      <article>
        <h3>Incluye</h3>
        <ul>${listMarkup(space.equipment || [])}</ul>
      </article>
    </section>
  `;

  detail.addEventListener("click", (event) => {
    const thumbnail = event.target.closest("[data-rental-thumbnail]");
    if (!thumbnail) return;
    const mainImage = detail.querySelector("[data-rental-main-image]");
    if (mainImage) mainImage.src = thumbnail.dataset.rentalThumbnail;
    detail.querySelectorAll("[data-rental-thumbnail]").forEach((button) => {
      button.classList.toggle("is-active", button === thumbnail);
    });
  });
}

async function callInstitutionalDataBridge(body) {
  const response = await fetch(`${supabaseUrl}/functions/v1/institutional-data-bridge`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify(body)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.message || result?.error || "El puente Instituva rechazó la operación.");
  }
  return result;
}

async function callRentalApprovalControl(functionName, payload) {
  if (typeof isInstitutionalDataBackendEnabled === "function" && isInstitutionalDataBackendEnabled()) {
    return callInstitutionalDataBridge({ kind: "rpc", name: functionName, payload });
  }
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: await supabaseAuthHeaders(),
    body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.message || "Supabase rechazó la operación de aprobación.");
  }
  return result;
}

function bindRentalForm() {
  const form = document.querySelector("#rental-form");
  const adminPanel = document.querySelector("[data-rental-admin]");
  if (!form && !adminPanel) return;

  const message = document.querySelector("[data-rental-message]");
  const adminMessage = document.querySelector("[data-rental-admin-message]");
  const requestTitle = document.querySelector("[data-rental-request-title]");
  const spaceSelect = document.querySelector("[data-rental-space]");
  const spaceDetail = document.querySelector("[data-rental-space-detail]");
  const historyBody = document.querySelector("[data-rental-history]");
  const configPanel = document.querySelector("[data-rental-config]");
  const cancellation = document.querySelector("[data-rental-cancellation]");
  const money = (value) => Number(value || 0).toLocaleString("es-PR", { style: "currency", currency: "USD" });
  const currentUser = () => localStorage.getItem(currentUserKey) || "Administrador";
  const canAdjust = () => (typeof hasPermission === "function"
    ? hasPermission("rentals.manage")
    : (Boolean(getSupabaseSession()?.access_token) && ["Administrador", "Ejecutivo"].includes(currentAccessLevel())));
  const isAuthorizedAdmin = canAdjust();
  const canCreateInternalProduction = () => canAdjust() && Boolean(getSupabaseSession()?.access_token) && currentAccessLevel() === "Administrador";
  const internalProductionControl = document.querySelector("[data-rental-internal-control]");
  const internalProductionButton = document.querySelector("[data-rental-internal]");
  const internalProductionStatus = document.querySelector("[data-rental-internal-status]");
  const municipalPaymentSection = document.querySelector("[data-rental-municipal-payment]");
  const municipalReceiptField = document.querySelector("[data-rental-municipal-receipt]");
  const municipalPaymentStatus = document.querySelector("[data-rental-payment-status]");
  const municipalPaymentValidationDate = document.querySelector("[data-rental-payment-validation-date]");
  const municipalPaymentRegisteredBy = document.querySelector("[data-rental-payment-registered-by]");
  const submitButton = form?.querySelector('button[type="submit"]');
  let isInternalProduction = false;
  if (adminPanel) adminPanel.hidden = !isAuthorizedAdmin;
  if (adminPanel && !isAuthorizedAdmin && !form) return;
  const normalizeRentalSpaces = (storedSpaces) => {
    const records = Array.isArray(storedSpaces) ? storedSpaces : [];
    return defaultRentalSpaces.map((defaultSpace) => {
      const storedSpace = records.find((item) => item?.id === defaultSpace.id);
      const mergedSpace = storedSpace ? { ...defaultSpace, ...storedSpace } : { ...defaultSpace };
      if (defaultSpace.id !== "salon-adiestramiento") return mergedSpace;
      return {
        ...mergedSpace,
        canon: 300,
        deposit: 50,
        billing: "evento completo · $40 por hora",
        hourlyRate: 40,
        minimumHours: 2,
        fullEventHours: 8,
        capacity: 60,
        capacityLabel: "60 personas, sujeto al plano de montaje aprobado",
        schedule: "8:00 a. m. - 10:00 p. m.",
        equipment: ["No incluye equipos"],
        requirements: [
          "Evento completo: $300 por un máximo de 8 horas",
          "La fianza para bloquear la fecha del evento completo es de $50",
          "Alquiler por hora: $40, con reservación mínima de 2 horas y costo mínimo de $80",
          "En el alquiler por horas no aplica fianza",
          "La distribución deberá conservar rutas de salida y circulación",
          "Equipos especiales, mobiliario y sonido requieren coordinación y aprobación previa"
        ]
      };
    });
  };
  let spaces = normalizeRentalSpaces(defaultRentalSpaces);
  let requests = [];
  const getSpaces = () => spaces;
  const saveSpaces = async (nextSpaces) => {
    const previousSpaces = spaces;
    spaces = nextSpaces;
    try {
      await saveSystemCollection("renta_espacios", "spaces_v2", spaces);
    } catch (error) {
      spaces = previousSpaces;
      throw error;
    }
  };
  const getRequests = () => requests;
  const saveRequests = async (nextRequests) => {
    const previousRequests = requests;
    requests = nextRequests;
    try {
      await saveSystemCollection("renta_espacios", "requests", requests);
    } catch (error) {
      requests = previousRequests;
      throw error;
    }
  };
  const selectedSpace = () => getSpaces().find((space) => space.id === spaceSelect?.value);
  const dateValue = (name) => form?.elements[name]?.value;
  const daysBetween = () => {
    const start = new Date(`${dateValue("fecha")}T12:00:00`);
    const end = new Date(`${dateValue("fechaFinal") || dateValue("fecha")}T12:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
    return Math.max(1, Math.round((end - start) / 86400000) + 1);
  };
  const hoursBetween = () => {
    const startValue = dateValue("horaInicio");
    const endValue = dateValue("horaFinal");
    if (!startValue || !endValue) return 0;
    const [startHour, startMinute] = startValue.split(":").map(Number);
    const [endHour, endMinute] = endValue.split(":").map(Number);
    return Math.max(0, ((endHour * 60 + endMinute) - (startHour * 60 + startMinute)) / 60);
  };
  const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;
  const requestRange = (request) => ({
    start: new Date(`${request.fecha}T${request.horaInicio || "00:00"}`),
    end: new Date(`${request.fechaFinal || request.fecha}T${request.horaFinal || "23:59"}`)
  });
  const currentCalculation = () => {
    const space = selectedSpace();
    const days = daysBetween();
    const rate = space?.canon || 0;
    const pricingMode = form?.elements.modalidadTarifa?.value || "evento";
    const hours = hoursBetween();
    const isHourlyMultiuse = space?.slug === "salon-multiuso" && pricingMode === "horas";
    const authorizedInternalProduction = isInternalProduction && canCreateInternalProduction();
    const standardRate = isHourlyMultiuse ? Number(space.hourlyRate || 0) : rate;
    const unitRate = authorizedInternalProduction ? 0 : standardRate;
    const deposit = authorizedInternalProduction || isHourlyMultiuse ? 0 : Number(space?.deposit || 0);
    const subtotal = authorizedInternalProduction ? 0 : (isHourlyMultiuse ? standardRate * hours : rate);
    const tax = 0;
    return {
      rate: unitRate,
      days,
      hours,
      pricingMode,
      isHourlyMultiuse,
      isInternalProduction: authorizedInternalProduction,
      deposit,
      subtotal,
      tax,
      total: subtotal + deposit + tax
    };
  };
  const setMessage = (text, type = "") => {
    if (!message) return;
    message.textContent = text;
    message.className = `form-message ${type}`.trim();
  };
  const setAdminMessage = (text, type = "") => {
    if (!adminMessage) return;
    adminMessage.textContent = text;
    adminMessage.className = `form-message ${type}`.trim();
  };
  const createSequence = (prefix, count) => `${prefix}-${String(count + 1).padStart(4, "0")}`;
  const auditEntry = (estado, comentarios = "") => ({
    usuario: currentUser(),
    fecha: new Date().toLocaleDateString("es-PR"),
    hora: presentClock(new Date()),
    estado,
    comentarios
  });

  const updateMunicipalPayment = () => {
    if (municipalPaymentSection) municipalPaymentSection.hidden = !isAuthorizedAdmin;
    if (!isAuthorizedAdmin) return;

    const hasReceipt = Boolean(String(municipalReceiptField?.value || "").trim());
    const isExempt = isInternalProduction && canCreateInternalProduction();
    if (municipalPaymentStatus) {
      municipalPaymentStatus.textContent = isExempt
        ? "Exento · Producción interna"
        : (hasReceipt ? "Recibo registrado" : "Pendiente");
      municipalPaymentStatus.classList.toggle("is-validated", hasReceipt || isExempt);
    }
    if (municipalPaymentValidationDate) {
      municipalPaymentValidationDate.value = hasReceipt && !isExempt
        ? new Date().toLocaleString("es-PR")
        : "";
    }
    if (municipalPaymentRegisteredBy) {
      municipalPaymentRegisteredBy.value = hasReceipt && !isExempt ? currentUser() : "";
    }
  };

  const populateSpaces = () => {
    const spaces = getSpaces();
    if (spaceSelect) {
      spaceSelect.innerHTML = `<option value="">Seleccione un espacio...</option>${spaces.map((space) => (
        `<option value="${space.id}"${space.status !== "Disponible" ? " disabled" : ""}>${space.name} - ${space.canon ? money(space.canon) : space.billing} ${space.canon ? space.billing : ""}</option>`
      )).join("")}`;
    }
  };

  const updateRequestTitle = () => {
    if (!requestTitle) return;
    const space = selectedSpace();
    requestTitle.textContent = space ? `Solicitud de Renta de ${space.name}` : "Solicitud de Renta";
    document.title = space ? `Solicitud de Renta de ${space.name} | Museo de la Música` : "Solicitud de Renta | Museo de la Música";
  };

  const renderSpaceDetail = () => {
    const space = selectedSpace();
    if (!spaceDetail) return;
    if (!space) {
      spaceDetail.hidden = true;
      spaceDetail.innerHTML = "";
      return;
    }
    spaceDetail.hidden = false;
    const multiusePricing = space.slug === "salon-multiuso" ? `
      <div class="field rental-pricing-mode">
        <label for="rental-pricing-mode">Modalidad de alquiler</label>
        <select id="rental-pricing-mode" name="modalidadTarifa" required>
          <option value="evento">Evento completo — ${money(space.canon)}, máximo ${space.fullEventHours} horas</option>
          <option value="horas">Por horas — ${money(space.hourlyRate)} por hora, mínimo ${space.minimumHours} horas</option>
        </select>
      </div>
    ` : "";
    spaceDetail.innerHTML = `
      <h3>${safeHtml(space.name)}</h3>
      <p>${safeHtml(space.description)}</p>
      <div class="rental-feature-grid">
        <span><strong>Canon:</strong> ${space.slug === "salon-multiuso"
          ? `${money(space.canon)} evento completo / ${money(space.hourlyRate)} por hora`
          : (space.canon ? `${money(space.canon)} ${space.billing}` : space.billing)}</span>
        <span><strong>Fianza:</strong> ${space.slug === "salon-multiuso"
          ? `${money(space.deposit)} para evento completo · No aplica por horas`
          : money(space.deposit)}</span>
        <span><strong>Área:</strong> ${safeHtml(space.area || "Según configuración")}</span>
        <span><strong>Capacidad:</strong> ${safeHtml(space.capacityLabel || "Según montaje aprobado")}</span>
        <span><strong>Horario:</strong> ${safeHtml(presentClock(space.schedule))}</span>
        <span><strong>Montaje:</strong> ${safeHtml(presentClock(space.setup))}</span>
        <span><strong>Desmontaje:</strong> ${safeHtml(presentClock(space.breakdown))}</span>
        <span><strong>Estado:</strong> ${safeHtml(space.status)}</span>
      </div>
      <p><strong>Equipos incluidos:</strong> ${space.equipment.map(safeHtml).join(", ")}</p>
      <p><strong>Requisitos particulares:</strong> ${(space.requirements || []).map(safeHtml).join(" · ")}</p>
      ${multiusePricing}
      <a class="rental-detail-link" href="renta-espacio.html?espacio=${encodeURIComponent(space.slug)}">Ver fotografías y ficha completa</a>
    `;
  };

  const renderCalculation = () => {
    const calc = currentCalculation();
    const rateLabel = document.querySelector("[data-rental-rate-label]");
    const durationLabel = document.querySelector("[data-rental-duration-label]");
    if (rateLabel) rateLabel.textContent = calc.isHourlyMultiuse ? "Tarifa por hora" : "Precio por evento";
    if (durationLabel) durationLabel.textContent = calc.isHourlyMultiuse ? "Cantidad de horas" : "Cantidad de días";
    const values = {
      "[data-rental-rate]": money(calc.rate),
      "[data-rental-days]": calc.isHourlyMultiuse ? calc.hours.toLocaleString("es-PR", { maximumFractionDigits: 2 }) : calc.days,
      "[data-rental-deposit]": money(calc.deposit),
      "[data-rental-subtotal]": money(calc.subtotal),
      "[data-rental-tax]": money(calc.tax),
      "[data-rental-total]": money(calc.total)
    };
    Object.entries(values).forEach(([selector, value]) => {
      const node = document.querySelector(selector);
      if (node) node.textContent = value;
    });
    if (internalProductionButton) {
      internalProductionButton.classList.toggle("is-active", calc.isInternalProduction);
      internalProductionButton.setAttribute("aria-pressed", String(calc.isInternalProduction));
    }
    if (internalProductionStatus) {
      internalProductionStatus.hidden = !calc.isInternalProduction;
    }

    if (cancellation && dateValue("fecha")) {
      const daysBefore = Math.ceil((new Date(`${dateValue("fecha")}T12:00:00`) - new Date()) / 86400000);
      const refund = daysBefore >= 30 ? "el Museo podrá autorizar la devolución total" : daysBefore >= 2 ? "el Museo podrá retener hasta un 50%" : "no procede devolución";
      cancellation.textContent = `Según la fecha seleccionada, en caso de cancelación aplicaría: ${refund}.`;
    }
  };

  const hasConflict = () => {
    const spaceId = spaceSelect?.value;
    if (!spaceId || !dateValue("fecha") || !dateValue("horaInicio") || !dateValue("horaFinal")) return null;
    const current = {
      fecha: dateValue("fecha"),
      fechaFinal: dateValue("fechaFinal") || dateValue("fecha"),
      horaInicio: dateValue("horaInicio"),
      horaFinal: dateValue("horaFinal")
    };
    const currentRange = requestRange(current);
    return getRequests().find((request) => {
      if (request.espacioId !== spaceId || ["Rechazada", "Cancelada"].includes(request.estado)) return false;
      const range = requestRange(request);
      return overlaps(currentRange.start, currentRange.end, range.start, range.end);
    });
  };

  const syncApprovedRequest = async (request) => {
    const calendarRecords = await fetchSystemCollection("calendario_general", "records", []);
    if (!calendarRecords.some((item) => item.rentalId === request.id)) {
      calendarRecords.push({
        id: `rental-calendar-${request.id}`,
        rentalId: request.id,
        fecha: request.fecha,
        titulo: `Arrendamiento: ${request.espacio}`,
        descripcion: `${request.tipoActividad} - ${request.nombre}`
      });
      await saveSystemCollection("calendario_general", "records", calendarRecords);
    }

  };

  const renderHistory = () => {
    if (!historyBody || !isAuthorizedAdmin) return;
    const requests = getRequests();
    const administrators = getEmployeeRecords()
      .filter((employee) => employee.acceso === "Administrador" && employee.estado !== "Inactivo")
      .map((employee) => ({ id: employee.id, name: employeeDisplayName(employee) }))
      .filter((employee) => employee.name);
    const approverOptions = (request) => `
      <option value="">Seleccione...</option>
      ${administrators.map((administrator) => `
        <option value="${safeHtml(administrator.id)}"${request.aprobadoPorId === administrator.id ? " selected" : ""}>${safeHtml(administrator.name)}</option>
      `).join("")}
    `;
    historyBody.innerHTML = requests.length ? requests.map((request) => `
      <tr>
        <td>${safeHtml(request.numeroSolicitud)}</td>
        <td>${safeHtml(request.nombre)}</td>
        <td>${safeHtml(request.espacio)}</td>
        <td>${safeHtml(request.fecha)}</td>
        <td>${money(request.total)}</td>
        <td><input type="text" value="${safeHtml(request.numeroRecibo || "")}" data-rental-receipt="${safeHtml(request.id)}" placeholder="Recibo MAG" aria-label="Número de recibo del Municipio de Guaynabo"></td>
        <td><input class="rental-approval-checkbox" type="checkbox" data-rental-approval="${safeHtml(request.id)}"${request.estado === "Aprobada" ? " checked" : ""} aria-label="Marcar ${safeHtml(request.numeroSolicitud)} como aprobada"></td>
        <td><select class="rental-approved-by" data-rental-approved-by="${safeHtml(request.id)}" aria-label="Aprobado por">${approverOptions(request)}</select></td>
        <td>${safeHtml(request.estado)}</td>
      </tr>
    `).join("") : `<tr><td colspan="9">No hay solicitudes registradas.</td></tr>`;
  };

  const renderConfig = () => {
    if (!configPanel) return;
    configPanel.innerHTML = getSpaces().map((space) => `
      <article class="rental-config-card">
        <label><small>Nombre</small><input type="text" value="${safeHtml(space.name)}" data-rental-space-id="${space.id}" data-rental-space-field="name"></label>
        <label><small>Descripción</small><textarea rows="3" data-rental-space-id="${space.id}" data-rental-space-field="description">${safeHtml(space.description)}</textarea></label>
        <label><small>Canon</small><input type="number" min="0" step="0.01" value="${Number(space.canon || 0)}" data-rental-space-id="${space.id}" data-rental-space-field="canon"></label>
        <label><small>Fianza</small><input type="number" min="0" step="0.01" value="${Number(space.deposit || 0)}" data-rental-space-id="${space.id}" data-rental-space-field="deposit"></label>
        <label><small>Capacidad</small><input type="number" min="0" step="1" value="${Number(space.capacity || 0)}" data-rental-space-id="${space.id}" data-rental-space-field="capacity"></label>
        <label><small>Horarios disponibles</small><input type="text" value="${safeHtml(space.schedule)}" data-rental-space-id="${space.id}" data-rental-space-field="schedule"></label>
        <label><small>Montaje</small><input type="text" value="${safeHtml(space.setup)}" data-rental-space-id="${space.id}" data-rental-space-field="setup"></label>
        <label><small>Desmontaje</small><input type="text" value="${safeHtml(space.breakdown)}" data-rental-space-id="${space.id}" data-rental-space-field="breakdown"></label>
        <label><small>Estado</small><select data-rental-space-id="${space.id}" data-rental-space-field="status"><option${space.status === "Disponible" ? " selected" : ""}>Disponible</option><option${space.status === "No Disponible" ? " selected" : ""}>No Disponible</option></select></label>
        <label><small>Equipos incluidos</small><input type="text" value="${safeHtml(space.equipment.join(", "))}" data-rental-space-id="${space.id}" data-rental-space-field="equipment"></label>
      </article>
    `).join("");
  };

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const requiredFields = Array.from(form.querySelectorAll("[required]"));
    const invalidFields = requiredFields.filter((field) => {
      if (field.type === "checkbox") return !field.checked;
      if (field.type === "file") return !field.files || !field.files.length;
      return !String(field.value || "").trim();
    });

    const email = form.querySelector("#rental-email");
    if (email && email.value && !email.checkValidity()) invalidFields.push(email);

    if (invalidFields.length > 0) {
      invalidFields[0].focus();
      if (message) {
        message.textContent = "Complete todos los campos requeridos correctamente y acepte los términos antes de enviar.";
        message.className = "form-message error";
      }
      return;
    }

    const conflict = hasConflict();
    if (conflict) {
      setMessage(`El espacio ya está reservado para esa fecha y horario por la solicitud ${conflict.numeroSolicitud}.`, "error");
      return;
    }

    const selected = selectedSpace();
    const calculation = currentCalculation();
    if (selected?.slug === "salon-multiuso") {
      const start = dateValue("horaInicio");
      const end = dateValue("horaFinal");
      if (dateValue("fechaFinal") !== dateValue("fecha")) {
        setMessage("El alquiler del Salón Multiuso debe registrarse para una sola fecha.", "error");
        return;
      }
      if (start < "08:00" || end > "22:00") {
        setMessage("El Salón Multiuso está disponible de 8:00 AM a 10:00 PM.", "error");
        return;
      }
      if (calculation.hours <= 0) {
        setMessage("La hora de finalización debe ser posterior a la hora de inicio.", "error");
        return;
      }
      if (calculation.pricingMode === "horas" && calculation.hours < selected.minimumHours) {
        setMessage(`El alquiler por horas requiere un mínimo de ${selected.minimumHours} horas.`, "error");
        return;
      }
      if (calculation.pricingMode === "evento" && calculation.hours > selected.fullEventHours) {
        setMessage(`La tarifa de evento completo cubre un máximo de ${selected.fullEventHours} horas.`, "error");
        return;
      }
    }

    const data = new FormData(form);
    const currentRequests = getRequests();
    const space = selectedSpace();
    const calc = currentCalculation();
    const municipalReceipt = isAuthorizedAdmin && !calc.isInternalProduction
      ? String(data.get("numeroReciboMunicipal") || "").trim()
      : "";
    const requestId = `rental-${Date.now()}`;
    let uploadedDocuments = [];
    if (submitButton) submitButton.disabled = true;
    setMessage("Guardando documentos en el expediente digital privado...", "");
    try {
      uploadedDocuments = await uploadRentalDocuments(
        requestId,
        Array.from(form.querySelectorAll('input[type="file"]'))
      );
    } catch (error) {
      if (submitButton) submitButton.disabled = false;
      setMessage(`No se pudo completar el expediente digital: ${error.message}`, "error");
      return;
    }

    const request = {
      id: requestId,
      numeroSolicitud: createSequence("SOL", currentRequests.length),
      numeroRecibo: municipalReceipt,
      reciboValidadoEn: municipalReceipt ? new Date().toISOString() : "",
      reciboRegistradoPorId: municipalReceipt ? (getSupabaseSession()?.user?.id || "") : "",
      reciboRegistradoPor: municipalReceipt ? currentUser() : "",
      nombre: data.get("nombre"),
      organizacion: data.get("organizacion"),
      contacto: data.get("contacto"),
      correo: data.get("correo"),
      telefono: data.get("telefono"),
      direccion: data.get("direccion"),
      fecha: data.get("fecha"),
      fechaFinal: data.get("fechaFinal"),
      horaInicio: data.get("horaInicio"),
      horaFinal: data.get("horaFinal"),
      asistentes: data.get("asistentes"),
      tipoActividad: data.get("tipoActividad"),
      espacioId: space.id,
      espacio: space.name,
      descripcion: data.get("descripcion"),
      modalidadTarifa: calc.pricingMode,
      produccionInterna: calc.isInternalProduction,
      horas: calc.hours,
      precioDia: calc.rate,
      fianza: calc.deposit,
      dias: calc.days,
      subtotal: calc.subtotal,
      impuestos: calc.tax,
      total: calc.total,
      estado: "Pendiente",
      aprobadoPorId: "",
      aprobadoPor: "",
      documentos: uploadedDocuments,
      audit: [auditEntry(
        "Pendiente",
        calc.isInternalProduction
          ? "Solicitud creada como Producción Interna del Museo por un Administrador. Canon y fianza exentos."
          : "Solicitud creada desde el formulario de renta."
      )]
    };

    try {
      await saveRequests([...currentRequests, request]);
      renderHistory();
      form.reset();
      isInternalProduction = false;
      updateMunicipalPayment();
      renderSpaceDetail();
      renderCalculation();
      updateRequestTitle();
      if (submitButton) submitButton.disabled = false;
      setMessage(`Solicitud ${request.numeroSolicitud} registrada en Supabase.`, "success");
    } catch (error) {
      await deleteRentalDocuments(uploadedDocuments.map((document) => document.ruta)).catch(() => {});
      if (submitButton) submitButton.disabled = false;
      setMessage(`No se pudo guardar en Supabase: ${error.message}`, "error");
    }
  });

  ["change", "input"].forEach((eventName) => {
    form?.addEventListener(eventName, (event) => {
      if (event.target.matches("[data-rental-space]")) {
        renderSpaceDetail();
        updateRequestTitle();
      }
      renderCalculation();
    });
  });

  document.querySelector("[data-rental-print]")?.addEventListener("click", () => {
    window.print();
  });

  if (internalProductionControl) {
    internalProductionControl.hidden = !canCreateInternalProduction();
  }
  if (municipalPaymentSection) {
    municipalPaymentSection.hidden = !isAuthorizedAdmin;
  }
  municipalReceiptField?.addEventListener("input", updateMunicipalPayment);
  updateMunicipalPayment();
  internalProductionButton?.addEventListener("click", () => {
    if (!canCreateInternalProduction()) {
      isInternalProduction = false;
      if (internalProductionControl) internalProductionControl.hidden = true;
      setMessage("Esta función está disponible únicamente para Administradores autenticados.", "error");
      renderCalculation();
      return;
    }
    isInternalProduction = !isInternalProduction;
    updateMunicipalPayment();
    renderCalculation();
    setMessage(
      isInternalProduction
        ? "Producción interna activada: el contrato conservará toda la información con canon y fianza en $0."
        : "Producción interna desactivada: se restauraron los cargos regulares.",
      "success"
    );
  });

  document.querySelector("[data-rental-reset]")?.addEventListener("click", () => {
    form?.reset();
    isInternalProduction = false;
    updateMunicipalPayment();
    renderSpaceDetail();
    renderCalculation();
    updateRequestTitle();
    setMessage("");
  });

  historyBody?.addEventListener("change", async (event) => {
    if (!isAuthorizedAdmin) return;
    const approval = event.target.closest("[data-rental-approval]");
    const approverField = event.target.closest("[data-rental-approved-by]");
    const receiptField = event.target.closest("[data-rental-receipt]");
    const requestId = approval?.dataset.rentalApproval || approverField?.dataset.rentalApprovedBy || receiptField?.dataset.rentalReceipt;
    if (!requestId) return;
    const request = getRequests().find((item) => item.id === requestId);
    if (!request) return;
    const row = event.target.closest("tr");
    const selectedApprover = row?.querySelector("[data-rental-approved-by]")?.value || "";
    const administrator = getEmployeeRecords().find((employee) => employee.id === selectedApprover && employee.acceso === "Administrador");

    if (approval?.checked && !administrator) {
      approval.checked = false;
      setAdminMessage("Seleccione primero el administrador que aprueba la solicitud.", "error");
      return;
    }
    if (approval?.checked && !request.produccionInterna && !String(request.numeroRecibo || "").trim()) {
      approval.checked = false;
      setAdminMessage("Ingrese primero el número de recibo emitido por el Municipio de Guaynabo.", "error");
      return;
    }

    if (receiptField) {
      const nextReceipt = receiptField.value.trim();
      try {
        await callRentalApprovalControl("record_rental_municipal_receipt", {
          p_request_key: request.id,
          p_receipt_number: nextReceipt || null,
          p_internal_production: Boolean(request.produccionInterna)
        });
      } catch (error) {
        await callRentalApprovalControl("log_rental_blocked_event", {
          p_request_key: request.id,
          p_action: String(error.message || "").toLowerCase().includes("already assigned")
            ? "rental.receipt.duplicate"
            : "rental.control.failed"
        }).catch(() => null);
        renderHistory();
        setAdminMessage(`No se pudo registrar el recibo: ${error.message}`, "error");
        return;
      }
      request.numeroRecibo = nextReceipt;
      request.audit = [...(request.audit || []), auditEntry(
        request.estado,
        request.numeroRecibo
          ? `Recibo del Municipio de Guaynabo registrado: ${request.numeroRecibo}.`
          : "Número de recibo municipal eliminado."
      )];
    } else if (approval) {
      try {
        await callRentalApprovalControl("set_rental_approval", {
          p_request_key: request.id,
          p_approved: Boolean(approval.checked),
          p_internal_production: Boolean(request.produccionInterna)
        });
      } catch (error) {
        await callRentalApprovalControl("log_rental_blocked_event", {
          p_request_key: request.id,
          p_action: String(error.message || "").toLowerCase().includes("receipt")
            ? "rental.approval.blocked_missing_receipt"
            : "rental.control.failed"
        }).catch(() => null);
        approval.checked = request.estado === "Aprobada";
        setAdminMessage(`Supabase rechazó la aprobación: ${error.message}`, "error");
        return;
      }
      request.estado = approval.checked ? "Aprobada" : "Pendiente";
      request.aprobadoPorId = approval.checked ? administrator.id : "";
      request.aprobadoPor = approval.checked ? employeeDisplayName(administrator) : "";
      request.audit = [...(request.audit || []), auditEntry(
        request.estado,
        approval.checked ? `Aprobada por ${request.aprobadoPor}.` : "Aprobación retirada."
      )];
    } else {
      request.aprobadoPorId = administrator?.id || "";
      request.aprobadoPor = administrator ? employeeDisplayName(administrator) : "";
    }

    try {
      await saveRequests([...getRequests()]);
      if (request.estado === "Aprobada") await syncApprovedRequest(request);
      renderHistory();
      setAdminMessage(`Solicitud ${request.numeroSolicitud} actualizada.`, "success");
    } catch (error) {
      renderHistory();
      setAdminMessage(`No se pudo actualizar la solicitud: ${error.message}`, "error");
    }
  });

  configPanel?.addEventListener("change", async (event) => {
    const field = event.target.closest("[data-rental-space-field]");
    if (!field || !canAdjust()) return;
    const spaces = getSpaces();
    const space = spaces.find((item) => item.id === field.dataset.rentalSpaceId);
    if (!space) return;
    const key = field.dataset.rentalSpaceField;
    if (key === "canon" || key === "deposit" || key === "capacity") {
      space[key] = Number(field.value || 0);
    } else if (key === "equipment") {
      space[key] = field.value.split(",").map((item) => item.trim()).filter(Boolean);
    } else {
      space[key] = field.value;
    }
    try {
      await saveSpaces(spaces);
      populateSpaces();
      renderSpaceDetail();
      renderCalculation();
      setAdminMessage("Configuración del espacio actualizada en Supabase.", "success");
    } catch (error) {
      setAdminMessage(`No se pudo guardar en Supabase: ${error.message}`, "error");
    }
  });

  const loadRentalData = async () => {
    if (isAuthorizedAdmin) {
      try {
        await syncEmployeeCacheFromSupabase();
      } catch (error) {
        setAdminMessage(`No se pudo cargar la lista de administradores: ${error.message}`, "error");
      }
    }
    try {
      spaces = normalizeRentalSpaces(await fetchSystemCollection("renta_espacios", "spaces_v2", defaultRentalSpaces));
      requests = await fetchSystemCollection("renta_espacios", "requests", []);
    } catch (error) {
      setMessage(`No se pudo cargar Renta desde Supabase: ${error.message}`, "error");
      setAdminMessage(`No se pudo cargar Renta desde Supabase: ${error.message}`, "error");
    }
    populateSpaces();
    renderSpaceDetail();
    renderCalculation();
    renderHistory();
    renderConfig();

    const requestedSpace = new URLSearchParams(window.location.search).get("espacio");
    if (requestedSpace && spaceSelect && getSpaces().some((space) => space.id === requestedSpace)) {
      spaceSelect.value = requestedSpace;
      renderSpaceDetail();
      renderCalculation();
    }
    updateRequestTitle();
  };

  loadRentalData();
}

function bindLoanReceiptForm() {
  if (typeof bindMuseologyLoanForm === "function") bindMuseologyLoanForm();
}

function bindInventoryModule() {
  const form = document.querySelector("#inventory-form");
  if (!form) return;

  const entryPanel = document.querySelector("[data-inventory-entry-panel]");
  const list = document.querySelector("[data-inventory-list]");
  const message = document.querySelector("[data-inventory-message]");
  const listMessage = document.querySelector("[data-inventory-list-message]");
  const search = document.querySelector("[data-inventory-search]");
  const locationFilter = document.querySelector("[data-inventory-filter-location]");
  const statusFilter = document.querySelector("[data-inventory-filter-status]");
  const showArchived = document.querySelector("[data-inventory-show-archived]");
  const printListButton = document.querySelector("[data-inventory-print-list]");
  const printScope = document.querySelector("[data-inventory-print-scope]");
  const total = document.querySelector("[data-inventory-total]");
  const pieces = document.querySelector("[data-inventory-pieces]");
  const submitButton = document.querySelector("[data-inventory-submit]");
  const cancelButton = document.querySelector("[data-inventory-cancel]");
  const idField = document.querySelector("#inventory-id");
  const versionField = document.querySelector("#inventory-version");
  const photoInput = document.querySelector("#inventory-photo");
  const cameraInput = document.querySelector("#inventory-photo-camera");
  const recordTypeInput = document.querySelector("#inventory-record-type");
  const quantityInput = document.querySelector("#inventory-quantity");
  const photoPreview = document.querySelector("[data-inventory-photo-preview]");
  const clearPhotoButton = document.querySelector("[data-inventory-photo-clear]");
  const detailDialog = document.querySelector("[data-inventory-detail-dialog]");
  const detail = document.querySelector("[data-inventory-detail]");
  let records = [];
  let processedPhoto = null;
  let photoProcessing = null;
  let photoError = null;
  let previewObjectUrl = "";
  let photoRequest = 0;
  let submitInFlight = false;
  let registeredItem = null;
  let registrationUncertain = false;
  let uncertainSeal = "";
  let sortKey = "updated_at";
  let sortDirection = "desc";

  const canEditInventory = () => hasPermission("inventory.manage") || hasPermission("inventory.edit");
  const canArchiveInventory = () => hasPermission("inventory.manage");
  const canCreateInventory = () => canEditInventory() || hasPermission("inventory.create");
  const canAttachInventoryPhoto = () => canEditInventory() || hasPermission("inventory.photo.attach");
  const normalize = (value) => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const escapeHtml = (value) => safeHtml(String(value ?? ""));
  const label = (value) => String(value || "").replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
  const formatDate = (value) => value ? new Intl.DateTimeFormat("es-PR", { dateStyle: "medium" }).format(new Date(value)) : "—";
  const formatMoney = (value) => value === null || value === "" ? "—" : new Intl.NumberFormat("es-PR", { style: "currency", currency: "USD" }).format(Number(value));

  const setMessage = (text, type = "") => {
    if (!message) return;
    message.textContent = text;
    message.className = `form-message ${type}`.trim();
  };

  const setListMessage = (text, type = "") => {
    if (!listMessage) return;
    listMessage.textContent = text;
    listMessage.className = `form-message ${type}`.trim();
  };

  const populateFilters = () => {
    const currentLocation = locationFilter?.value || "";
    const currentStatus = statusFilter?.value || "";
    const resetOptions = (select, firstText, values, selected) => {
      if (!select) return;
      select.replaceChildren(new Option(firstText, ""));
      [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")).forEach((value) => select.add(new Option(label(value), value)));
      select.value = selected;
    };
    resetOptions(locationFilter, "Todas las ubicaciones", records.map((item) => item.location), currentLocation);
    resetOptions(statusFilter, "Todos los estados", records.map((item) => item.status), currentStatus);
  };

  const getFilteredRecords = () => {
    const term = normalize(search?.value);
    const selectedLocation = locationFilter?.value || "";
    const selectedStatus = statusFilter?.value || "";

    return records
      .filter((record) => {
        const matchesSearch = !term || [
          record.record_type,
          record.name,
          record.description,
          record.asset_tag,
          record.serial_number,
          record.category,
          record.brand,
          record.model,
          record.location,
          record.responsible,
          record.status
        ].some((value) => normalize(value).includes(term));

        return matchesSearch &&
          (!selectedLocation || record.location === selectedLocation) &&
          (!selectedStatus || record.status === selectedStatus);
      })
      .sort((a, b) => {
        const first = normalize(a[sortKey]);
        const second = normalize(b[sortKey]);
        const result = first.localeCompare(second);
        return sortDirection === "asc" ? result : -result;
      });
  };

  // Read-only printing from the records already authorized for this inventory view.
  // "Todos" means all records loaded for the current archived toggle, not a new
  // unrestricted query or a bypass of inventory.read permissions.
  const printInventoryList = () => {
    const printedRows = printScope?.value === "all" ? [...records] : getFilteredRecords();
    if (!printedRows.length) {
      setListMessage("No hay artículos en la selección para imprimir.", "error");
      return;
    }
    const itemCount = printedRows.length;
    const pieceCount = printedRows.reduce((sum, record) =>
      sum + (Number.isFinite(Number(record.quantity)) ? Number(record.quantity) : 0), 0);
    const tableRows = printedRows.map((record) => `
      <tr>
        <td>${escapeHtml(record.asset_tag || "—")}</td>
        <td>${escapeHtml(record.name || "—")}</td>
        <td>${escapeHtml([record.brand, record.model].filter(Boolean).join(" / ") || record.category || "—")}</td>
        <td>${escapeHtml(record.serial_number || "—")}</td>
        <td class="number">${escapeHtml(Number(record.quantity || 0))}</td>
        <td>${escapeHtml(record.location || "—")}</td>
        <td>${escapeHtml(record.responsible || "—")}</td>
        <td>${escapeHtml(label(record.condition))}</td>
        <td>${record.archived_at ? "Archivado" : escapeHtml(label(record.status))}</td>
      </tr>`).join("");
    const scopeLabel = printScope?.value === "all" ? "Todos los artículos cargados" : "Listado filtrado";
    const filters = printScope?.value === "all" ? "Sin filtros adicionales" : [
      search?.value ? "Búsqueda: " + search.value : null,
      locationFilter?.value ? "Ubicación: " + locationFilter.value : null,
      statusFilter?.value ? "Estado: " + statusFilter.value : null
    ].filter(Boolean).join(" · ") || "Sin filtros adicionales";
    const documentHtml = `<!doctype html><html lang="es"><head><meta charset="utf-8">
      <title>Listado de inventario - Museo de la Música de Puerto Rico</title>
      <style>@page{size:letter landscape;margin:0.5in}
        body{font:10px Arial,sans-serif;color:#152237;margin:0}
        h1{font-size:17px;margin:0 0 6px}p{margin:0 0 9px;line-height:1.4}
        table{width:100%;border-collapse:collapse}
        thead{display:table-header-group}th{background:#ecf0f4;text-align:left}
        th,td{padding:5px 4px;border-bottom:1px solid #d5dce3;vertical-align:top;overflow-wrap:anywhere}
        tr{break-inside:avoid}.number{text-align:right;white-space:nowrap}
        .foot{font-size:9px;color:#555;margin-top:10px}</style></head><body>
      <h1>Museo de la Música de Puerto Rico — Inventario de equipos</h1>
      <p>${escapeHtml(scopeLabel)} · ${escapeHtml(filters)}<br>
        ${itemCount} registros · ${pieceCount} piezas
        ${showArchived?.checked ? " · Incluye artículos archivados" : " · Solo artículos activos/no archivados"}</p>
      <table><thead><tr><th>Sello</th><th>Equipo</th><th>Marca / Modelo</th>
        <th>Serie</th><th class="number">Cant.</th><th>Ubicación</th>
        <th>Responsable</th><th>Condición</th><th>Estado</th></tr></thead>
        <tbody>${tableRows}</tbody></table>
      <p class="foot">Listado de consulta. No modifica artículos, cantidades, fotografías ni ubicaciones.</p>
      </body></html>`;
    const popup = window.open("", "_blank", "width=1180,height=820");
    if (!popup) {
      setListMessage("Permita las ventanas emergentes para imprimir el listado.", "error");
      return;
    }
    popup.document.open();
    popup.document.write(documentHtml);
    popup.document.close();
    popup.focus();
    popup.print();
  };
  printListButton?.addEventListener("click", printInventoryList);

  const renderRecords = () => {
    if (total) total.textContent = records.filter((record) => !record.archived_at).length;
    if (pieces) pieces.textContent = records.filter((record) => !record.archived_at).reduce((sum, record) => sum + Number(record.quantity || 0), 0);
    if (!list) return;

    const filteredRecords = getFilteredRecords();
    if (filteredRecords.length === 0) {
      list.innerHTML = `<tr><td colspan="7">No hay equipos que coincidan con la búsqueda.</td></tr>`;
      return;
    }

    list.innerHTML = filteredRecords.map((record) => `
      <tr${record.archived_at ? ' class="is-archived"' : ""}>
        <td><div class="inventory-photo-thumb" data-inventory-photo-for="${record.id}"><span>Sin foto</span></div></td>
        <td><strong>${escapeHtml(record.name)}</strong><small>${escapeHtml(label(record.record_type || "individual"))} · ${Number(record.quantity || 1)} pieza(s) · ${escapeHtml([record.brand, record.model].filter(Boolean).join(" · ") || record.category)}</small></td>
        <td><strong>${escapeHtml(record.asset_tag)}</strong><small>${escapeHtml(record.serial_number || "Sin serie")}</small></td>
        <td>${escapeHtml(record.location)}<small>${escapeHtml(record.responsible || "Sin responsable")}</small></td>
        <td>${escapeHtml(label(record.condition))}<small>${record.archived_at ? "Archivado" : escapeHtml(label(record.status))}</small></td>
        <td>${escapeHtml(formatDate(record.updated_at))}<small>v${Number(record.version)}</small></td>
        <td>
          <div class="table-actions">
            <button type="button" data-inventory-view="${record.id}">Ver</button>
            ${canEditInventory() && !record.archived_at ? `<button type="button" data-inventory-edit="${record.id}">Editar</button>` : ""}
            ${canArchiveInventory() && !record.archived_at ? `<button type="button" data-inventory-archive="${record.id}">Archivar</button>` : ""}
            ${canAttachInventoryPhoto() && !record.archived_at && !record.photo_path ? `<label class="inventory-file-action"><span>Galería</span><input type="file" accept="image/*,.heic,.heif" data-inventory-add-photo="${escapeHtml(record.id)}" aria-label="Seleccionar foto de ${escapeHtml(record.name)} desde la galería"></label><label class="inventory-file-action"><span>Cámara</span><input type="file" accept="image/*,.heic,.heif" capture="environment" data-inventory-take-photo="${escapeHtml(record.id)}" aria-label="Tomar foto de ${escapeHtml(record.name)} con la cámara"></label>` : ""}
          </div>
        </td>
      </tr>
    `).join("");

    filteredRecords.filter((record) => record.photo_path).forEach(async (record) => {
      try {
        const signedUrl = await signSupabaseInventoryPhoto(record.photo_path);
        const target = list.querySelector(`[data-inventory-photo-for="${record.id}"]`);
        if (target && signedUrl) target.innerHTML = `<img src="${escapeHtml(signedUrl)}" alt="Fotografía de ${escapeHtml(record.name)}">`;
      } catch {
        // El equipo continúa disponible aunque una URL firmada individual expire o falle.
      }
    });
  };

  let preservedSupplier = "";
  let preservedCondition = "por_verificar";
  let responsibleNames = [];
  const preservedResponsibles = new Set();
  const responsibleSelect = form.elements.responsible;
  const categorySelect = form.elements.category;
  const locationSelect = form.elements.location;
  const baseCategoryValues = new Set([...categorySelect.options].map((option) => option.value));
  const baseLocationValues = new Set([...locationSelect.options].map((option) => option.value));
  const restoreListedOptions = (select, base) => {
    [...select.options].forEach((option) => {
      if (!base.has(option.value)) option.remove();
    });
  };
  const ensureSelectValue = (select, value) => {
    const text = String(value ?? "").trim();
    if (!select || !text) return;
    if (![...select.options].some((option) => option.value === text)) select.add(new Option(text, text));
    select.value = text;
  };
  const renderResponsibleOptions = (names = []) => {
    if (!responsibleSelect) return;
    const selected = responsibleSelect.value;
    const active = names.map((name) => String(name || "").trim()).filter(Boolean);
    const options = [...new Set([...active, ...preservedResponsibles])].filter(Boolean).sort((left, right) => left.localeCompare(right, "es"));
    responsibleSelect.replaceChildren(new Option("Sin asignar", ""));
    options.forEach((name) => responsibleSelect.add(new Option(name, name)));
    if (selected) ensureSelectValue(responsibleSelect, selected);
  };
  const loadResponsibleOptions = async () => {
    try {
      responsibleNames = await fetchActiveMuseumEmployeeNames();
      renderResponsibleOptions(responsibleNames);
    } catch {
      responsibleNames = [];
      renderResponsibleOptions(responsibleNames);
      setListMessage("No se pudieron cargar los empleados activos. Puede continuar con «Sin asignar».", "error");
    }
  };

  const releasePreview = () => {
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = "";
  };

  const invalidatePhotoSelection = () => {
    photoRequest += 1;
    processedPhoto = null;
    photoError = null;
    photoProcessing = null;
    if (photoInput) photoInput.value = "";
    if (cameraInput) cameraInput.value = "";
    releasePreview();
    if (photoPreview) photoPreview.innerHTML = "<span>Sin fotografía seleccionada</span>";
    if (clearPhotoButton) clearPhotoButton.hidden = true;
  };

  const resetForm = () => {
    form.reset();
    restoreListedOptions(categorySelect, baseCategoryValues);
    restoreListedOptions(locationSelect, baseLocationValues);
    preservedSupplier = "";
    preservedCondition = "por_verificar";
    preservedResponsibles.clear();
    renderResponsibleOptions(responsibleNames);
    if (idField) idField.value = "";
    if (versionField) versionField.value = "";
    form.elements.quantity.value = "1";
    form.elements.record_type.value = "individual";
    if (quantityInput) quantityInput.readOnly = true;
    form.elements.status.value = "activo";
    registeredItem = null;
    registrationUncertain = false;
    uncertainSeal = "";
    invalidatePhotoSelection();
    if (submitButton) submitButton.textContent = "Registrar equipo";
    if (cancelButton) cancelButton.hidden = true;
    if (submitButton && !submitInFlight) submitButton.disabled = false;
  };

  const payloadFromForm = (data) => ({
    asset_tag: String(data.get("asset_tag") || "").trim(),
    serial_number: String(data.get("serial_number") || "").trim(),
    name: String(data.get("name") || "").trim(),
    description: String(data.get("description") || "").trim(),
    category: String(data.get("category") || "").trim(),
    brand: String(data.get("brand") || "").trim(),
    model: String(data.get("model") || "").trim(),
    record_type: String(data.get("record_type") || "individual"),
    quantity: Number(data.get("quantity") || 1),
    purchase_order: String(data.get("purchase_order") || "").trim(),
    supplier: String(data.get("id") || "") ? preservedSupplier : "",
    received_date: String(data.get("received_date") || ""),
    cost: String(data.get("cost") || ""),
    condition: String(data.get("id") || "") ? preservedCondition : "por_verificar",
    location: String(data.get("location") || "").trim(),
    responsible: String(data.get("responsible") || "").trim(),
    status: String(data.get("status") || ""),
    warranty: String(data.get("warranty") || "").trim()
  });

  const uncertainCreateMessage = () => {
    const seal = uncertainSeal ? `«${uncertainSeal}»` : "indicado en el formulario";
    return `No se pudo confirmar si el equipo con sello ${seal} quedó registrado. Busque ese sello en el listado antes de registrar otra vez. Si el equipo aparece, complete la fotografía con Galería o Cámara y no se creará un duplicado.`;
  };

  const rememberUncertainCreate = (seal) => {
    registrationUncertain = true;
    uncertainSeal = String(seal || "").trim();
  };

  const inventoryCreateConfirmationLost = (error) => {
    if (!error || error.code === "INVENTORY_CREATE_UNCERTAIN") return true;
    if (error.code === "INVENTORY_CONFLICT") return false;
    const message = String(error.message || "");
    if (/ya existe en este museo/i.test(message)) return false;
    if (/no tiene permiso para administrar Inventario/i.test(message)) return false;
    return true;
  };

  const keepUncertainRegistration = () => {
    if (!registrationUncertain) return false;
    setMessage(uncertainCreateMessage(), "error");
    return true;
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitInFlight) return;
    if (!(String(new FormData(form).get("id") || "") ? canEditInventory() : canCreateInventory())) {
      setMessage("No tiene permiso para registrar o modificar este equipo.", "error");
      return;
    }
    if (!form.reportValidity()) {
      setMessage("Complete todos los campos requeridos antes de guardar.", "error");
      return;
    }
    const data = new FormData(form);
    const id = String(data.get("id") || "");
    const version = Number(data.get("version") || 0);
    const payload = payloadFromForm(data);
    if (!Number.isInteger(payload.quantity) || payload.quantity < 1 || (payload.record_type === "individual" && payload.quantity !== 1)) {
      setMessage("La cantidad debe ser un entero mayor o igual a 1; un registro individual siempre contiene una pieza.", "error");
      return;
    }
    submitInFlight = true;
    submitButton.disabled = true;
    setMessage("Guardando equipo...", "");
    try {
      while (photoProcessing) await photoProcessing;
      if (photoError) throw photoError;
      if (!id && registrationUncertain) {
        throw new Error(uncertainCreateMessage());
      }
      const retryingCreate = !id && registeredItem;
      let saved;
      if (id) {
        saved = await updateSupabaseInventoryItem(id, version, payload);
      } else if (retryingCreate) {
        saved = registeredItem;
      } else {
        try {
          saved = await createSupabaseInventoryItem(payload);
        } catch (createError) {
          if (!inventoryCreateConfirmationLost(createError)) throw createError;
          rememberUncertainCreate(payload.asset_tag);
          await loadInventoryRecords();
          const lost = new Error(uncertainCreateMessage());
          lost.code = "INVENTORY_CREATE_UNCERTAIN";
          throw lost;
        }
        if (!saved?.id || !saved?.museum_id || saved.version == null) {
          rememberUncertainCreate(payload.asset_tag);
          throw new Error("El equipo pudo haberse registrado, pero la respuesta no incluye el identificador necesario para adjuntar la fotografía. Recargue el listado y, si el artículo aparece, use Galería o Cámara. No pulse Registrar de nuevo.");
        }
        registeredItem = saved;
      }
      const hadPhoto = Boolean(processedPhoto?.blob);
      if (hadPhoto) {
        try {
          saved = await uploadSupabaseInventoryPhoto(id ? saved : registeredItem, processedPhoto.blob);
        } catch (uploadError) {
          if (!id && registeredItem) {
            await loadInventoryRecords();
            const pending = new Error("El equipo quedó registrado sin fotografía. Use Galería o Cámara en el listado para adjuntarla, o elija otra imagen y pulse Registrar equipo. No se creará un artículo duplicado.");
            pending.code = "INVENTORY_REGISTERED_WITHOUT_PHOTO";
            throw pending;
          }
          throw uploadError;
        }
      }
      const finishedWithoutNewPhoto = retryingCreate && !hadPhoto;
      registeredItem = null;
      registrationUncertain = false;
      resetForm();
      setMessage(id
        ? "Equipo actualizado correctamente."
        : finishedWithoutNewPhoto
          ? "El equipo ya estaba registrado y permanece sin fotografía. Puede adjuntarla con Galería o Cámara en el listado."
          : "Equipo registrado correctamente.", "success");
      await loadInventoryRecords();
    } catch (error) {
      setMessage(error.message || "No se pudo guardar el equipo.", "error");
      if (error.code === "INVENTORY_CONFLICT") await loadInventoryRecords();
    } finally {
      submitInFlight = false;
      if (submitButton) submitButton.disabled = false;
    }
  });

  document.addEventListener("click", async (event) => {
    const editButton = event.target.closest("[data-inventory-edit]");
    const viewButton = event.target.closest("[data-inventory-view]");
    const archiveButton = event.target.closest("[data-inventory-archive]");
    const sortButton = event.target.closest("[data-inventory-sort]");
    if (editButton) {
      if (!canEditInventory()) return;
      const record = records.find((item) => item.id === editButton.dataset.inventoryEdit);
      if (!record) return;
      Object.entries(record).forEach(([key, value]) => {
        const field = form.elements[key];
        if (field && key !== "photo") field.value = value ?? "";
      });
      idField.value = record.id;
      versionField.value = record.version;
      preservedSupplier = String(record.supplier || "");
      preservedCondition = String(record.condition || "por_verificar");
      if (record.responsible) preservedResponsibles.add(String(record.responsible));
      ensureSelectValue(form.elements.category, record.category);
      ensureSelectValue(form.elements.location, record.location);
      renderResponsibleOptions(responsibleNames);
      ensureSelectValue(form.elements.responsible, record.responsible);
      if (quantityInput) quantityInput.readOnly = record.record_type !== "lot";
      if (photoPreview) photoPreview.innerHTML = record.photo_path ? "<span>Fotografía actual; seleccione otra para reemplazarla.</span>" : "<span>Sin fotografía actual.</span>";
      if (submitButton) submitButton.textContent = "Actualizar equipo";
      if (cancelButton) cancelButton.hidden = false;
      setMessage("Editando equipo. La versión se comprobará al guardar.", "");
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (viewButton) {
      const record = records.find((item) => item.id === viewButton.dataset.inventoryView);
      if (!record || !detail) return;
      let photo = "<div class=\"inventory-detail-photo\"><span>Sin fotografía</span></div>";
      if (record.photo_path) {
        try {
          const url = await signSupabaseInventoryPhoto(record.photo_path);
          photo = `<div class="inventory-detail-photo"><img src="${escapeHtml(url)}" alt="Fotografía de ${escapeHtml(record.name)}"></div>`;
        } catch { /* Mostrar la ficha aunque la foto no esté disponible. */ }
      }
      detail.innerHTML = `${photo}<h3>${escapeHtml(record.name)}</h3><dl class="inventory-detail-grid">
        <div><dt>Tipo / cantidad</dt><dd>${escapeHtml(label(record.record_type || "individual"))} · ${Number(record.quantity || 1)} pieza(s)</dd></div><div><dt>Sello</dt><dd>${escapeHtml(record.asset_tag)}</dd></div><div><dt>Serie</dt><dd>${escapeHtml(record.serial_number || "—")}</dd></div>
        <div><dt>Categoría</dt><dd>${escapeHtml(record.category)}</dd></div><div><dt>Marca / modelo</dt><dd>${escapeHtml([record.brand, record.model].filter(Boolean).join(" · ") || "—")}</dd></div>
        <div><dt>Ubicación</dt><dd>${escapeHtml(record.location)}</dd></div><div><dt>Responsable</dt><dd>${escapeHtml(record.responsible || "—")}</dd></div>
        <div><dt>Condición</dt><dd>${escapeHtml(label(record.condition))}</dd></div><div><dt>Estado</dt><dd>${escapeHtml(record.archived_at ? "Archivado" : label(record.status))}</dd></div>
        <div><dt>Orden / artista-representante</dt><dd>${escapeHtml([record.purchase_order, record.supplier].filter(Boolean).join(" · ") || "—")}</dd></div><div><dt>Recibido / costo</dt><dd>${escapeHtml(formatDate(record.received_date))} · ${escapeHtml(formatMoney(record.cost))}</dd></div>
        <div><dt>Garantía</dt><dd>${escapeHtml(record.warranty || "—")}</dd></div><div><dt>Versión</dt><dd>${Number(record.version)}</dd></div>
      </dl><p>${escapeHtml(record.description)}</p>`;
      detailDialog?.showModal();
    }
    if (archiveButton) {
      if (!canArchiveInventory()) return;
      const record = records.find((item) => item.id === archiveButton.dataset.inventoryArchive);
      if (!record || !window.confirm(`¿Archivar el equipo “${record.name}”? Permanecerá en el historial.`)) return;
      try {
        await archiveSupabaseInventoryItem(record.id, record.version);
        setMessage("Equipo archivado; no se eliminó su historial.", "success");
        await loadInventoryRecords();
      } catch (error) {
        setMessage(error.message || "No se pudo archivar el equipo.", "error");
      }
    }
    if (sortButton) {
      const nextKey = sortButton.dataset.inventorySort;
      sortDirection = sortKey === nextKey && sortDirection === "asc" ? "desc" : "asc";
      sortKey = nextKey;
      renderRecords();
    }
  });

  if (cancelButton) {
    cancelButton.addEventListener("click", () => {
      if (keepUncertainRegistration()) return;
      const pending = registeredItem;
      resetForm();
      setMessage(pending ? "El equipo ya registrado permanece en el listado. Este formulario quedó listo para otro artículo." : "");
    });
  }

  [search, locationFilter, statusFilter].forEach((control) => {
    if (control) control.addEventListener("input", renderRecords);
  });
  recordTypeInput?.addEventListener("change", () => {
    const isLot = recordTypeInput.value === "lot";
    if (quantityInput) {
      quantityInput.readOnly = !isLot;
      if (!isLot) quantityInput.value = "1";
    }
  });
  showArchived?.addEventListener("change", loadInventoryRecords);
  document.querySelector("[data-inventory-detail-close]")?.addEventListener("click", () => detailDialog?.close());
  const processFormPhoto = (file, input) => {
    if (!file) return;
    const request = ++photoRequest;
    processedPhoto = null;
    photoError = null;
    if (input === cameraInput && photoInput) photoInput.value = "";
    if (input === photoInput && cameraInput) cameraInput.value = "";
    releasePreview();
    if (photoPreview) photoPreview.innerHTML = "<span>Procesando fotografía...</span>";
    if (clearPhotoButton) clearPhotoButton.hidden = false;
    if (submitButton && !submitInFlight) submitButton.disabled = true;
    setMessage("Procesando fotografía...", "");
    const pending = Promise.resolve().then(() => InventoryImage.process(file)).then((result) => {
      if (request !== photoRequest) return null;
      processedPhoto = result;
      photoError = null;
      releasePreview();
      previewObjectUrl = URL.createObjectURL(result.blob);
      if (photoPreview) {
        photoPreview.innerHTML = `<img src="${previewObjectUrl}" alt="Previsualización de la fotografía que se guardará"><span>${result.width}×${result.height} · ${Math.ceil(result.bytes / 1024)} KB · WebP</span>`;
      }
      setMessage("Fotografía lista. Se eliminaron los metadatos EXIF.", "success");
      return result;
    }).catch((error) => {
      if (request !== photoRequest) return null;
      processedPhoto = null;
      photoError = error;
      input.value = "";
      releasePreview();
      if (photoPreview) photoPreview.innerHTML = "<span>No se pudo preparar la fotografía</span>";
      if (clearPhotoButton) clearPhotoButton.hidden = false;
      setMessage(error.message, "error");
      return null;
    }).finally(() => {
      if (request !== photoRequest) return;
      photoProcessing = null;
      if (submitButton && !submitInFlight) submitButton.disabled = false;
    });
    photoProcessing = pending;
  };
  photoInput?.addEventListener("change", () => processFormPhoto(photoInput.files?.[0], photoInput));
  cameraInput?.addEventListener("change", () => processFormPhoto(cameraInput.files?.[0], cameraInput));
  clearPhotoButton?.addEventListener("click", () => {
    invalidatePhotoSelection();
    if (submitButton && !submitInFlight) submitButton.disabled = false;
    if (registrationUncertain) {
      setMessage(uncertainCreateMessage(), "error");
      return;
    }
    setMessage(registeredItem
      ? "Fotografía retirada. El equipo ya registrado no se duplicará; puede elegir otra imagen o continuar sin ella."
      : "Fotografía retirada. Puede registrar el equipo sin ella.", "");
  });

  const attachExistingPhoto = async (input) => {
    const recordId = input?.dataset.inventoryAddPhoto || input?.dataset.inventoryTakePhoto;
    const record = records.find((item) => item.id === recordId);
    const file = input?.files?.[0];
    if (!file || !record || !canAttachInventoryPhoto() || record.photo_path || record.archived_at) return;
    input.disabled = true;
    setListMessage("Procesando y adjuntando fotografía del equipo...", "");
    try {
      const processed = await InventoryImage.process(file);
      await uploadSupabaseInventoryPhoto(record, processed.blob);
      setListMessage("Fotografía del equipo añadida correctamente.", "success");
      await loadInventoryRecords();
    } catch (error) {
      setListMessage(error.message || "No se pudo guardar la fotografía.", "error");
    } finally {
      input.value = "";
      input.disabled = false;
    }
  };
  list?.addEventListener("change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (!input.matches("[data-inventory-add-photo], [data-inventory-take-photo]")) return;
    attachExistingPhoto(input);
  });

  const addButton = document.querySelector("[data-inventory-add]");
  if (addButton) {
    addButton.hidden = !canCreateInventory();
    addButton.addEventListener("click", () => {
      if (!canCreateInventory() || !entryPanel) return;
      if (keepUncertainRegistration()) return;
      const pending = registeredItem;
      resetForm();
      entryPanel.hidden = false;
      if (pending) setMessage("El equipo ya registrado permanece en el listado.", "");
      const title = document.querySelector("[data-inventory-form-title]");
      if (title) title.textContent = "Registro de Equipos";
      entryPanel.scrollIntoView({ behavior: "smooth", block: "start" });
      form.elements.name?.focus({ preventScroll: true });
    });
  }
  if (!canCreateInventory() && entryPanel) {
    entryPanel.hidden = true;
  }
  async function loadInventoryRecords() {
    try {
      records = await fetchSupabaseInventoryItems({ includeArchived: Boolean(showArchived?.checked) });
      populateFilters();
      renderRecords();
    } catch (error) {
      records = [];
      renderRecords();
      setMessage(`No se pudo cargar Inventario: ${error.message}`, "error");
    }
  }

  resetForm();
  loadInventoryRecords();
  loadResponsibleOptions();
}

function bindCalendarModules() {
  const panel = document.querySelector("[data-calendar-module]");
  if (!panel) return;

  const moduleType = panel.dataset.calendarModule;
  const isMaintenance = moduleType === "maintenance";
  const isUshers = moduleType === "ushers";
  const isGeneral = moduleType === "general";
  const moduleKey = isMaintenance
    ? "calendario_obras"
    : isUshers
      ? "calendario_ujieres"
      : "calendario_general";
  const form = panel.querySelector("[data-calendar-form]");
  const grid = panel.querySelector("[data-calendar-grid]");
  const title = panel.querySelector("[data-calendar-title]");
  const message = panel.querySelector("[data-calendar-message]");
  const submitButton = panel.querySelector("[data-calendar-submit]");
  const cancelButton = panel.querySelector("[data-calendar-cancel]");
  const newButton = panel.querySelector("[data-calendar-new]");
  const usherSelect = panel.querySelector("[data-usher-select]");
  const areaSelect = panel.querySelector("[data-area-select]");
  const employeeSelect = panel.querySelector("[data-employee-select]");
  const classificationSelect = panel.querySelector("[data-activity-classification-select]");
  const monthNames = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  let activeDate = new Date();
  let records = [];

  const saveRecords = async () => saveSystemCollection(moduleKey, "records", records);
  const canEdit = () => isMaintenance
    ? hasPermission("maintenance.manage") || hasAdministrativeWorkspaceAccess()
    : isUshers ? hasPermission("usher.schedule.manage") : hasPermission("calendar.manage");
  const employeeName = (idOrName) => employeeDisplayName(getEmployeeRecords().find((employee) => employee.id === idOrName) || { nombreCompleto: idOrName });
  const createId = () => {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return `calendar-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  };
  const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
  const setMessage = (text, type = "") => {
    if (!message) return;
    message.textContent = text;
    message.className = `form-message ${type}`.trim();
  };
  const monthValue = () => `${activeDate.getFullYear()}-${String(activeDate.getMonth() + 1).padStart(2, "0")}`;
  const moduleTitle = () => {
    if (isMaintenance) return "Calendario de Obras";
    if (isUshers) return "Calendario de Ujieres";
    return "Calendario de Eventos del Museo";
  };

  const populateUshers = () => {
    if (!usherSelect) return;
    const ushers = getEmployeeRecords().filter((employee) => employee.posicion === "Ujier" && employee.estado !== "Inactivo");
    const options = ushers.map((employee) => {
      const name = employeeDisplayName(employee);
      return `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`;
    }).join("");
    usherSelect.innerHTML = `<option value="">Seleccione un ujier...</option>${options}`;
  };

  const populateAreas = () => {
    if (!areaSelect) return;
    const options = officialMuseumAreas.map((area) => `<option value="${escapeHtml(area)}">${escapeHtml(area)}</option>`).join("");
    areaSelect.innerHTML = `<option value="">Seleccione un área...</option>${options}`;
  };

  const populateEmployees = () => {
    if (!employeeSelect) return;
    const employees = getEmployeeRecords().filter((employee) => employee.estado !== "Inactivo");
    const options = employees.map((employee) => {
      const name = employeeDisplayName(employee);
      return `<option value="${escapeHtml(isGeneral || isMaintenance ? employee.id : name)}">${escapeHtml(name)}</option>`;
    }).join("");
    employeeSelect.innerHTML = `<option value="">Seleccione un empleado...</option>${options}`;
  };

  const populateClassifications = () => {
    if (!classificationSelect) return;
    const options = officialActivityClassifications.map((classification) => `<option value="${escapeHtml(classification)}">${escapeHtml(classification)}</option>`).join("");
    classificationSelect.innerHTML = `<option value="">Seleccione una clasificación...</option>${options}`;
  };

  const describeRecord = (record) => {
    if (isMaintenance) {
      return `Empleado: ${employeeName(record.empleado)}\nTarea: ${record.tarea}\nÁrea: ${record.area || "Sin área"}\nEstado: ${record.estado || "Pendiente"}\nFecha: ${record.fecha}`;
    }
    if (isUshers) {
      return `Ujier: ${record.ujier}\nHorario: ${presentClock(record.horario)}\nÁrea: ${record.area}\nFecha: ${record.fecha}`;
    }
    return `Evento: ${record.titulo}\nClasificación: ${record.clasificacion || "Sin clasificación"}\nÁrea: ${record.area || "Sin área"}\nCreado por: ${record.empleado || "Sin empleado"}\nDescripción: ${record.descripcion || "Sin descripción"}\nFecha: ${record.fecha}`;
  };

  const setEditableState = () => {
    const allowed = canEdit();
    form.querySelectorAll("input, select, textarea, button").forEach((field) => {
      field.disabled = !allowed;
    });
    if (isGeneral) {
      form.hidden = true;
      if (newButton) newButton.hidden = !allowed;
    } else if (isUshers) {
      form.hidden = true;
      if (newButton) newButton.hidden = !allowed;
    } else {
      form.hidden = !allowed;
    }
    panel.classList.toggle("is-readonly", !allowed);
    renderCalendar();
  };

  const renderCalendar = () => {
    if (!grid) return;
    const year = activeDate.getFullYear();
    const month = activeDate.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();
    const currentMonth = monthValue();
    if (title) title.textContent = `${moduleTitle()} - ${monthNames[month]} ${year}`;

    const emptyCells = Array.from({ length: firstDay }, () => `<div class="calendar-day is-empty"></div>`).join("");
    const dayCells = Array.from({ length: days }, (_, index) => {
      const day = index + 1;
      const date = `${currentMonth}-${String(day).padStart(2, "0")}`;
      const dayRecords = records.filter((record) => record.fecha === date);
      const items = dayRecords.map((record) => {
        const body = isMaintenance
          ? `<strong>${escapeHtml(employeeName(record.empleado))}</strong><span>${escapeHtml(record.tarea)}</span><small>${escapeHtml(record.area || "Sin área")} · ${escapeHtml(record.estado || "Pendiente")}</small>`
          : isUshers
            ? `<strong>${escapeHtml(record.ujier)}</strong><span>${escapeHtml(presentClock(record.horario))}</span><small>${escapeHtml(record.area)}</small>`
            : `<strong>${escapeHtml(record.titulo)}</strong><span>${escapeHtml(record.clasificacion || "Sin clasificación")}</span><small>${escapeHtml(record.area || "Sin área")}</small>`;
        const theme = isGeneral ? activityClassificationThemes[record.clasificacion] || "theme-slate" : "";
        const actions = canEdit()
          ? `<div class="calendar-item-actions"><button type="button" data-calendar-edit="${record.id}">Editar</button><button type="button" data-calendar-delete="${record.id}">${isGeneral || isMaintenance ? "Archivar" : "Eliminar"}</button></div>`
          : "";
        return `<article class="calendar-item ${theme}" data-calendar-view="${record.id}">${body}${actions}</article>`;
      }).join("");

      return `
        <div class="calendar-day" data-calendar-date="${date}">
          <div class="calendar-day-number">${day}</div>
          ${items}
        </div>
      `;
    }).join("");

    grid.innerHTML = `
      <div class="calendar-weekdays">
        <span>Dom</span><span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span>Sáb</span>
      </div>
      <div class="calendar-days">${emptyCells}${dayCells}</div>
    `;
  };

  const resetForm = () => {
    form.reset();
    form.elements.id.value = "";
    if (submitButton) submitButton.textContent = isMaintenance ? "Guardar Tarea" : isUshers ? "Guardar Asignación" : "Guardar Evento";
    if (cancelButton) cancelButton.hidden = true;
    if (isGeneral || isUshers) form.hidden = true;
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!canEdit()) {
      setMessage("Este rol no tiene permiso para editar el calendario.", "error");
      return;
    }

    const data = new FormData(form);
    const id = data.get("id");
    const record = isMaintenance
      ? {
          id: id || createId(),
          fecha: data.get("fecha"),
          empleado: data.get("empleado").trim(),
          tarea: data.get("tarea").trim(),
          area: data.get("area").trim(),
          estado: data.get("estado")
        }
      : isUshers
        ? {
            id: id || createId(),
            fecha: data.get("fecha"),
            ujier: data.get("ujier"),
            horario: data.get("horario").trim(),
            area: data.get("area")
          }
        : {
            id: id || createId(),
            fecha: data.get("fecha"),
            empleado: data.get("empleado"),
            titulo: data.get("titulo").trim(),
            clasificacion: data.get("clasificacion"),
            area: data.get("area"),
            descripcion: data.get("descripcion").trim()
          };

    const isInvalid = isMaintenance
      ? !record.fecha || !record.empleado || !record.tarea
      : isUshers
        ? !record.fecha || !record.ujier || !record.horario || !record.area
        : !record.fecha || !record.empleado || !record.titulo || !record.clasificacion || !record.area;
    if (isInvalid) {
      setMessage("Complete los campos requeridos antes de guardar.", "error");
      return;
    }

    const nextRecords = id ? records.map((item) => item.id === id ? record : item) : [...records, record];
    const previousRecords = records;
    try {
      if (isGeneral) {
        const saved = await saveSupabaseCalendarEvent({
          calendar_type: "general",
          title: record.titulo,
          classification: record.clasificacion,
          description: record.descripcion || null,
          event_date: record.fecha,
          location: record.area,
          assigned_employee_id: record.empleado,
          status: "programado"
        }, id);
        const normalized = {
          id: saved.id,
          fecha: saved.event_date,
          empleado: saved.assigned_employee_id || "",
          titulo: saved.title,
          clasificacion: saved.classification || "",
          area: saved.location || "",
          descripcion: saved.description || ""
        };
        records = id ? records.map((item) => item.id === id ? normalized : item) : [...records, normalized];
      } else if (isMaintenance) {
        const saved = await saveSupabaseMaintenanceTask({
          record_type: "work",
          employee_id: record.empleado,
          area: record.area || null,
          task: record.tarea,
          task_date: record.fecha,
          status: record.estado,
          details: {}
        }, id);
        const normalized = { id: saved.id,fecha: saved.task_date,empleado: saved.employee_id || "",tarea: saved.task,area: saved.area || "",estado: saved.status || "pendiente" };
        records = id ? records.map((item) => item.id === id ? normalized : item) : [...records, normalized];
      } else {
        records = nextRecords;
        await saveRecords();
      }
      activeDate = new Date(`${record.fecha}T12:00:00`);
      resetForm();
      setMessage(id ? "Registro actualizado en Supabase." : "Registro guardado en Supabase.", "success");
      renderCalendar();
    } catch (error) {
      records = previousRecords;
      setMessage(`No se pudo guardar en Supabase: ${error.message}`, "error");
    }
  });

  panel.addEventListener("click", async (event) => {
    const editButton = event.target.closest("[data-calendar-edit]");
    const deleteButton = event.target.closest("[data-calendar-delete]");
    const viewItem = event.target.closest("[data-calendar-view]");
    const dayCell = event.target.closest("[data-calendar-date]");

    if (viewItem && !editButton && !deleteButton) {
      const record = records.find((item) => item.id === viewItem.dataset.calendarView);
      if (record) alert(describeRecord(record));
      return;
    }

    if (dayCell && canEdit()) {
      form.elements.fecha.value = dayCell.dataset.calendarDate;
      if ((isGeneral || isUshers) && !form.hidden) form.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    if (editButton) {
      if (!canEdit()) return;
      const record = records.find((item) => item.id === editButton.dataset.calendarEdit);
      if (!record) return;
      if (isGeneral || isUshers) form.hidden = false;
      Object.entries(record).forEach(([key, value]) => {
        const field = form.elements[key];
        if (field) field.value = value;
      });
      if (submitButton) submitButton.textContent = isMaintenance ? "Actualizar Tarea" : isUshers ? "Actualizar Asignación" : "Actualizar Evento";
      if (cancelButton) cancelButton.hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    if (deleteButton && (isGeneral || isMaintenance)) {
      if (!canEdit()) return;
      const id = deleteButton.dataset.calendarDelete;
      try {
        if (isGeneral) await archiveSupabaseCalendarEvent(id);
        else await archiveSupabaseMaintenanceTask(id);
        records = records.filter((item) => item.id !== id);
        setMessage(isGeneral ? "Evento archivado en Supabase." : "Tarea archivada en Supabase.", "success");
        renderCalendar();
      } catch (error) {
        setMessage(`No se pudo archivar el evento: ${error.message}`, "error");
      }
    }

  });

  panel.querySelector("[data-calendar-prev]")?.addEventListener("click", () => {
    activeDate = new Date(activeDate.getFullYear(), activeDate.getMonth() - 1, 1);
    renderCalendar();
  });
  panel.querySelector("[data-calendar-next]")?.addEventListener("click", () => {
    activeDate = new Date(activeDate.getFullYear(), activeDate.getMonth() + 1, 1);
    renderCalendar();
  });
  newButton?.addEventListener("click", () => {
    if (!canEdit()) {
      form.hidden = true;
      setMessage(isUshers ? "Solo Ejecutivos y Administradores pueden crear entradas." : "Solo Ejecutivos y Administradores pueden crear eventos.", "error");
      return;
    }
    form.hidden = false;
    setMessage("");
    if (!form.elements.fecha.value) form.elements.fecha.value = new Date().toISOString().slice(0, 10);
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  cancelButton?.addEventListener("click", () => {
    resetForm();
    setMessage("");
  });
  const loadCalendarRecords = async () => {
    try {
      if (isGeneral) {
        records = (await fetchSupabaseCalendarEvents("general")).map((row) => ({
          id: row.id,
          fecha: row.event_date,
          empleado: row.assigned_employee_id || "",
          titulo: row.title,
          clasificacion: row.classification || "",
          area: row.location || "",
          descripcion: row.description || ""
        }));
      } else if (isMaintenance) {
        records = (await fetchSupabaseMaintenanceTasks("work")).map((row) => ({ id:row.id,fecha:row.task_date,empleado:row.employee_id || "",tarea:row.task,area:row.area || "",estado:row.status || "pendiente" }));
      } else {
        records = await fetchSystemCollection(moduleKey, "records", []);
      }
      setMessage("Calendario cargado desde Supabase.", "success");
    } catch (error) {
      setMessage(`No se pudo cargar este calendario desde Supabase: ${error.message}`, "error");
    }
    populateUshers();
    populateAreas();
    populateEmployees();
    populateClassifications();
    setEditableState();
  };

  loadCalendarRecords();
}

function renderInlineIcons() {
  document.querySelectorAll("[data-icon]").forEach((element) => {
    element.innerHTML = iconSvg(element.dataset.icon);
  });
}

function safeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function bindMaterialsRequestModule() {
  const module = document.querySelector("[data-materials-module]");
  if (!module) return;

  const form = module.querySelector("[data-materials-form]");
  const canEdit = () => hasPermission("maintenance.manage") || hasAdministrativeWorkspaceAccess();
  if (hasModuleProfile() && !canEdit()) form.hidden = true;
  const orderNumber = module.querySelector("[data-material-order-number]");
  const orderDate = module.querySelector("[data-material-order-date]");
  const message = module.querySelector("[data-materials-message]");
  const log = document.querySelector("[data-materials-log]");
  let requests = [];

  const today = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  };
  const displayDate = (date) => {
    const [year, month, day] = date.split("-");
    return `${day}/${month}/${year}`;
  };
  const nextSequence = () => requests.reduce((highest, request) => Math.max(highest, Number(request.sequence || 0)), 0) + 1;
  const formatOrder = (sequence) => `Pedido ${String(sequence).padStart(5, "0")}`;
  const employeeName = (id) => employeeDisplayName(getEmployeeRecords().find((employee) => employee.id === id) || { nombreCompleto: id });
  const setMessage = (text, type = "") => {
    if (!message) return;
    message.textContent = text;
    message.className = `form-message ${type}`.trim();
  };
  const friendlyMaterialsError = (error, action = "procesar") => {
    const text = String(error?.message || "");
    if (text.includes("Mi cuenta")) return text;
    if (text.includes("Administración")) return text;
    return `No se pudo ${action} la solicitud en este momento. Avise a Administración.`;
  };
  const refreshMeta = () => {
    if (orderNumber) orderNumber.textContent = formatOrder(nextSequence());
    if (orderDate) orderDate.textContent = displayDate(today());
  };
  const renderLog = () => {
    if (!log) return;
    if (!requests.length) {
      log.innerHTML = '<p class="empty-state">Todavía no hay solicitudes registradas.</p>';
      return;
    }

    log.innerHTML = requests.slice().reverse().map((request) => `
      <article class="request-log-item">
        <div>
          <strong>${safeHtml(request.order)}</strong>
          <span>${safeHtml(displayDate(request.date))}</span>
        </div>
        <p><strong>Empleado:</strong> ${safeHtml(employeeName(request.employee))}</p>
        <p><strong>Materiales:</strong> ${safeHtml(request.materials.join(", "))}</p>
        ${request.other ? `<p><strong>Otros:</strong> ${safeHtml(request.other)}</p>` : ""}
        <div class="inventory-actions" ${hasModuleProfile() && !canEdit() ? "hidden" : ""}><button class="button secondary" type="button" data-material-edit="${request.id}">Editar</button><button class="button secondary" type="button" data-material-archive="${request.id}">Archivar</button></div>
      </article>
    `).join("");
  };

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (hasModuleProfile() && !canEdit()) return;
    if (!getSupabaseSession()?.access_token) {
      setMessage("Para enviar una solicitud de materiales, primero entre por Mi cuenta.", "error");
      return;
    }
    const data = new FormData(form);
    const id = String(data.get("id") || "");
    const employee = String(data.get("empleado") || "").trim();
    const materials = data.getAll("materiales").map((item) => String(item).trim()).filter(Boolean);
    const other = String(data.get("otros") || "").trim();

    if (!employee) {
      setMessage("Seleccione el empleado que está haciendo la solicitud.", "error");
      return;
    }
    if (!materials.length && !other) {
      setMessage("Seleccione al menos un material o escriba una necesidad en Otros.", "error");
      return;
    }

    const existing = requests.find((item) => item.id === id);
    const sequence = existing?.sequence || nextSequence();
    const request = {
      id,
      sequence,
      order: formatOrder(sequence),
      date: existing?.date || today(),
      employee,
      materials,
      other
    };

    try {
      const saved = await saveSupabaseMaintenanceTask({ record_type:"material_request",employee_id:employee,task:request.order,task_date:request.date,status:"pendiente",observations:other || null,details:{ sequence,order:request.order,materials } }, id);
      const normalized = { ...request,id:saved.id };
      requests = id ? requests.map((item) => item.id === id ? normalized : item) : [...requests,normalized];
      form.reset();
      refreshMeta();
      renderLog();
      setMessage(`${request.order} enviado correctamente.`, "success");
    } catch (error) {
      setMessage(friendlyMaterialsError(error, "enviar"), "error");
    }
  });

  log?.addEventListener("click", async (event) => {
    if (hasModuleProfile() && !canEdit()) return;
    const edit = event.target.closest("[data-material-edit]");
    const archive = event.target.closest("[data-material-archive]");
    if (edit) {
      const request = requests.find((item) => item.id === edit.dataset.materialEdit);
      if (!request) return;
      form.elements.id.value=request.id; form.elements.empleado.value=request.employee; form.elements.otros.value=request.other || "";
      form.querySelectorAll('[name="materiales"]').forEach((box) => { box.checked=request.materials.includes(box.value); });
      form.scrollIntoView({ behavior:"smooth",block:"start" });
    }
    if (archive) {
      try { await archiveSupabaseMaintenanceTask(archive.dataset.materialArchive); requests=requests.filter((item)=>item.id!==archive.dataset.materialArchive); renderLog(); refreshMeta(); setMessage("Solicitud archivada en Supabase.","success"); }
      catch(error){ setMessage(friendlyMaterialsError(error,"archivar"),"error"); }
    }
  });

  const loadMaterialRequests = async () => {
    try {
      requests = (await fetchSupabaseMaintenanceTasks("material_request")).map((row) => ({ id:row.id,sequence:Number(row.details?.sequence || 0),order:row.details?.order || row.task,date:row.task_date,employee:row.employee_id || "",materials:Array.isArray(row.details?.materials) ? row.details.materials : [],other:row.observations || "" }));
      setMessage("Solicitudes cargadas correctamente.", "success");
    } catch (error) {
      setMessage(friendlyMaterialsError(error, "cargar"), "error");
    }
    refreshMeta();
    renderLog();
  };

  loadMaterialRequests();
}

function bindDigitalRouteModule() {
  const module = document.querySelector("[data-route-module]");
  if (!module) return;
  const form = module.querySelector("[data-route-form]");
  const canEdit = () => hasPermission("maintenance.manage") || hasAdministrativeWorkspaceAccess();
  if (hasModuleProfile() && !canEdit()) form.hidden = true;
  const message = module.querySelector("[data-route-message]");
  const history = document.querySelector("[data-route-history]");
  let records = [];
  const employeeName = (id) => employeeDisplayName(getEmployeeRecords().find((employee) => employee.id === id) || { nombreCompleto:id });
  const setMessage = (text,type="") => { message.textContent=text; message.className=`form-message ${type}`.trim(); };
  const render = () => {
    if (!records.length) { history.innerHTML='<tr><td colspan="5" class="empty-state">No hay inspecciones registradas.</td></tr>'; return; }
    history.innerHTML=records.slice().reverse().map((record) => {
      const instant=new Date(record.created_at);
      return `<tr><td>${safeHtml(record.task_date || "")}</td><td>${safeHtml(presentClock(instant))}</td><td>${safeHtml(employeeName(record.employee_id))}</td><td>${safeHtml(record.area || "")}</td><td><span class="status-dot green"></span> ${safeHtml(record.status === "completado" ? "Completado" : record.status)}<div class="calendar-item-actions" ${hasModuleProfile() && !canEdit() ? "hidden" : ""}><button type="button" data-route-edit="${record.id}">Editar</button><button type="button" data-route-archive="${record.id}">Archivar</button></div></td></tr>`;
    }).join("");
  };
  form.addEventListener("submit",async(event)=>{
    event.preventDefault(); if (hasModuleProfile() && !canEdit()) return; const data=new FormData(form); const id=String(data.get("id")||""); const checks=data.getAll("ruta").map(String);
    if (!data.get("empleado") || !data.get("area") || checks.length!==form.querySelectorAll('[name="ruta"]').length) { setMessage("Seleccione el empleado, el área y complete toda la lista de verificación.","error"); return; }
    try { const saved=await saveSupabaseMaintenanceTask({record_type:"route_inspection",employee_id:data.get("empleado"),area:data.get("area"),task:"Inspección de ruta",task_date:new Date().toISOString().slice(0,10),status:"completado",observations:String(data.get("observaciones")||"").trim()||null,details:{checks}},id); records=id?records.map((item)=>item.id===id?saved:item):[...records,saved]; form.reset(); form.elements.id.value=""; render(); setMessage(id?"Inspección actualizada en Supabase.":"Inspección registrada en Supabase.","success"); }
    catch(error){ setMessage(error.message || "No se pudo guardar la inspección.","error"); }
  });
  history.addEventListener("click",async(event)=>{
    if (hasModuleProfile() && !canEdit()) return;
    const edit=event.target.closest("[data-route-edit]"); const archive=event.target.closest("[data-route-archive]");
    if(edit){const record=records.find((item)=>item.id===edit.dataset.routeEdit);if(!record)return;form.elements.id.value=record.id;form.elements.empleado.value=record.employee_id||"";form.elements.area.value=record.area||"";form.elements.observaciones.value=record.observations||"";form.querySelectorAll('[name="ruta"]').forEach((box)=>{box.checked=(record.details?.checks||[]).includes(box.value);});form.scrollIntoView({behavior:"smooth",block:"start"});}
    if(archive){try{await archiveSupabaseMaintenanceTask(archive.dataset.routeArchive);records=records.filter((item)=>item.id!==archive.dataset.routeArchive);render();setMessage("Inspección archivada en Supabase.","success");}catch(error){setMessage(error.message||"No se pudo archivar la inspección.","error");}}
  });
  (async()=>{try{records=await fetchSupabaseMaintenanceTasks("route_inspection");setMessage("Ruta Digital sincronizada con Supabase.","success");}catch(error){records=[];setMessage(error.message||"No se pudo cargar Ruta Digital.","error");}render();})();
}

function assignedShiftMessage(error, fallback) {
  const code = String(error?.message || "");
  const messages = {
    SHIFT_CHANGED_RELOAD: "Otro administrador cambió este horario. Consúltelo de nuevo.",
    SHIFT_LOCKED: "Este turno ya comenzó o tiene asistencia. No se puede modificar.",
    SHIFT_SELF_FORBIDDEN: "No puede modificar su propio turno.",
    SHIFT_OVERLAP: "Ese horario se solapa con otro turno del empleado.",
    DAY_OFF_CONFLICT: "Ese día ya tiene un día libre o un turno programado.",
    DAY_OFF_EXISTS: "Ese día ya está marcado como libre.",
    SHIFT_TIMEZONE_NOT_CONFIGURED: "El museo no tiene zona horaria configurada.",
    FORBIDDEN: "No tiene permiso para administrar horarios.",
    REASON_REQUIRED: "Indique un motivo de al menos 3 caracteres.",
    INVALID_SHIFT_HOURS: "La salida tiene que ser distinta de la entrada.",
    EMPLOYEE_NOT_FOUND: "No se encontró el empleado en este museo.",
    WEEKLY_SCHEDULE_LIMIT: "Esa semana pasaría de 40 horas. Márquela como autorización excepcional e indique el motivo. Los ponches ya registrados no se bloquean.",
  };
  const known = Object.keys(messages).find((item) => code.includes(item));
  return known ? messages[known] : providerNeutralMessage(error, fallback);
}

function describeAssignedShift(shift) {
  if (!shift || shift.status === "day_off") return "Libre";
  const hours = `${presentClock(shift.local_start)}–${presentClock(shift.local_end)}`;
  const overnight = shift.crosses_midnight ? " (+1)" : "";
  if (shift.status === "cancelled") return `Cancelado · ${hours}`;
  return `${hours}${overnight}`;
}

function bindAssignedShiftAdmin() {
  const region = document.querySelector("[data-assigned-shifts]");
  if (!region || !hasPermission("schedules.manage")) return;
  region.hidden = false;
  const query = region.querySelector("[data-assigned-shifts-query]");
  const form = region.querySelector("[data-assigned-shifts-edit]");
  const list = region.querySelector("[data-assigned-shifts-list]");
  const message = region.querySelector("[data-assigned-shifts-message]");
  const showMessage = (text, type = "") => { message.textContent = text; message.className = `form-message ${type}`.trim(); };
  let loaded = null;
  let weekWarning = "";
  const selectedEmployee = () => query.elements.employeeId.value;
  const selectedDate = () => query.elements.shiftDate.value;
  const resetEditor = () => {
    form.elements.shiftId.value = "";
    form.elements.expectedUpdatedAt.value = "";
    form.elements.startsLocal.value = "";
    form.elements.endsLocal.value = "";
    form.elements.lunchMinutes.value = "";
    form.elements.reason.value = "";
    if (form.elements.exceptionalAuthorization) form.elements.exceptionalAuthorization.checked = false;
    region.querySelector("[data-assigned-cancel]").hidden = true;
    region.querySelector("[data-assigned-save]").textContent = "Guardar turno";
  };
  const render = () => {
    const day = loaded?.days?.[0];
    const shifts = day?.shifts || [];
    const withdrawn = day?.withdrawn || [];
    if (!day) { list.innerHTML = ""; return; }
    const rows = [];
    if (day.day_off) rows.push(`<article class="assigned-shift-item"><strong>Libre</strong></article>`);
    shifts.forEach((shift) => {
      rows.push(`<article class="assigned-shift-item"><div><strong>${safeHtml(describeAssignedShift(shift))}</strong><small>${safeHtml(shift.shift_type || "")}${shift.expected_lunch_minutes == null ? "" : ` · almuerzo ${Number(shift.expected_lunch_minutes)} min`}</small></div><button class="button secondary" type="button" data-edit-shift="${safeHtml(shift.id)}">Editar</button></article>`);
    });
    withdrawn.forEach((shift) => {
      rows.push(`<article class="assigned-shift-item"><div><strong>${safeHtml(describeAssignedShift(shift))}</strong></div></article>`);
    });
    if (!rows.length) rows.push(`<article class="assigned-shift-item"><strong>Sin turno asignado</strong></article>`);
    list.innerHTML = rows.join("");
  };
  const load = async () => {
    const employeeId = selectedEmployee();
    const shiftDate = selectedDate();
    if (!employeeId || !shiftDate) return;
    loaded = await listEmployeeShifts(employeeId, shiftDate, shiftDate);
    form.hidden = Boolean(loaded.self);
    if (loaded.self) showMessage("No puede modificar su propio turno.", "error");
    render();
    resetEditor();
    weekWarning = "";
    try {
      const warnings = await fetchWeeklyHourWarnings(shiftDate, employeeId);
      const item = Array.isArray(warnings) ? warnings[0] : null;
      if (item) {
        const hours = (Number(item.scheduled_minutes) / 60).toFixed(1);
        weekWarning = item.level === "limit"
          ? ` Alerta: ${hours} h programadas en la semana.`
          : ` Alerta preventiva: ${hours} h programadas, cerca de 40.`;
      }
    } catch (error) {
      weekWarning = "";
    }
  };
  (async () => {
    const employees = getEmployeeRecords().filter((employee) => employee.estado !== "Inactivo" && employee.source === "supabase");
    const source = employees.length ? employees : (await fetchSupabaseEmployees()).filter((employee) => employee.estado !== "Inactivo");
    query.elements.employeeId.innerHTML = `<option value="">Seleccione un empleado</option>${source.map((employee) => `<option value="${safeHtml(employee.id)}">${safeHtml(employeeDisplayName(employee))}</option>`).join("")}`;
  })().catch((error) => showMessage(assignedShiftMessage(error, "No se pudieron cargar los empleados."), "error"));
  query.addEventListener("submit", async (event) => {
    event.preventDefault();
    try { await load(); if (!loaded?.self) showMessage(`Turnos de la fecha cargados.${weekWarning}`, weekWarning ? "error" : "success"); }
    catch (error) { showMessage(assignedShiftMessage(error, "No se pudieron consultar los turnos."), "error"); }
  });
  list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-edit-shift]");
    if (!button || loaded?.self) return;
    const shift = (loaded?.days?.[0]?.shifts || []).find((item) => item.id === button.dataset.editShift);
    if (!shift) return;
    form.hidden = false;
    form.elements.shiftId.value = shift.id;
    form.elements.expectedUpdatedAt.value = shift.updated_at;
    form.elements.startsLocal.value = shift.local_start || "";
    form.elements.endsLocal.value = shift.local_end || "";
    form.elements.lunchMinutes.value = shift.expected_lunch_minutes ?? "";
    form.elements.reason.value = "";
    region.querySelector("[data-assigned-cancel]").hidden = false;
    region.querySelector("[data-assigned-save]").textContent = "Guardar cambios";
  });
  region.querySelector("[data-assigned-new]").addEventListener("click", () => { resetEditor(); form.hidden = Boolean(loaded?.self); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (loaded?.self) return;
    const lunch = form.elements.lunchMinutes.value;
    let reason = String(form.elements.reason.value || "").trim();
    if (form.elements.exceptionalAuthorization?.checked && !/autorizaci[oó]n excepcional/i.test(reason)) {
      reason = `Autorización excepcional. ${reason}`.trim();
    }
    try {
      await scheduleEmployeeShift({
        employeeId: selectedEmployee(),
        shiftDate: selectedDate(),
        startsLocal: form.elements.startsLocal.value,
        endsLocal: form.elements.endsLocal.value,
        shiftId: form.elements.shiftId.value,
        setLunch: lunch !== "",
        lunchMinutes: lunch === "" ? null : Number(lunch),
        expectedUpdatedAt: form.elements.expectedUpdatedAt.value,
        reason
      });
      showMessage("Turno guardado.", "success");
      await load();
    } catch (error) { showMessage(assignedShiftMessage(error, "No se pudo guardar el turno."), "error"); }
  });
  region.querySelector("[data-assigned-cancel]").addEventListener("click", async () => {
    if (!form.elements.shiftId.value || loaded?.self) return;
    try {
      await cancelEmployeeShift(form.elements.shiftId.value, form.elements.expectedUpdatedAt.value, form.elements.reason.value);
      showMessage("Turno cancelado. Se conservó su horario.", "success");
      await load();
    } catch (error) { showMessage(assignedShiftMessage(error, "No se pudo cancelar el turno."), "error"); }
  });
  region.querySelector("[data-assigned-day-off]").addEventListener("click", async () => {
    if (loaded?.self) return;
    const expected = (loaded?.days?.[0]?.shifts || []).map((shift) => ({ id: shift.id, updated_at: shift.updated_at }));
    try {
      await setEmployeeDayOff(selectedEmployee(), selectedDate(), form.elements.reason.value, expected);
      showMessage("Día libre guardado.", "success");
      await load();
    } catch (error) { showMessage(assignedShiftMessage(error, "No se pudo marcar el día libre."), "error"); }
  });
}

function bindAttendanceScheduleAdmin(module, employeeMap) {
  const region = module.querySelector("[data-schedule-admin]");
  if (!region || (!hasPermission("time.read.all") && !hasPermission("schedules.manage"))) return;
  region.hidden = false;
  const form = region.querySelector("[data-schedule-rule-form]");
  const exceptionForm = region.querySelector("[data-schedule-exception-form]");
  const list = region.querySelector("[data-schedule-rule-list]");
  const upcomingList = region.querySelector("[data-schedule-upcoming-list]");
  const message = region.querySelector("[data-schedule-message]");
  const canManage = hasPermission("schedules.manage");
  form.hidden = !canManage; exceptionForm.hidden = !canManage;
  const employeeOptions = '<option value="">Seleccione un empleado</option>' + [...employeeMap.values()].map((employee) => `<option value="${safeHtml(employee.id)}">${safeHtml(employeeDisplayName(employee))}</option>`).join("");
  form.elements.employeeId.innerHTML = employeeOptions; exceptionForm.elements.employeeId.innerHTML = employeeOptions;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Puerto_Rico" }).format(new Date());
  form.elements.effectiveFrom.value = today; exceptionForm.elements.exceptionDate.value = today;
  const dayNames = { 1: "Lun", 2: "Mar", 3: "Mie", 4: "Jue", 5: "Vie", 6: "Sab", 7: "Dom" };
  let activeRules = [];
  const showMessage = (text, type = "") => { message.textContent = text; message.className = `form-message ${type}`.trim(); };
  const resetEdit = () => { form.reset(); form.elements.effectiveFrom.value=today; form.elements.startsLocal.value="08:00"; form.elements.endsLocal.value="17:00"; form.elements.lunchMinutes.value="60"; form.elements.supersedesRuleId.value=""; region.querySelector("[data-schedule-submit]").textContent="Crear regla recurrente"; region.querySelector("[data-schedule-cancel-edit]").hidden=true; };
  const refreshRuleOptions = () => { const employeeId=exceptionForm.elements.employeeId.value; exceptionForm.elements.ruleId.innerHTML='<option value="">Seleccione una regla</option>'+activeRules.filter(r=>!employeeId||r.employee_id===employeeId).map(r=>`<option value="${safeHtml(r.id)}">${safeHtml((r.weekdays||[]).map(d=>dayNames[d]).join(", "))} · ${safeHtml(presentClock(String(r.starts_local).slice(0,5)))}-${safeHtml(presentClock(String(r.ends_local).slice(0,5)))}</option>`).join(""); };
  const load = async () => {
    try {
      const [rules, shifts] = await Promise.all([fetchSupabaseScheduleRules(), fetchSupabaseUpcomingShifts(30)]); activeRules=rules; refreshRuleOptions();
      list.innerHTML = rules.length ? rules.map((rule) => { const employee=employeeMap.get(rule.employee_id); const days=(rule.weekdays||[]).map(d=>dayNames[d]).join(", "); const until=rule.effective_until?` hasta ${rule.effective_until}`:" sin fecha final"; return `<article class="schedule-rule-item" data-rule-id="${safeHtml(rule.id)}"><div><strong>${safeHtml(employee?employeeDisplayName(employee):"Empleado")}</strong><span>${safeHtml(days)} · ${safeHtml(presentClock(String(rule.starts_local).slice(0,5)))}-${safeHtml(presentClock(String(rule.ends_local).slice(0,5)))}</span><small>Desde ${safeHtml(rule.effective_from)}${safeHtml(until)} · ${safeHtml(rule.shift_type)} · v${Number(rule.version_no||1)}</small></div>${canManage?`<div class="schedule-rule-actions"><button class="button secondary" type="button" data-edit-rule="${safeHtml(rule.id)}">Editar</button><button class="button secondary" type="button" data-deactivate-rule="${safeHtml(rule.id)}">Desactivar</button></div>`:'<span class="attendance-status is-complete">Activa</span>'}</article>`; }).join(""):'<p>No hay reglas recurrentes configuradas.</p>';
      upcomingList.innerHTML=shifts.length?shifts.map(shift=>{const employee=employeeMap.get(shift.employee_id);return `<article class="schedule-upcoming-item"><strong>${safeHtml(employee?employeeDisplayName(employee):"Empleado")}</strong><span>${formatPortalDate(shift.starts_at,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})} - ${formatPortalDate(shift.ends_at,{hour:"numeric",minute:"2-digit"})}</span><small>${safeHtml(shift.shift_type)}</small></article>`;}).join(""):'<p>No hay turnos futuros.</p>';
    } catch(error){showMessage(providerNeutralMessage(error,"No se pudo cargar la programacion."),"error");}
  };
  exceptionForm.elements.employeeId.addEventListener("change",refreshRuleOptions);
  exceptionForm.elements.exceptionType.addEventListener("change",()=>{const needsTime=exceptionForm.elements.exceptionType.value!=="cancelled";exceptionForm.elements.startsLocal.required=needsTime;exceptionForm.elements.endsLocal.required=needsTime;});
  region.querySelector("[data-schedule-cancel-edit]").addEventListener("click",resetEdit);
  list.addEventListener("click",async(event)=>{const edit=event.target.closest("[data-edit-rule]");const deactivate=event.target.closest("[data-deactivate-rule]");if(edit){const rule=activeRules.find(r=>r.id===edit.dataset.editRule);if(!rule)return;form.elements.employeeId.value=rule.employee_id;form.elements.employeeId.disabled=true;form.elements.startsLocal.value=String(rule.starts_local).slice(0,5);form.elements.endsLocal.value=String(rule.ends_local).slice(0,5);form.elements.lunchMinutes.value=rule.expected_lunch_minutes??"";form.elements.effectiveFrom.value=rule.effective_from;form.elements.effectiveUntil.value=rule.effective_until||"";form.elements.shiftType.value=rule.shift_type;form.elements.supersedesRuleId.value=rule.id;form.querySelectorAll('[name="weekday"]').forEach(box=>box.checked=(rule.weekdays||[]).includes(Number(box.value)));region.querySelector("[data-schedule-submit]").textContent="Guardar nueva version";region.querySelector("[data-schedule-cancel-edit]").hidden=false;form.scrollIntoView({behavior:"smooth",block:"center"});}if(deactivate){const reason=window.prompt("Motivo para desactivar esta regla:");if(!reason)return;try{await deactivateSupabaseScheduleRule(deactivate.dataset.deactivateRule,reason);showMessage("Regla desactivada. Los turnos historicos se conservaron.","success");await load();}catch(error){showMessage(error.message||"No se pudo desactivar.","error");}}});
  form.addEventListener("submit",async(event)=>{event.preventDefault();const data=new FormData(form);const weekdays=data.getAll("weekday").map(Number);if(!weekdays.length){showMessage("Seleccione al menos un dia.","error");return;}const button=region.querySelector("[data-schedule-submit]");button.disabled=true;try{const employeeId=form.elements.employeeId.value;const result=await createSupabaseScheduleRule({employee_id:employeeId,weekdays,starts_local:data.get("startsLocal"),ends_local:data.get("endsLocal"),expected_lunch_minutes:data.get("lunchMinutes"),effective_from:data.get("effectiveFrom"),effective_until:data.get("effectiveUntil"),shift_type:data.get("shiftType"),timezone:"America/Puerto_Rico",supersedes_rule_id:data.get("supersedesRuleId")});showMessage(`Regla guardada. ${Number(result.generated_shifts||0)} turnos nuevos.`,"success");form.elements.employeeId.disabled=false;resetEdit();await load();}catch(error){showMessage(error.message||"No se pudo guardar la regla.","error");}finally{button.disabled=false;}});
  exceptionForm.addEventListener("submit",async(event)=>{event.preventDefault();const data=new FormData(exceptionForm);const button=exceptionForm.querySelector('button[type="submit"]');button.disabled=true;try{await createSupabaseScheduleException({employee_id:data.get("employeeId"),rule_id:data.get("ruleId"),exception_date:data.get("exceptionDate"),exception_type:data.get("exceptionType"),starts_local:data.get("startsLocal"),ends_local:data.get("endsLocal"),shift_type:"regular",reason:data.get("reason")});showMessage("Excepcion guardada sin eliminar historial.","success");exceptionForm.reset();exceptionForm.elements.exceptionDate.value=today;await load();}catch(error){showMessage(error.message||"No se pudo guardar la excepcion.","error");}finally{button.disabled=false;}});
  load();
}

function providerNeutralMessage(error, fallback) {
  return String(error?.message || fallback || "No se pudo completar la operación.")
    .replace(/Supabase Authentication/gi, "el servicio de identidad")
    .replace(/Supabase/gi, "el servicio");
}

function bindAttendanceCorrectionReview(module, employeeMap) {
  const region = module.querySelector("[data-attendance-corrections]");
  if (!region || !hasPermission("attendance.corrections.approve")) return;
  region.hidden = false;
  const list = region.querySelector("[data-attendance-correction-list]");
  const message = region.querySelector("[data-attendance-correction-message]");
  const refreshButton = region.querySelector("[data-corrections-refresh]");
  const labels = { clock_in: "Entrada", lunch_out: "Salida a almuerzo", lunch_in: "Regreso de almuerzo", clock_out: "Salida final" };
  const setMessage = (text, type = "") => { message.textContent = text; message.className = `form-message ${type}`.trim(); };
  const load = async () => {
    refreshButton.disabled = true;
    try {
      const requests = await fetchSupabasePendingCorrections();
      list.innerHTML = requests.length ? requests.map((request) => {
        const employee = employeeMap.get(request.employee_id);
        return `<article class="attendance-correction-item" data-correction-id="${safeHtml(request.id)}"><div><strong>${safeHtml(employee ? employeeDisplayName(employee) : "Empleado")}</strong><span>${safeHtml(labels[request.requested_event_type] || request.requested_event_type)} · ${formatPortalDate(request.requested_occurred_at, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span><small>${safeHtml(request.reason)}</small><small>Solicitada ${formatPortalDate(request.requested_at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</small></div><div class="attendance-correction-actions"><button class="button" type="button" data-correction-decision="approved">Aprobar</button><button class="button secondary" type="button" data-correction-decision="rejected">Rechazar</button></div></article>`;
      }).join("") : "<p>No hay solicitudes pendientes.</p>";
      setMessage(requests.length ? `${requests.length} solicitud${requests.length === 1 ? "" : "es"} pendiente${requests.length === 1 ? "" : "s"}.` : "Bandeja al dia.", "success");
    } catch (error) { setMessage(providerNeutralMessage(error, "No se pudieron cargar las solicitudes."), "error"); }
    finally { refreshButton.disabled = false; }
  };
  list.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-correction-decision]");
    if (!button) return;
    const requestId = button.closest("[data-correction-id]")?.dataset.correctionId;
    const decision = button.dataset.correctionDecision;
    const reason = window.prompt(decision === "approved" ? "Motivo de aprobacion:" : "Motivo del rechazo:");
    if (!requestId || !reason) return;
    button.disabled = true;
    try {
      await decideSupabaseAttendanceCorrection(requestId, decision, reason);
      setMessage(decision === "approved" ? "Correccion aprobada y registrada sin alterar el original." : "Solicitud rechazada y conservada en el historial.", "success");
      await load();
    } catch (error) { setMessage(providerNeutralMessage(error, "No se pudo registrar la decision."), "error"); }
    finally { button.disabled = false; }
  });
  refreshButton.addEventListener("click", load);
  load();
}

function bindHrAttendanceView() {
  const module = document.querySelector("[data-attendance-module]");
  if (!module || !hasPermission("time.read.all")) return;
  module.hidden = true;
  const directorySection = document.querySelector("[data-employee-directory-section]");
  const directory = document.querySelector("[data-employee-directory]");
  const createButton = document.querySelector("[data-employee-create]");
  const closeButton = module.querySelector("[data-attendance-close]");
  const form = module.querySelector("[data-attendance-filters]");
  const employeeSelect = module.querySelector("[data-attendance-employee]");
  const summary = module.querySelector("[data-attendance-summary]");
  const body = module.querySelector("[data-attendance-body]");
  const message = module.querySelector("[data-attendance-message]");
  const refreshButton = module.querySelector("[data-attendance-refresh]");
  const employeeMap = new Map(getEmployeeRecords().map((employee) => [employee.id, employee]));
  bindAttendanceScheduleAdmin(module, employeeMap);
  bindAttendanceCorrectionReview(module, employeeMap);
  const today = new Date();
  const localDate = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Puerto_Rico" }).format(date);
  form.elements.to.value = localDate(today);
  form.elements.from.value = localDate(new Date(today.getFullYear(), today.getMonth(), 1));
  employeeSelect.innerHTML = '<option value="">Todos los empleados</option>' + getEmployeeRecords().map((employee) => `<option value="${safeHtml(employee.id)}">${safeHtml(employeeDisplayName(employee))}</option>`).join("");

  const formatTime = (value) => value ? formatPortalDate(value, { hour: "numeric", minute: "2-digit" }) : "Pendiente";
  const formatDate = (value) => formatPortalDate(value, { weekday: "short", year: "numeric", month: "short", day: "numeric" });
  const durationHours = (entry) => entry.clock_out ? Math.max(0, (new Date(entry.clock_out) - new Date(entry.clock_in)) / 3600000) : 0;
  const setMessage = (text, type = "") => { message.textContent = text; message.className = `form-message ${type}`.trim(); };

  const render = (entries) => {
    const counting = entries.filter((entry) => !entry.excluded_at);
    const completed = counting.filter((entry) => entry.clock_out);
    const open = counting.length - completed.length;
    const totalHours = completed.reduce((total, entry) => total + durationHours(entry), 0);
    const employees = new Set(entries.map((entry) => entry.employee_id)).size;
    summary.innerHTML = [
      ["Registros", entries.length],
      ["Empleados", employees],
      ["Horas completadas", totalHours.toLocaleString("es-PR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })],
      ["Ponches abiertos", open]
    ].map(([label, value]) => `<article><span>${label}</span><strong>${value}</strong></article>`).join("");
    if (!entries.length) {
      body.innerHTML = '<tr><td colspan="6">No hay registros para los filtros seleccionados.</td></tr>';
      return;
    }
    body.innerHTML = entries.map((entry) => {
      const employee = employeeMap.get(entry.employee_id);
      const name = employee ? employeeDisplayName(employee) : "Empleado no disponible";
      const duration = entry.excluded_at ? "—" : entry.clock_out ? `${durationHours(entry).toLocaleString("es-PR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} h` : "En curso";
      const status = entry.excluded_at ? "EXCLUIDO — NO COMPUTA" : entry.clock_out ? "Completado" : "Activo";
      return `<tr><td><strong>${safeHtml(name)}</strong></td><td>${formatDate(entry.clock_in)}</td><td>${formatTime(entry.clock_in)}</td><td>${formatTime(entry.clock_out)}</td><td>${duration}</td><td><span class="attendance-status ${entry.excluded_at ? "is-excluded" : entry.clock_out ? "is-complete" : "is-open"}">${status}</span></td></tr>`;
    }).join("");
  };

  const load = async () => {
    const data = new FormData(form);
    const from = String(data.get("from") || "");
    const to = String(data.get("to") || "");
    if (from && to && from > to) { setMessage("La fecha inicial no puede ser posterior a la fecha final.", "error"); return; }
    setMessage("CONSULTANDO ASISTENCIA...");
    refreshButton.disabled = true;
    try {
      const entries = await fetchSupabaseAttendance({ from, to, employeeId: String(data.get("employeeId") || "") });
      render(entries);
      setMessage("ASISTENCIA ACTUALIZADA.", "success");
    } catch (error) {
      body.innerHTML = '<tr><td colspan="6">No se pudo cargar la asistencia.</td></tr>';
      setMessage(providerNeutralMessage(error, "No se pudo consultar la asistencia."), "error");
    } finally { refreshButton.disabled = false; }
  };
  form.addEventListener("submit", (event) => { event.preventDefault(); load(); });
  refreshButton.addEventListener("click", load);
  directory?.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-open-attendance]");
    if (!trigger) return;
    const employeeId = trigger.dataset.openAttendance;
    directorySection.hidden = true;
    if (createButton) createButton.hidden = true;
    module.hidden = false;
    employeeSelect.value = employeeId;
    module.querySelectorAll('[name="employeeId"]').forEach((select) => { if ([...select.options].some((option) => option.value === employeeId)) select.value = employeeId; });
    load();
    module.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  closeButton?.addEventListener("click", () => {
    module.hidden = true;
    directorySection.hidden = false;
    if (createButton) createButton.hidden = false;
    directorySection.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function setEmployeeCategorySelection(select, role = null) {
  const label = employeeModuleProfiles[role];
  select.value = label || "";
  select.options[0].textContent = role && !label
    ? "Conservar configuración actual" : "Seleccione una categoría";
}

const compensationScheduleLabels = { weekly: "Semanal", biweekly: "Bisemanal", semimonthly: "Quincenal", monthly: "Mensual", annual: "Anual" };
const compensationPayFrequencies = ["weekly", "biweekly", "semimonthly", "monthly"];
const compensationSalaryPeriods = ["weekly", "biweekly", "semimonthly", "monthly", "annual"];

function compensationOwnerId(employee) {
  return employee?.profile_id || employee?.authUserId || "";
}

function compensationDraft(input) {
  const hourlyStarted = Boolean(String(input.hourly || "").trim() || input.hourlySchedule || input.hourlyEffective);
  const salaryStarted = Boolean(String(input.salary || "").trim() || input.salarySchedule || input.salaryEffective);
  if (!input.required && !hourlyStarted && !salaryStarted) return { compensation: null };
  if (hourlyStarted && salaryStarted) return { error: "Completa solo una vigencia: por hora o sueldo fijo." };
  const salary = salaryStarted;
  const schedule = salary ? (input.salarySchedule || "") : (input.hourlySchedule || "");
  const effective = salary ? (input.salaryEffective || "") : (input.hourlyEffective || "");
  const allowed = salary ? compensationSalaryPeriods : compensationPayFrequencies;
  if (!allowed.includes(schedule)) return { error: salary ? "Selecciona la frecuencia o el período del sueldo fijo." : "Selecciona la frecuencia de pago." };
  if (!effective) return { error: "Indica la fecha de la nueva vigencia de compensación." };
  const hoursRaw = String(input.standardHours || "").trim();
  if (hoursRaw && (!/^\d+(\.\d{1,2})?$/.test(hoursRaw) || Number(hoursRaw) > 168)) {
    return { error: "Indica las horas semanales de referencia entre 0 y 168." };
  }
  const blank = { standard_hours_week: hoursRaw, overtime_eligible: "true", bonus_type: "", bonus_amount: "", bonus_percent: "", other_description: "", effective_from: effective };
  if (!salary) {
    const rate = Number(input.hourly);
    if (!(rate > 0) || !/^\d+(\.\d{1,2})?$/.test(String(input.hourly).trim())) return { error: "Indica una tarifa por hora mayor que cero, con hasta dos decimales." };
    return { compensation: { ...blank, compensation_type: "hourly", hourly_rate: String(input.hourly).trim(), salary_amount: "", salary_period: "", pay_frequency: schedule } };
  }
  const amount = Number(input.salary);
  if (!(amount > 0) || !/^\d+(\.\d{1,2})?$/.test(String(input.salary).trim())) return { error: "Indica un sueldo fijo mayor que cero, con hasta dos decimales." };
  return { compensation: { ...blank, compensation_type: "salary", hourly_rate: "", salary_amount: String(input.salary).trim(), salary_period: schedule, pay_frequency: schedule === "annual" ? "" : schedule } };
}

function compensationAdminText(error) {
  const detail = String(error?.message || "");
  if (/SELF_COMPENSATION_FORBIDDEN/i.test(detail)) return "No puede registrar su propia compensación.";
  if (/FORBIDDEN|42501/i.test(detail)) return "No tiene permiso para modificar la compensación.";
  if (/Ya existe una compensación/i.test(detail)) return "Ya existe una compensación para esa fecha. Elija otra fecha de vigencia.";
  if (/EFFECTIVE_FROM_REQUIRED/i.test(detail)) return "Indique la fecha de vigencia.";
  if (/INVALID_COMPENSATION_TYPE/i.test(detail)) return "Seleccione por hora o sueldo fijo, no ambas.";
  if (/INVALID_STANDARD_HOURS/i.test(detail)) return "Indique las horas semanales de referencia entre 0 y 168.";
  if (/EMPLOYEE_NOT_FOUND/i.test(detail)) return "Ese empleado no pertenece a este museo.";
  if (/COMPENSATION_HISTORY_IMMUTABLE/i.test(detail)) return "La compensación ya registrada no se modifica. Registre una vigencia nueva.";
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(detail)) return "No hubo conexión. Los datos que escribió siguen en el formulario.";
  return "No se pudo registrar la vigencia. Los datos que escribió siguen en el formulario.";
}

function bindEmployeeCompensation(scope) {
  const section = scope.querySelector("[data-compensation-section]");
  if (!section) return { load: async () => {} };
  const canRead = () => hasPermission("compensation.read");
  const canManage = () => hasPermission("compensation.manage");
  section.hidden = !canRead();
  const summary = scope.querySelector("[data-compensation-summary]");
  const editor = scope.querySelector("[data-compensation-editor]");
  const message = scope.querySelector("[data-compensation-message]");
  const saveButton = scope.querySelector("[data-compensation-save]");
  const form = editor?.closest("form") || scope.querySelector("form");
  const field = (name) => form?.elements?.[name] || scope.querySelector(`[name="${name}"]`);
  const labels = { unconfigured: "Pendiente de configurar", hourly: "Por hora", salary: "Sueldo fijo", commission: "Comisión", mixed: "Mixto", stipend: "Estipendio", other: "Otro" };
  const money = (value) => value === null || value === undefined || value === "" ? "—" : Number(value).toLocaleString("es-PR", { style: "currency", currency: "USD" });
  let actorId = "";
  let currentEmployee = null;
  let savingCompensation = false;
  const setMessage = (text, type = "") => {
    if (!message) return;
    message.textContent = text;
    message.className = `form-message ${type}`.trim();
  };
  const scheduleLabel = (code) => compensationScheduleLabels[code] || "";
  const render = (row) => {
    if (!summary) return;
    if (!row) { summary.innerHTML = '<p class="field-hint">Sin compensación vigente.</p>'; return; }
    const when = row.effective_from ? new Intl.DateTimeFormat("es-PR", { timeZone: "America/Puerto_Rico", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${row.effective_from}T16:00:00Z`)) : "—";
    const schedule = scheduleLabel(row.compensation_type === "hourly" ? (row.pay_frequency || row.salary_period) : (row.salary_period || row.pay_frequency));
    const lines = [`<p><strong>Tipo de compensación:</strong> ${safeHtml(labels[row.compensation_type] || "Compensación registrada")}</p>`];
    if (row.compensation_type === "hourly") lines.push(`<p><strong>Tarifa por hora:</strong> ${safeHtml(money(row.hourly_rate))}</p>`);
    else lines.push(`<p><strong>Sueldo fijo:</strong> ${safeHtml(money(row.salary_amount))}</p>`);
    if (schedule) lines.push(`<p><strong>${row.compensation_type === "salary" ? "Frecuencia / período" : "Frecuencia de pago"}:</strong> ${safeHtml(schedule)}</p>`);
    const referenceHours = row.standard_hours_week === null || row.standard_hours_week === undefined || row.standard_hours_week === "" ? null : Number(row.standard_hours_week);
    lines.push(`<p><strong>Horas semanales de referencia:</strong> ${referenceHours === null ? "—" : safeHtml(String(referenceHours))}</p>`);
    if (row.compensation_type === "hourly" && row.hourly_rate !== null && row.hourly_rate !== undefined && row.hourly_rate !== "") {
      const weekly = referenceHours === null ? 40 : referenceHours;
      const equivalent = Math.round(Number(row.hourly_rate) * weekly * 52 / 12 * 100) / 100;
      lines.push(`<p><strong>Equivalente mensual informativo:</strong> ${safeHtml(money(equivalent))}</p>`);
    }
    lines.push(`<p><strong>Vigente desde:</strong> ${safeHtml(when)}</p>`);
    if (field("standardHoursWeek") && document.activeElement !== field("standardHoursWeek")) {
      field("standardHoursWeek").value = referenceHours === null ? "" : String(referenceHours);
    }
    summary.innerHTML = lines.join("");
  };
  const fillSchedule = (name, choices) => {
    const select = field(name);
    if (!select) return;
    const previous = select.value || "";
    select.innerHTML = `<option value="">Seleccione...</option>${choices.map((code) => `<option value="${code}">${compensationScheduleLabels[code]}</option>`).join("")}`;
    select.value = choices.includes(previous) ? previous : "";
  };
  const syncSchedule = () => {
    fillSchedule("compensationSchedule", compensationPayFrequencies);
    fillSchedule("compensationSalarySchedule", compensationSalaryPeriods);
  };
  const resetEditor = () => {
    ["hourlyRate", "salaryAmount", "compensationEffectiveFrom", "compensationSalaryEffectiveFrom"].forEach((name) => { if (field(name)) field(name).value = ""; });
    syncSchedule();
  };
  const prepare = (employee) => {
    if (!editor) return;
    const ownerId = compensationOwnerId(employee);
    editor.hidden = !canManage() || Boolean(ownerId && actorId && ownerId === actorId);
    resetEditor();
  };
  const readInput = (required) => compensationDraft({
    required,
    hourly: field("hourlyRate")?.value,
    standardHours: field("standardHoursWeek")?.value,
    hourlySchedule: field("compensationSchedule")?.value,
    hourlyEffective: field("compensationEffectiveFrom")?.value,
    salary: field("salaryAmount")?.value,
    salarySchedule: field("compensationSalarySchedule")?.value,
    salaryEffective: field("compensationSalaryEffectiveFrom")?.value
  });
  syncSchedule();
  saveButton?.addEventListener("click", async () => {
    if (savingCompensation || section.dataset.compensationBusy === "1" || !currentEmployee || !editor || editor.hidden || !canManage()) return;
    const draft = readInput(true);
    if (draft.error) { setMessage(draft.error, "error"); return; }
    savingCompensation = true;
    section.dataset.compensationBusy = "1";
    saveButton.disabled = true;
    try {
      await saveEmployeeCompensation(currentEmployee.id, draft.compensation);
      resetEditor();
      setMessage("Nueva vigencia registrada. La anterior permanece guardada.", "success");
      try {
        render(await fetchEmployeeCompensation(currentEmployee.id));
      } catch (error) {
        console.error("Compensación:", error);
        setMessage("La vigencia quedó registrada. Vuelva a abrir el expediente para verla.", "success");
      }
    } catch (error) {
      setMessage(compensationAdminText(error), "error");
    } finally {
      savingCompensation = false;
      delete section.dataset.compensationBusy;
      saveButton.disabled = false;
    }
  });
  return {
    readInput: () => savingCompensation || section.dataset.compensationBusy === "1"
      ? { error: "Espere a que termine el registro de la compensación." }
      : readInput(false),
    async load(employee) {
      currentEmployee = employee;
      if (!canRead() || !employee?.id) {
        section.hidden = true;
        return;
      }
      section.hidden = false;
      try {
        if (!actorId) actorId = (await fetchSupabaseProfile())?.id || "";
        render(await fetchEmployeeCompensation(employee.id));
        prepare(employee);
      } catch (error) {
        console.error("Compensación:", error);
        if (summary) summary.innerHTML = '<p class="field-hint">No se pudo consultar la compensación.</p>';
        setMessage("No se pudo consultar la compensación de este empleado.", "error");
      }
    }
  };
}

function bindHumanResourcesModule() {
  const module = document.querySelector("[data-hr-module]");
  if (!module) return;

  const directory = module.querySelector("[data-employee-directory]");
  const form = module.querySelector("[data-employee-form]");
  const createButton = module.querySelector("[data-employee-create]");
  const submitButton = module.querySelector("[data-employee-submit]");
  const cancelButton = module.querySelector("[data-employee-cancel]");
  const closeButton = module.querySelector("[data-employee-close]");
  const message = module.querySelector("[data-employee-message]");
  const photoInput = module.querySelector("[data-employee-photo-picker]");
  const photoTrigger = module.querySelector("[data-employee-photo-trigger]");
  const photoStatus = module.querySelector("[data-employee-photo-status]");
  let selectedPhoto = "";
  let supabaseProfile = null;
  const canManageCompensation = () => hasPermission("compensation.manage");
  const compensationPanel = bindEmployeeCompensation(module);
  module.querySelector("[data-emergency-section]").hidden = !hasPermission("emergency_contact.read");


  const loadCompensation = (employee) => compensationPanel.load(employee);

  const setMessage = (text, type = "") => {
    if (!message) return;
    message.textContent = text;
    message.className = `form-message ${type}`.trim();
  };

  const renderPhoto = (employee) => {
    if (employee.foto) {
      return `<img class="employee-row-photo" src="${employee.foto}" alt="Foto de ${safeHtml(employeeDisplayName(employee))}">`;
    }
    return `<span class="employee-avatar">${safeHtml(employeeInitials(employee))}</span>`;
  };

  const renderDirectory = () => {
    const records = getEmployeeRecords();
    if (!records.length) {
      directory.innerHTML = '<p class="empty-state">No hay empleados registrados.</p>';
      return;
    }
    directory.innerHTML = records.map((employee) => {
      const isInactive = employee.estado === "Inactivo";
      const profileLink = canManageEmployees()
        ? `<a href="perfil-empleado.html?empleado=${encodeURIComponent(employee.id)}">Ver Perfil</a>`
        : "";
      const attendanceAction = hasPermission("time.read.all") ? `<button type="button" data-open-attendance="${employee.id}">Registro de asistencia</button>` : "";
      const adminActions = canManageEmployees()
        ? `
          <button type="button" data-employee-edit="${employee.id}">Editar</button>
          <button type="button" data-employee-reset="${employee.id}" hidden aria-hidden="true">Restablecer contraseña</button>
          <button type="button" data-employee-toggle="${employee.id}">${isInactive ? "Activar" : "Desactivar"}</button>
        `
        : "";

      return `
        <article class="employee-row${isInactive ? " is-inactive" : ""}">
          ${renderPhoto(employee)}
          <span class="employee-info">
            <strong>${safeHtml(employeeDisplayName(employee))}</strong>
            <span>${safeHtml(employee.posicion)} · ${safeHtml(employee.departamento || "Sin departamento")} · ${safeHtml(employee.estado || "Activo")}</span>
          </span>
          <span class="employee-actions">
            ${profileLink}
            ${attendanceAction}
            ${adminActions}
          </span>
        </article>
      `;
    }).join("");
  };

  const syncDirectoryFromSupabase = async () => {
    const session = getSupabaseSession();
    if (!session?.access_token) {
      setMessage("DIRECTORIO EN MODO LOCAL. ENTRE A SU CUENTA PARA SINCRONIZAR.");
      return;
    }

    try {
      setMessage("SINCRONIZANDO DIRECTORIO DE EMPLEADOS...");
      supabaseProfile = await fetchSupabaseProfile();
      const records = await fetchSupabaseEmployees();
      saveEmployeeRecords(records);
      renderDirectory();
      setMessage(records.length
        ? "DIRECTORIO SINCRONIZADO."
        : "DIRECTORIO CONECTADO. AÚN NO HAY EMPLEADOS REGISTRADOS.", "success");
    } catch (error) {
      if (museoEnvironmentName === "production") {
        saveEmployeeRecords([]);
        renderDirectory();
      }
      const suffix = museoEnvironmentName === "staging" ? " Se muestran datos DEMO de Staging." : " No se muestran datos locales.";
      setMessage(`NO SE PUDO SINCRONIZAR: ${providerNeutralMessage(error, "Error del servicio de empleados.")}.${suffix}`, "error");
    }
  };

  let formServerLevel = null;
  let formPhotoReference = "";
  let employeeSaving = false;
  let photoReading = false;
  let photoReadError = false;
  const resetForm = () => {
    form.reset();
    form.elements.id.value = "";
    formServerLevel = { role: null, conflicting: false };
    setEmployeeCategorySelection(form.elements.acceso);
    formPhotoReference = "";
    photoReadError = false;
    form.elements.acceso.disabled = !hasPermission("roles.assign");
    if (submitButton) submitButton.disabled = false;
    selectedPhoto = "";
    if (photoInput) photoInput.value = "";
    if (photoStatus) photoStatus.textContent = "Ninguna fotografía seleccionada.";
    if (submitButton) submitButton.textContent = "Crear Empleado";
    if (cancelButton) cancelButton.hidden = true;
  };

  const showForm = () => {
    form.hidden = false;
    if (createButton) {
      createButton.hidden = true;
      createButton.setAttribute("aria-expanded", "true");
    }
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const hideForm = () => {
    form.hidden = true;
    if (createButton) {
      createButton.hidden = !canManageEmployees();
      createButton.setAttribute("aria-expanded", "false");
    }
  };

  const loadForm = async (employee) => {
    showForm();
    Object.entries(employee).forEach(([key, value]) => {
      const field = form.elements[key];
      if (field && key !== "foto") field.value = value || "";
    });
    form.elements.id.value = employee.id;
    formServerLevel = null;
    formPhotoReference = employee.photoReference || "";
    form.elements.acceso.disabled = true;
    if (submitButton) submitButton.disabled = true;
    try {
      const level = await fetchSupabaseEmployeeLevel(employee.id);
      if (form.elements.id.value !== employee.id) return;
      formServerLevel = level;
      setEmployeeCategorySelection(form.elements.acceso, level.role);
      const levelHint = form.querySelector("[data-employee-level-state]");
      if (levelHint) levelHint.textContent = level.source === "saved_employee_level"
        ? "Nivel solicitado para una futura invitación. Sin permiso efectivo: no hay perfil vinculado."
        : "Categoría verificada en el servidor. Define módulos y permisos específicos; conserva el rol técnico de la cuenta.";
      form.elements.acceso.disabled = !hasPermission("roles.assign");
      if (submitButton) submitButton.disabled = false;
    } catch (error) { setMessage(`No se pudo verificar el nivel del servidor${error.status ? ` (HTTP ${error.status})` : ""}: ${error.message}. Vuelva a abrir el empleado.`, "error"); return; }
    selectedPhoto = employee.foto || "";
    if (photoStatus) photoStatus.textContent = selectedPhoto ? "Fotografía existente cargada." : "Ninguna fotografía seleccionada.";
    if (submitButton) submitButton.textContent = "Actualizar Empleado";
    if (cancelButton) cancelButton.hidden = false;
    await loadCompensation(employee).catch(() => setMessage("No se pudo cargar la compensación del empleado.", "error"));
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  form.hidden = true;
  if (createButton) createButton.hidden = !canManageEmployees();

  createButton?.addEventListener("click", () => {
    resetForm();
    setMessage("");
    showForm();
  });

  photoTrigger?.addEventListener("click", () => {
    photoInput?.click();
  });

  if (photoInput) {
    photoInput.addEventListener("change", () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        setMessage("Seleccione un archivo de imagen válido.", "error");
        photoInput.value = "";
        return;
      }
      photoReading = true;
      photoReadError = false;
      const reader = new FileReader();
      reader.addEventListener("error", () => {
        photoReading = false;
        photoReadError = true;
        setMessage("No se pudo leer la fotografía. Vuelva a seleccionarla.", "error");
      });
      reader.addEventListener("load", () => {
        photoReading = false;
        selectedPhoto = reader.result;
        if (photoStatus) photoStatus.textContent = `Fotografía seleccionada: ${file.name}`;
        setMessage("Fotografía lista para guardar con el empleado.");
      });
      reader.readAsDataURL(file);
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (employeeSaving) return;
    if (photoReading || photoReadError) {
      setMessage("Espere a que termine la lectura o vuelva a seleccionar la fotografía.", "error");
      return;
    }
    if (!canManageEmployees()) {
      setMessage("Su rol no tiene permiso para crear o editar empleados.", "error");
      return;
    }

    const data = new FormData(form);
    const id = data.get("id") || buildEmployeeId(data.get("nombre"), data.get("apellidos"));
    const existing = getEmployeeRecords().find((employee) => employee.id === id);
    const employee = {
      id,
      avatar: existing?.avatar || employeeInitials({ nombre: data.get("nombre"), apellidos: data.get("apellidos") }),
      nombre: data.get("nombre").trim(),
      apellidos: data.get("apellidos").trim(),
      nombreCompleto: `${data.get("nombre").trim()} ${data.get("apellidos").trim()}`,
      foto: selectedPhoto || existing?.foto || "",
      posicion: data.get("posicion").trim(),
      departamento: data.get("departamento").trim(),
      correo: data.get("correo").trim(),
      telefono: data.get("telefono").trim(),
      direccion: data.get("direccion").trim(),
      fechaContratacion: data.get("fechaContratacion"),
      horario: data.get("horario").trim(),
      educacion: data.get("educacion"),
      condicion: data.get("condicion").trim(),
      acceso: data.get("acceso") || formServerLevel?.role,
      photoReference: formPhotoReference,
      estado: data.get("estado"),
      notificaciones: data.get("notificaciones").trim()
    };

    if (!employee.nombre || !employee.apellidos || !employee.posicion || !employee.departamento) {
      setMessage("Complete los campos obligatorios antes de crear el empleado.", "error");
      return;
    }

    const records = getEmployeeRecords();
    const nextRecords = existing
      ? records.map((item) => item.id === id ? employee : item)
      : [...records, employee];

    const session = getSupabaseSession();
    if (session?.access_token) {
      employeeSaving = true;
      if (submitButton) submitButton.disabled = true;
      try {
        if (!supabaseProfile) supabaseProfile = await fetchSupabaseProfile();
        if (!supabaseProfile?.museum_id) throw new Error("No se encontró el museo asociado al perfil.");
        if (!formServerLevel) throw new Error("Nivel del servidor pendiente de verificar.");
        const requestedLevel = employeeAccessCode(employee.acceso);
        const needsLevelChange = requestedLevel !== formServerLevel.role || (!!data.get("acceso") && formServerLevel.conflicting);
        if (needsLevelChange && !requestedLevel) throw new Error("Seleccione un nivel válido para cambiar el nivel existente.");
        if (needsLevelChange && !hasPermission("roles.assign")) throw new Error("No tiene permiso para cambiar el nivel.");
        const savedEmployee = await saveSupabaseEmployee(employee, supabaseProfile.museum_id, id);
        const savedEmployeeId = savedEmployee[0]?.id || id;
        formPhotoReference = employee.photoReference || "";
        form.elements.id.value = savedEmployeeId;
        if (needsLevelChange) {
          const assigned = await assignSupabaseEmployeeLevel(savedEmployeeId, requestedLevel, formServerLevel.role);
          if (!assigned.assigned || assigned.role !== requestedLevel) throw new Error("No se confirmó el cambio de nivel.");
          formServerLevel = { role: assigned.role, conflicting: false };
        }
        const editor = module.querySelector("[data-compensation-editor]");
        if (canManageCompensation() && editor && !editor.hidden) {
          const draft = compensationPanel.readInput();
          if (draft.error) throw new Error(draft.error);
          if (draft.compensation) {
            try {
              await saveEmployeeCompensation(savedEmployeeId, draft.compensation);
            } catch (error) {
              throw new Error(compensationAdminText(error));
            }
          }
        }

        const syncedRecords = await fetchSupabaseEmployees();
        saveEmployeeRecords(syncedRecords);
        renderDirectory();
        resetForm();
        hideForm();
        setMessage(existing ? "EMPLEADO ACTUALIZADO." : "EMPLEADO CREADO Y AGREGADO AL DIRECTORIO.", "success");
        return;
      } catch (error) {
        if (error.savedEmployeeId) form.elements.id.value = error.savedEmployeeId;
        formPhotoReference = employee.photoReference || "";
        setMessage(`${providerNeutralMessage(error, "No se pudo guardar el empleado.")} El guardado no se completó; algunos datos pueden haberse guardado. No se guardó una copia local.`, "error");
        return;
      } finally {
        employeeSaving = false;
        if (submitButton) submitButton.disabled = false;
      }
    }

    setMessage("ENTRE A SU CUENTA ANTES DE CREAR O EDITAR EMPLEADOS. NO SE GUARDO UNA COPIA LOCAL.", "error");
  });

  directory.addEventListener("click", async (event) => {
    const editButton = event.target.closest("[data-employee-edit]");
    const resetButton = event.target.closest("[data-employee-reset]");
    const toggleButton = event.target.closest("[data-employee-toggle]");
    const records = getEmployeeRecords();

    if (editButton) {
      const employee = records.find((item) => item.id === editButton.dataset.employeeEdit);
      if (employee) await loadForm(employee);
    }

    if (resetButton) {
      const employee = records.find((item) => item.id === resetButton.dataset.employeeReset);
      if (!employee) return;
      setMessage("EL RESTABLECIMIENTO DE CONTRASEÑA DEBE HACERSE DESDE EL SERVICIO SEGURO DE IDENTIDAD.", "error");
    }

    if (toggleButton) {
      const employee = records.find((item) => item.id === toggleButton.dataset.employeeToggle);
      if (!employee) return;
      const estado = employee.estado === "Inactivo" ? "Activo" : "Inactivo";
      const session = getSupabaseSession();
      if (!session?.access_token || employee.source !== "supabase") {
        setMessage("ENTRE A SU CUENTA ANTES DE ACTIVAR O DESACTIVAR EMPLEADOS.", "error");
        return;
      }
      try {
        await updateSupabaseEmployeeStatus(employee.id, estado);

      } catch (error) {
        setMessage(providerNeutralMessage(error, "No se pudo actualizar el empleado."), "error");
        return;
      }
      saveEmployeeRecords(records.map((item) => item.id === employee.id ? { ...item, estado } : item));
      renderDirectory();
      setMessage(`Empleado ${estado.toLowerCase()} correctamente.`, "success");
    }

  });

  cancelButton?.addEventListener("click", () => {
    resetForm();
    hideForm();
    setMessage("");
  });

  closeButton?.addEventListener("click", () => {
    resetForm();
    hideForm();
    setMessage("");
  });

  renderDirectory();
  syncDirectoryFromSupabase();
  bindHrAttendanceView();
  bindAssignedShiftAdmin();
}

function populateSystemDataSelects() {
  document.querySelectorAll("[data-employee-select]").forEach((select) => {
    const filter = select.dataset.employeeFilter;
    const employees = getEmployeeRecords().filter((employee) => {
      if (employee.estado === "Inactivo") return false;
      if (!filter) return true;
      return employee.posicion === filter || employee.departamento === filter;
    });
    const options = employees.map((employee) => {
      const name = employeeDisplayName(employee);
      return `<option value="${safeHtml(select.dataset.employeeValue === "id" ? employee.id : name)}">${safeHtml(name)}</option>`;
    }).join("");
    select.innerHTML = `<option value="">Seleccione un empleado...</option>${options}`;
  });

  document.querySelectorAll("[data-area-select]").forEach((select) => {
    const options = officialMuseumAreas.map((area) => `<option value="${safeHtml(area)}">${safeHtml(area)}</option>`).join("");
    select.innerHTML = `<option value="">Seleccione un área...</option>${options}`;
  });
}

function bindNotificationsModule() {
  const module = document.querySelector("[data-notifications-module]");
  if (!module) return;

  const list = module.querySelector("[data-notifications-list]");
  const message = module.querySelector("[data-notifications-message]");
  const canEdit = hasPermission("notifications.manage");
  let preferences = {};
  const notificationTypes = [
    { key: "temperatura", label: "Temp./Humedad", source: "Sensores ambientales" },
    { key: "movimiento", label: "Movimiento", source: "Sensores de movimiento" },
    { key: "ponche", label: "Ponche", source: "Sistema de ponche electrónico" },
    { key: "seguridad", label: "Seguridad", source: "Sistema de seguridad" },
    { key: "actividades", label: "Actividades", source: "Banco de información del museo" }
  ];

  const setMessage = (text, type = "") => {
    if (!message) return;
    message.textContent = text;
    message.className = `form-message ${type}`.trim();
  };

  const employeePreferences = (preferences, employeeId) => {
    return preferences[employeeId] || {
      temperatura: true,
      movimiento: true,
      ponche: true,
      seguridad: true,
      actividades: true
    };
  };

  const renderToggle = (employee, type, enabled) => `
    <label class="switch-control" title="${safeHtml(type.source)}">
      <input type="checkbox" data-notification-toggle data-employee-id="${safeHtml(employee.id)}" data-notification-type="${safeHtml(type.key)}"${enabled ? " checked" : ""}${canEdit ? "" : " disabled"}>
      <span class="notification-status ${enabled ? "is-on" : "is-off"}" aria-label="${enabled ? "Activo" : "Inactivo"}"></span>
    </label>
  `;

  const validNotificationRecipients = () => getEmployeeRecords().filter((employee) =>
    employee.source === "supabase" && employee.estado !== "Inactivo"
  );

  const render = () => {
    const employees = validNotificationRecipients();
    list.innerHTML = employees.length ? employees.map((employee) => {
      const prefs = employeePreferences(preferences, employee.id);
      return `
        <tr>
          <td>
            <strong>${safeHtml(employeeDisplayName(employee))}</strong>
            <span class="table-subtext">${safeHtml(employee.posicion || "Empleado")} · ${safeHtml(employee.departamento || "Sin departamento")}</span>
          </td>
          <td>${safeHtml(employee.acceso || "Empleado")}</td>
          ${notificationTypes.map((type) => `<td>${renderToggle(employee, type, Boolean(prefs[type.key]))}</td>`).join("")}
        </tr>
      `;
    }).join("") : `<tr><td colspan="7">No hay empleados activos de Supabase disponibles para configurar.</td></tr>`;

    setMessage(canEdit
      ? "Preferencias cargadas desde Supabase y listas para futuras integraciones."
      : "Su rol permite consultar estas configuraciones, pero no modificarlas."
    , "success");
  };

  module.addEventListener("change", async (event) => {
    const toggle = event.target.closest("[data-notification-toggle]");
    if (!toggle || !canEdit) return;

    const employeeId = toggle.dataset.employeeId;
    const type = toggle.dataset.notificationType;
    const employee = validNotificationRecipients().find((record) => record.id === employeeId);
    const notificationType = notificationTypes.find((record) => record.key === type);
    if (!employee || !notificationType) {
      toggle.checked = Boolean(employeePreferences(preferences, employeeId)[type]);
      setMessage("Solo se pueden guardar preferencias para empleados activos sincronizados desde Supabase.", "error");
      return;
    }
    preferences[employeeId] = employeePreferences(preferences, employeeId);
    preferences[employeeId][type] = toggle.checked;
    try {
      await saveSystemCollection("notificaciones", "preferences", preferences);
    } catch (error) {
      setMessage(`No se pudo guardar en Supabase: ${error.message}`, "error");
      return;
    }

    const label = toggle.closest(".switch-control")?.querySelector(".notification-status");
    if (label) {
      label.classList.toggle("is-on", toggle.checked);
      label.classList.toggle("is-off", !toggle.checked);
      label.setAttribute("aria-label", toggle.checked ? "Activo" : "Inactivo");
    }
    setMessage("Preferencia de notificación actualizada en Supabase.", "success");
  });

  const loadPreferences = async () => {
    try {
      preferences = await fetchSystemCollection("notificaciones", "preferences", {});
    } catch (error) {
      setMessage(`No se pudo cargar Notificaciones desde Supabase: ${error.message}`, "error");
    }
    render();
  };

  loadPreferences();
}

function commitFinanceCellAmount(raw, badInput) {
  if (badInput) return { ok: false };
  const text = String(raw ?? "").trim();
  if (!text) return { ok: true, amount: 0 };
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return { ok: false };
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount < 0) return { ok: false };
  return { ok: true, amount };
}

function payrollActualTotal(payload) {
  const amount = (payload?.employees || []).reduce((sum, person) => sum + Number(person.actual_amount || 0), 0);
  return Math.round(amount * 100) / 100;
}

function renderFinanceGlobal(real) {
  if (!real) return `<p class="form-message">No se pudo determinar el período fiscal vigente.</p>`;
  const money = (value) => Number(value || 0).toLocaleString("es-PR", { style: "currency", currency: "USD" });
  return `
    <p class="page-kicker">Global</p>
    <h3>${real.label}</h3>
    <div class="table-wrap">
      <table class="data-table finance-table">
        <thead>
          <tr><th>Global</th><th>Valor</th></tr>
        </thead>
        <tbody>
          <tr><td>Total de ingresos registrados</td><td>${money(real.income)}</td></tr>
          <tr><td>Total de gastos registrados</td><td>${money(real.expense)}</td></tr>
          <tr><td><strong>Balance neto</strong></td><td><strong>${money(real.net)}</strong></td></tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderFinanceNetRegion(data, real) {
  const money = (value) => Number(value || 0).toLocaleString("es-PR", { style: "currency", currency: "USD" });
  return `
    <p class="page-kicker">Resumen</p>
    <h3>Balance Neto</h3>
    <div class="table-wrap">
      <table class="data-table finance-table">
        <thead>
          <tr><th>Resumen</th><th>Valor</th></tr>
        </thead>
        <tbody>
          <tr><td>Total de Ingresos</td><td>${money(data.income)}</td></tr>
          <tr><td>Total de Gastos</td><td>${money(data.expense)}</td></tr>
          <tr><td><strong>Balance Neto</strong></td><td><strong>${money(data.net)}</strong></td></tr>
          ${real ? `
            <tr><td>Total Ingresos Real${real.label ? ` · ${real.label}` : ""}</td><td>${money(real.income)}</td></tr>
            <tr><td>Total Gastos Real${real.label ? ` · ${real.label}` : ""}</td><td>${money(real.expense)}</td></tr>
            <tr><td><strong>Balance Neto Real${real.label ? ` · ${real.label}` : ""}</strong></td><td><strong>${money(real.net)}</strong></td></tr>
          ` : ""}
        </tbody>
      </table>
    </div>
  `;
}

// GOV-FIN-REPORTS-001. Controlled production activation authorized by Direction, 2026-12-14, MMDPR only.
const financeReportProductionMuseums = Object.freeze(["a1f597f7-44a2-44b2-9214-93364c2a12ff"]);
function financeReportsActiveFor(museumId) {
  if (typeof financeReportsMount !== "function") return false;
  if (museoEnvironment.name === "staging") return true;
  return museoEnvironment.name === "production" && financeReportProductionMuseums.includes(museumId);
}

function bindFinanceModule() {
  const module = document.querySelector("[data-finance-module]");
  const gate = document.querySelector("[data-finance-gate]");
  if (!module || !gate) return;
  if (module.dataset.financeBackend === "instituva-budget-preview") return bindFinanceBudgetPreview();
  const canWrite = () => hasPermission("finance.write");
  const canExport = () => hasPermission("finance.export");
  // MEM-10: off by default, exact staging host only. Never use URL/session flags.
  let closeMembershipFinance = null;
  const mountMembershipFinance = async () => {
    closeMembershipFinance?.();
    closeMembershipFinance = null;
    if (museoEnvironment.name !== "staging" || museoEnvironment.membershipFinanceOperatorEnabled !== true ||
        window.location.hostname !== "demo.instituva.com" || supabaseUrl !== "https://lonpdmxdvbxuagqxztig.supabase.co") return;
    const actor = getSupabaseSession()?.user?.id;
    const museum = currentProfile?.museum_id;
    const version = financeLoadVersion;
    const active = profile => Boolean(profile && ["active","activo"].includes(String(profile.status)) && profile.role !== "instituva_support");
    const access = () => Boolean(actor && museum && version === financeLoadVersion &&
      getSupabaseSession()?.user?.id === actor && currentProfile?.museum_id === museum && active(currentProfile) &&
      !document.hidden && !module.hidden && isSensitiveModuleUnlocked("finance") &&
      hasPermission("finance.read") && hasPermission("finance.write"));
    if (!access()) return;
    try {
      const {attachFinanceOperator} = await import("./services/membership-finance-operator.mjs");
      if (!access()) return;
      const parent = module.querySelector("[data-finance-loaded]");
      if (!parent || parent.hidden) return;
      const root = document.createElement("section");
      root.className = "card panel";
      parent.appendChild(root);
      closeMembershipFinance = attachFinanceOperator({root,container:module,enabled:true,host:window.location.hostname,baseUrl:supabaseUrl,access,
        headers: async () => {
          if (!access()) throw Error("Acceso financiero no autorizado.");
          await refreshCurrentPermissions();
          const profile = await fetchSupabaseProfile();
          if (!access() || !active(profile) || profile.museum_id !== museum) throw Error("Acceso financiero no autorizado.");
          return supabaseAuthHeaders();
        }});
    } catch {
      closeMembershipFinance?.();
      closeMembershipFinance = null;
      // Optional candidate must never block the existing Finance module.
    }
  };
  // GOV-FIN-REPORTS-001: staging preview, or the production museum explicitly authorized above.
  let reportCenterEnabled = financeReportsActiveFor(null);
  let reportMovements = [];
  let reportMuseumName = "";

  const loginForm = document.querySelector("[data-finance-login]");
  const loginMessage = document.querySelector("[data-finance-login-message]");
  const loginFallback = document.querySelector("[data-finance-login-fallback]");
  const summary = document.querySelector("[data-finance-summary]");
  const panel = document.querySelector("[data-finance-panel]");
  const syncStatuses = document.querySelectorAll("[data-finance-sync-status]");
  const tabs = document.querySelectorAll("[data-finance-tab]");
  document.querySelector('[data-finance-tab="otros"]')?.remove();

  gate.hidden = false;
  gate.style.display = "";
  module.hidden = true;
  module.style.display = "none";
  if (summary) summary.innerHTML = "";
  if (panel) panel.innerHTML = "";


  let budgetReady = false;
  let financeCoreReady = false;
  let financeBudgetPromise = null;
  let financeLoadVersion = 0;
  let financeBudgetError = "";
  let financeCoreMovements = [];
  const independentTab = () => ["facturas", "cheques", "nomina", "asistencia"].includes(activeTab);
  let activeTab = "resumen";
  let currentUser = "";
  let currentProfile = null;
  let financeYear = null;
  let fiscalYearStartMonth = null;
  let financeMonths = [];
  let rows = [];
  let realMovements = {
    income: 0,
    expense: 0,
    net: 0,
    amount() { return 0; },
    monthIncome() { return 0; },
    monthExpense() { return 0; }
  };
  let payrollRealMonths = Array(12).fill(null);
  let payrollRequested = false;
  let payrollLoading = false;
  let payrollLoadError = "";
  let unbudgetedExpenseRows = [];
  let auditEntries = [];
  const quickBooksCategories = [
    "Boletería",
    "Renta de Espacios",
    "Membresías",
    "Gift Shop",
    "Donaciones",
    "Actividades Especiales",
    "Otros Ingresos"
  ];
  const quickBooksExpenseCategories = [
    "Nómina",
    "Mantenimiento",
    "Servicios Profesionales",
    "Mercadeo",
    "Utilidades",
    "Seguridad",
    "Limpieza",
    "Materiales",
    "Otros Gastos"
  ];
  const money = (value) => Number(value || 0).toLocaleString("es-PR", { style: "currency", currency: "USD" });
  const syncTime = () => presentClock(new Date());
  const setSyncStatus = (state, title, detail) => {
    syncStatuses.forEach((status) => {
      const wideClass = status.classList.contains("finance-sync-status-wide") ? " finance-sync-status-wide" : "";
      status.className = `finance-sync-status${wideClass} is-${state}`;
      const titleNode = status.querySelector("[data-finance-sync-title]");
      const detailNode = status.querySelector("[data-finance-sync-detail]");
      if (titleNode) titleNode.textContent = title;
      if (detailNode) detailNode.textContent = detail;
    });
  };
  const audit = () => auditEntries;
  const saveAudit = (entries) => {
    auditEntries = entries.slice(-250);
  };
  const rowsFromFinanceRecords = records => financeRowsFromRecords(records, defaultFinanceRows, financeMonths);
  const loadAudit = async () => {
    const entries = await supabasePost("/rest/v1/rpc/finance_audit_history", {p_year:financeYear});
    auditEntries = entries.slice().reverse().map(entry => ({
      usuario:entry.user_name,fecha:new Date(entry.created_at).toLocaleDateString("es-PR"),
      hora:presentClock(entry.created_at),concepto:entry.concept,
      mes:entry.month,anterior:entry.old_amount,nuevo:entry.new_amount
    }));
  };

  const verifyFinanceProfile = async () => {
    setSyncStatus("checking", "Verificando Supabase", "Confirmando sesión y permisos.");
    const session = getSupabaseSession();
    if (!session?.access_token) {
      setSyncStatus("error", "Sin conexión a Supabase", "Entre por Mi cuenta para cargar Finanzas.");
      throw new Error("No hay sesión activa de Supabase.");
    }
    currentProfile = await fetchSupabaseProfile();
    if (!currentProfile?.museum_id || !hasPermission("finance.read")) {
      setSyncStatus("error", "Acceso no autorizado", "Su usuario no tiene permisos financieros.");
      throw new Error("Su cuenta no tiene permiso para administrar Finanzas.");
    }
    reportCenterEnabled = financeReportsActiveFor(currentProfile.museum_id);
  };

  const isMMPRAccountingMuseum = museum => (museoEnvironment.name === "staging" && museum === "00000000-0000-0000-0000-000000000001") ||
    (museoEnvironment.name === "production" && museum === "a1f597f7-44a2-44b2-9214-93364c2a12ff");
  const financeReadContext = () => {
    const version = financeLoadVersion;
    const museum = currentProfile?.museum_id;
    const actor = getSupabaseSession()?.user?.id;
    const valid = () => version === financeLoadVersion && Boolean(museum && actor &&
      currentProfile?.museum_id === museum && getSupabaseSession()?.user?.id === actor &&
      isSensitiveModuleUnlocked("finance") && hasPermission("finance.read") && !module.hidden);
    const ensure = () => { if (!valid()) throw Error("Sesión financiera no autorizada."); };
    return {museum,valid,ensure};
  };

  const loadFinanceBudgetRecords = async (context, year, monthName = null) => {
    const records = [];
    if(monthName!==null&&!financeMonths.includes(monthName))throw Error("Mes presupuestario no reconocido.");
    const monthFilter=monthName===null?"":"&month=eq."+encodeURIComponent(monthName);
    let pageSize = 64;
    let cursor = "";
    for (;;) {
      context.ensure();
      let page;
      try {
        page = await supabaseGet(`/rest/v1/finance_records?select=id,month,year,amount,budget_line_id,finance_budget_lines(record_type,category,name,sort_order,counts_in_operating_balance)&museum_id=eq.${encodeURIComponent(context.museum)}&year=eq.${year}${monthFilter}&order=id.asc&limit=${pageSize}${cursor}`);
      } catch (error) {
        if (pageSize <= 8 || !/statement timeout/i.test(error.message || "")) throw error;
        pageSize /= 2;
        continue;
      }
      context.ensure();
      if (!Array.isArray(page)) throw Error("Respuesta presupuestaria inválida.");
      records.push(...page.map((record) => {
        if(monthName!==null&&(record.month!==monthName||Number(record.year)!==Number(year)))throw Error("La fuente devolvió un período presupuestario distinto.");
        const line = record.finance_budget_lines;
        if (!line || !line.name || !line.category || !line.record_type || typeof line.counts_in_operating_balance !== "boolean") throw Error("Hay una celda presupuestaria sin renglón canónico.");
        return {id:record.id,month:record.month,year:record.year,amount:record.amount,budget_line_id:record.budget_line_id,record_type:line.record_type,category:line.category,concept:line.name,sort_order:line.sort_order,counts_in_operating_balance:line.counts_in_operating_balance};
      }));
      if (page.length < pageSize) break;
      const next = "&id=gt." + encodeURIComponent(page[page.length - 1].id);
      if (!page[page.length-1].id || next===cursor) throw Error("Paginación presupuestaria incompleta.");
      cursor = next;
    }
    context.ensure();
    return records;
  };
  // Read the selected month without populating or changing the annual budget state.
  // Fresh reads avoid retaining a stale monthly report after an authorized budget edit.
  const loadFinanceReportMonthBudget = async month => {
    const context=financeReadContext();
    context.ensure();
    const year=financeYear;
    const index=financeMonths.findIndex((_,i)=>financePeriodDate(year,i,fiscalYearStartMonth).slice(0,7)===month);
    if(index<0)throw Error("Seleccione un mes fiscal válido.");
    const records=await loadFinanceBudgetRecords(context,year,financeMonths[index]);
    context.ensure();
    return rowsFromFinanceRecords(records);
  };
  const ensureFinanceBudget = () => {
    if (budgetReady) return Promise.resolve();
    if (financeBudgetPromise) return financeBudgetPromise;
    const context = financeReadContext();
    const version = financeLoadVersion;
    financeBudgetError = "";
    const task = (async () => {
      const records = await loadFinanceBudgetRecords(context,financeYear);
      context.ensure();
      const nextRows = rowsFromFinanceRecords(records);
      const nextUnbudgeted = financeUnbudgetedExpenseRows(nextRows,financeCoreMovements,financeYear,fiscalYearStartMonth);
      rows = nextRows; unbudgetedExpenseRows = nextUnbudgeted; budgetReady = true;
    })().catch(error => {
      if (context.valid()) financeBudgetError = String(error?.message || "No se pudo consultar el presupuesto.");
      throw error;
    }).finally(() => { if (version===financeLoadVersion) financeBudgetPromise=null; });
    financeBudgetPromise=task;
    return task;
  };

  const syncFinanceFromSupabase = async () => {
    const context = financeReadContext();
    context.ensure();
    currentUser = currentProfile.full_name || localStorage.getItem(currentUserKey) || "Usuario";
    const museumRows = await supabaseGet(`/rest/v1/museums?select=${reportCenterEnabled ? "name,fiscal_year_start_month" : "fiscal_year_start_month"}&id=eq.${encodeURIComponent(currentProfile.museum_id)}&limit=1`);
    if (reportCenterEnabled) reportMuseumName = museumRows[0]?.name || "Museo activo";
    fiscalYearStartMonth = Number(museumRows[0]?.fiscal_year_start_month);
    financeYear = financeFiscalYearFromDate(puertoRicoToday(), fiscalYearStartMonth);
    financeMonths = financeMonthsFor(fiscalYearStartMonth);
    setSyncStatus("checking", "Leyendo Supabase", `Usuario: ${currentUser}`);
    context.ensure();
    const records = reportCenterEnabled ? null : await loadFinanceBudgetRecords(context,financeYear);
    if (records) rows = rowsFromFinanceRecords(records);
    const movementRows = [];
    for (let offset = 0; ; offset += 1000) {
      context.ensure();
      const page = await fetchActiveFinanceMovements(context.museum, offset);
      context.ensure();
      movementRows.push(...page.map((movement) => {
        const line = movement.finance_budget_lines;
        if (!line || !line.record_type || typeof line.counts_in_operating_balance !== "boolean") {
          throw new Error("Hay un movimiento financiero sin renglón canónico.");
        }
        return {
          id: movement.id,
          budget_line_id: movement.budget_line_id,
          occurred_on: movement.occurred_on,
          amount: movement.amount,
          voided_at: movement.voided_at,
          record_type: line.record_type,
          category: line.category,
          concept: line.name,
          sort_order: line.sort_order,
          counts_in_operating_balance: line.counts_in_operating_balance
        };
      }));
      if (page.length < 1000) break;
    }
    context.ensure();
    const reconciledCheckMovements = await fetchFinanceReconciledCheckMovements();
    context.ensure();
    if (!Array.isArray(reconciledCheckMovements)) {
      throw new Error("No se pudo validar la conciliación de cheques y facturas.");
    }
    const accountingMovements = financeApplyReconciledCheckMovements(movementRows, reconciledCheckMovements);
    realMovements = financeRealFromMovements(accountingMovements, financeYear, fiscalYearStartMonth);
    if (reportCenterEnabled) {
      reportMovements = accountingMovements;
      financeCoreMovements = movementRows;
    } else unbudgetedExpenseRows = financeUnbudgetedExpenseRows(rows, movementRows, financeYear, fiscalYearStartMonth);
    // Payroll is an independent, expensive module. Never block access to
    // Finance/Invoices/Checks because a payroll report exceeds statement_timeout.
    payrollRealMonths = Array(12).fill(null);
    payrollRequested = false;
    payrollLoading = false;
    payrollLoadError = "";
    if (!reportCenterEnabled) await loadAudit();
    context.ensure();
    const notice = document.querySelector("[data-finance-message]");
    if(notice)notice.textContent = reportCenterEnabled ? "Resumen de movimientos documentados. Presupuesto y auditoría se consultan por separado; la nómina acumulada no equivale a pagos." : records.length ? "Los importes provienen de registros guardados. La nómina real no modifica el presupuesto ni ejecuta pagos." : "No hay registros financieros para este período. No se han creado datos ni aplicado valores predeterminados.";
    setSyncStatus("connected", "Conectado a Supabase", `Datos cargados · ${syncTime()} · ${currentUser}`);
    return true;
  };

  const saveFinanceCellToSupabase = async (row, monthIndex, previousValue, nextValue) => {
    const session = getSupabaseSession();
    if (!session?.access_token) throw new Error("No hay sesión activa de Supabase. Entre nuevamente por Mi cuenta.");
    if (!currentProfile?.museum_id) {
      currentProfile = await fetchSupabaseProfile();
    }
    if (!currentProfile?.museum_id) throw new Error("No se encontró el museo asociado a su perfil.");

    if(!canWrite())throw Error("No tiene permiso para editar Finanzas.");
    const recordId=row.recordIds[monthIndex];
    if(!recordId)throw Error("No existe un registro guardado para esta celda.");
    const saved=await supabasePost("/rest/v1/rpc/update_finance_record_amount", {p_record_id:recordId,p_new_amount:nextValue});
    if(saved?.record_id!==recordId || Number(saved.amount)!==nextValue || !saved.audit_id || !saved.updated_at)throw Error("Supabase no confirmó el guardado y la auditoría.");
    setSyncStatus("connected", "Guardado en Supabase", `Última confirmación: ${syncTime()} · ${currentUser}`);
    return true;
  };

  const addAudit = (row, monthIndex, previousValue, nextValue) => {
    const entries = audit();
    entries.push({
      usuario: currentUser,
      fecha: new Date().toLocaleDateString("es-PR"),
      hora: presentClock(new Date()),
      concepto: row.concept,
      mes: financeMonths[monthIndex],
      anterior: Number(previousValue || 0),
      nuevo: Number(nextValue || 0)
    });
    saveAudit(entries);
  };

  const totals = () => financeTotals(rows);
  const realSummary = () => {
    if (!financeYear || !fiscalYearStartMonth) return null;
    const index = financeMovementMonthIndex(puertoRicoToday(), financeYear, fiscalYearStartMonth);
    if (index < 0) return null;
    if (payrollRealMonths[index] === null) return null;
    const summary = financeMonthReal(realMovements, payrollRealMonths[index], index);
    const period = financePeriodDate(financeYear, index, fiscalYearStartMonth);
    return { ...summary, label: `${financeMonths[index]} ${period.slice(0, 4)}` };
  };

  const globalSummary = () => {
    if (!financeYear || !fiscalYearStartMonth) return null;
    const index = financeMovementMonthIndex(puertoRicoToday(), financeYear, fiscalYearStartMonth);
    if (index < 0) return null;
    const start = financePeriodDate(financeYear, 0, fiscalYearStartMonth);
    const current = financePeriodDate(financeYear, index, fiscalYearStartMonth);
    const label = index === 0
      ? `${financeMonths[0]} ${start.slice(0, 4)}`
      : `${financeMonths[0]} ${start.slice(0, 4)} – ${financeMonths[index]} ${current.slice(0, 4)}`;
    return { ...financeRealThroughMonth(realMovements, index), label };
  };

  const renderSummary = () => {
    if (summary) summary.innerHTML = "";
  };
  // Use the existing monthly accounting function; no change to payroll or reconciliation.
  const renderDocumentedSummary = () => {
    const index = financeMovementMonthIndex(puertoRicoToday(),financeYear,fiscalYearStartMonth);
    const today=puertoRicoToday();
    const isMMPR=isMMPRAccountingMuseum(currentProfile?.museum_id);
    const first=financePeriodDate(financeYear,0,fiscalYearStartMonth);
    const start=isMMPR&&first<"2026-09-15"?"2026-09-15":first;
    const preStart=reportMovements.some(m=>!m.voided_at&&m.counts_in_operating_balance!==false&&m.occurred_on>=first&&m.occurred_on<start);
    if(preStart)return '<p class="form-message error">Hay operaciones documentadas anteriores al inicio contable. Requieren revisión antes de consolidar el balance. No se han modificado datos.</p>';
    const asOf=financeRealFromMovements(reportMovements.filter(m=>m.occurred_on<=today),financeYear,fiscalYearStartMonth);
    const partial = financeRealThroughMonth(asOf,index);
    const elapsed = payrollRealMonths.slice(0,index+1);
    const complete = elapsed.every(v=>v!==null && Number.isFinite(v));
    const allowed = hasPermission("compensation.read") && hasPermission("attendance.history.read");
    const payroll = allowed && complete ? elapsed.reduce((n,v)=>n+Math.round(v*100),0)/100 : null;
    const combined = payroll===null ? null : financeTotals(elapsed.map((v,i)=>{
      const month=financeMonthReal(asOf,v,i);
      return [{type:"income",values:[month.income]},{type:"expense",values:[month.expense]}];
    }).flat());
    const label=start+" – "+today;
    return `<p class="page-kicker">Resumen</p><h3>Balance neto operacional</h3>
      <p>${safeHtml(label)} · Movimientos registrados; no representa saldo bancario.</p>
      <div class="table-wrap"><table class="data-table finance-table"><thead><tr><th>Concepto</th><th>Importe (USD)</th></tr></thead><tbody>
      <tr><td>Ingresos registrados</td><td>${money(partial.income)}</td></tr>
      <tr><td>Gastos documentados</td><td>${money(partial.expense)}</td></tr>
      <tr><td>Nómina calculada por meses (no pagos)</td><td>${payroll===null?"—":money(payroll)}</td></tr>
      <tr><td><strong>Balance parcial sin nómina</strong></td><td><strong>${money(partial.net)}</strong></td></tr>
      <tr><td><strong>Balance provisional con nómina calculada</strong></td><td><strong>${combined===null?"—":money(combined.net)}</strong></td></tr>
      </tbody></table></div>
      <p class="field-hint">El presupuesto, la bitácora y los cheques de nómina no se suman como transacciones adicionales. La nómina utiliza meses completos según la función vigente, incluido el mes en curso; puede incorporar salarios mensuales completos y no equivale a un devengo exacto al día ni a desembolsos. ${isMMPR&&start!==first?"El mes inicial de nómina requiere verificar su correspondencia con el 15 de septiembre. ":""}No constituye un cierre contable.</p>
      ${payroll===null?`<p class="form-message">${!allowed?"La nómina requiere permisos adicionales.":payrollLoadError?safeHtml(payrollLoadError):"Nómina pendiente de consolidación; el balance parcial ya está disponible."}</p>`:""}`;
  };

  const renderNetSummary = () => renderFinanceNetRegion(totals(), realSummary()) +
    (realSummary() ? "" : '<p class="form-message">Los totales reales que incluyen nómina se muestran cuando el cálculo de nómina esté disponible. Presupuesto e ingresos siguen disponibles.</p>');

  const renderFinanceTable = (title, filter, options = {}) => {
    const showReal = options.showReal === true;
    const visibleRows = (showReal ? [...rows, ...unbudgetedExpenseRows]
      .filter(filter)
      .sort(financeRealExpenseCategoryCompare)
      : rows.filter(filter));
    let lastCategory = "";
    return `
      <p class="page-kicker">${title}</p>
      <h3>${title}</h3>${showReal ? '\n      <p class="field-hint">Importes registrados (USD)</p>' : ""}
      <div class="table-wrap">
        <table class="data-table finance-table">
          <thead>
            <tr>
              <th>Concepto</th>
              ${financeMonths.map((month) => `<th>${month}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${visibleRows.map((row) => {
              const categoryRow = row.category !== lastCategory ? `<tr class="finance-category-row"><td colspan="13">${safeHtml(row.category)}</td></tr>` : "";
              lastCategory = row.category;
              return `${categoryRow}<tr>
                <td><strong>${safeHtml(row.concept)}</strong></td>
                ${row.values.map((value, index) => `
                  <td>
                    ${showReal ? "" : `<input class="finance-cell" type="number" step="0.01" value="${value === null ? "" : Number(value)}" ${!canWrite() || !row.recordIds[index] ? "disabled" : ""} aria-label="${safeHtml(row.concept)} ${financeMonths[index]} presupuesto" data-finance-row="${row.id}" data-finance-month="${index}">`}
                    ${showReal ? `<span class="field-hint">${money(realMovements.amount(row.budgetLineId, index))}</span>` : ""}
                  </td>
                `).join("")}
              </tr>`;
            }).join("")}
            ${showReal ? `<tr class="finance-real-separator"><td colspan="13"></td></tr>
            <tr><td><strong>GASTOS</strong></td>${financeMonths.map((_, index) => `<td>${money(realMovements.monthExpense(index))}</td>`).join("")}</tr>
            <tr><td><strong>NÓMINA</strong></td>${payrollRealMonths.map((amount) => `<td>${amount === null ? "—" : money(amount)}</td>`).join("")}</tr>
            <tr><td><strong>TOTAL DE GASTOS</strong></td>${payrollRealMonths.map((amount, index) => `<td>${amount === null ? "—" : money(financeMonthReal(realMovements, amount, index).expense)}</td>`).join("")}</tr>` : ""}
          </tbody>
        </table>
      </div>
    `;
  };

  const renderExpenseSummaryTable = () => {
    const table = renderFinanceTable("Gastos", (row) =>
      row.type === "expense" && ["Gastos Operacionales", "Servicios Contratados", "Otros Gastos"].includes(row.category),
      { showReal: true }
    );
    // Subpestaña solo de consulta, dentro de Gastos y sin alterar la tabla.
    return table.replace("<h3>Gastos</h3>",
      '<div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-bottom:12px;"><h3 style="margin:0">Gastos</h3><button class="admin-tab" type="button" data-finance-expense-detail>DETALLE</button></div>');
  };

  const renderReports = () => {
    const entries = audit().slice().reverse();
    return `
      <p class="page-kicker">Reportes</p>
      <h3>Bitácora de Cambios</h3>
      <p>Todo cambio financiero queda registrado con usuario, fecha, hora, valor anterior y valor nuevo.</p>
      <div class="table-wrap section-stack">
        <table class="data-table">
          <thead><tr><th>Usuario</th><th>Fecha</th><th>Hora</th><th>Concepto</th><th>Mes</th><th>Anterior</th><th>Nuevo</th></tr></thead>
          <tbody>
            ${entries.length ? entries.map((entry) => `
              <tr><td>${safeHtml(entry.usuario)}</td><td>${entry.fecha}</td><td>${entry.hora}</td><td>${safeHtml(entry.concepto)}</td><td>${entry.mes}</td><td>${money(entry.anterior)}</td><td>${money(entry.nuevo)}</td></tr>
            `).join("") : `<tr><td colspan="7">Todavía no hay cambios registrados.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  };

  const renderConfiguration = () => `
    <p class="page-kicker">Configuración</p>
    <h3>Regla Financiera Activa</h3>
    <p>El módulo Finanzas solo calcula Total de Ingresos menos Total de Gastos para presentar el Balance Neto.</p>
    <div class="finance-config-grid">
      ${["Total de Ingresos", "Total de Gastos", "Balance Neto", "Supabase como base operacional", "QuickBooks opcional"].map((item) => `<span>${item}</span>`).join("")}
    </div>
  `;

  const loadPayrollForExpenses = async () => {
    if (payrollRequested || payrollLoading) return;
    payrollRequested = true;
    payrollLoading = true;
    payrollLoadError = "";
    const context = financeReadContext();
    try {
      // One request at a time prevents the former 12-way concurrent
      // payroll_actual calls from overwhelming the database.
      const limit = reportCenterEnabled ? financeMovementMonthIndex(puertoRicoToday(),financeYear,fiscalYearStartMonth)+1 : 12;
      for (let index = 0; index < limit; index += 1) {
        context.ensure();
        const periodStart = financePeriodDate(financeYear, index, fiscalYearStartMonth);
        const [year, month] = periodStart.split("-").map(Number);
        const range = payrollMonthRange(year, month, "month");
        try {
          const response = await supabasePost("/rest/v1/rpc/payroll_actual",
            { p_from: range.from, p_to: range.to });
          context.ensure();
          if (reportCenterEnabled && (!Array.isArray(response?.employees) || response.employees.some(p=>p.actual_amount===null||p.actual_amount===undefined||!Number.isFinite(Number(p.actual_amount))))) throw Error("Nómina incompleta.");
          if (reportCenterEnabled && response.employees.some(p=>["SIN TARIFA","PENDIENTE DE CORRECCIÓN","PERIODO PARCIAL"].includes(p.state))) throw Error("Nómina con incidencias pendientes de revisión.");
          payrollRealMonths[index] = payrollActualTotal(response);
        } catch (error) {
          if (!context.valid()) return;
          payrollLoadError = reportCenterEnabled ? "Nómina no consolidada: consulta fallida o incidencias pendientes de revisión. El balance parcial permanece disponible; no se han modificado datos." : "El cálculo de nómina superó el tiempo disponible. Los importes pendientes se muestran como no disponibles; no se han modificado datos.";
          break; // fail without starting 11 more expensive payroll queries
        }
        if (activeTab === "gastos" || (reportCenterEnabled && activeTab === "resumen")) renderPanel();
      }
    } catch(error) {
      if (context.valid()) payrollLoadError = "Nómina no disponible; no se presenta un balance consolidado.";
    } finally {
      if (context.valid()) payrollLoading = false;
      if (context.valid() && (activeTab === "gastos" || (reportCenterEnabled && activeTab === "resumen"))) renderPanel();
    }
  };

  const renderPanel = () => {
    if (reportCenterEnabled) {
      const oldExports = module.querySelector("[data-finance-exports]");
      if (oldExports) oldExports.hidden = !budgetReady || !["ingresos","configuracion"].includes(activeTab) || !canExport();
    }
    if (budgetReady) renderSummary();
    if (activeTab !== "facturas" && typeof cancelFinanceDocuments === "function") cancelFinanceDocuments();
    if (typeof cancelFinanceDetail === "function") cancelFinanceDetail();
    if (activeTab !== "cheques" && typeof cancelFinanceChecks === "function") cancelFinanceChecks();
    if (!(reportCenterEnabled ? financeCoreReady : budgetReady) && !independentTab()) {
      panel.replaceChildren();
      return;
    }
    if (reportCenterEnabled && !budgetReady && ["ingresos","gastos"].includes(activeTab)) {
      if (financeBudgetError) {
        panel.innerHTML = `<p class="form-message error">${safeHtml(financeBudgetError)}</p><button class="button secondary" type="button" data-finance-budget-retry>Reintentar consulta</button>`;
        panel.querySelector("[data-finance-budget-retry]")?.addEventListener("click",()=>{financeBudgetError="";renderPanel();});
      } else {
        const selected=activeTab;
        const context=financeReadContext();
        panel.innerHTML='<p role="status">Consultando presupuesto autorizado…</p>';
        void ensureFinanceBudget().then(()=>{if(context.valid()&&activeTab===selected)renderPanel();}).catch(()=>{if(context.valid()&&activeTab===selected)renderPanel();});
      }
      return;
    }
    if (activeTab === "facturas") {
      renderFinanceDocuments();
      return;
    }
    if (activeTab === "cheques") {
      renderFinanceChecks({ canWrite: canWrite() });
      return;
    }
    if (activeTab === "resumen") {
      panel.innerHTML = reportCenterEnabled ? renderDocumentedSummary() : renderNetSummary();
      if (reportCenterEnabled && !payrollRequested && hasPermission("compensation.read") && hasPermission("attendance.history.read")) void loadPayrollForExpenses();
    }
    if (activeTab === "global") panel.innerHTML = renderFinanceGlobal(globalSummary()) + (reportCenterEnabled ? '<p class="field-hint">Movimientos documentados, sin cálculo de nómina acumulada. Consulte Resumen para el balance con nómina.</p>' : "");
    if (activeTab === "ingresos") panel.innerHTML = (reportCenterEnabled ? '<p class="field-hint">Ingresos documentados: '+money(realMovements.income)+'. Los campos siguientes son presupuesto; no registran cobros ni aportaciones recibidas.</p>' : "") + renderFinanceTable(reportCenterEnabled?"Presupuesto de ingresos":"Ingresos", (row) => row.type === "income");
    if (activeTab === "gastos") {
      panel.innerHTML = renderExpenseSummaryTable() +
        (payrollLoadError ? `<p class="form-message error">${safeHtml(payrollLoadError)}</p>`
          : payrollLoading ? '<p class="form-message">Calculando nómina por mes, sin bloquear Finanzas…</p>' : "");
      if (!payrollRequested && (!reportCenterEnabled || (hasPermission("compensation.read") && hasPermission("attendance.history.read")))) void loadPayrollForExpenses();
      panel.querySelector("[data-finance-expense-detail]")?.addEventListener("click", () =>
        renderFinanceDetail(panel, currentProfile.museum_id, financeYear, fiscalYearStartMonth, financeMonths, renderPanel)
      );
    }
    if (activeTab === "nomina") {
      const payroll = typeof renderPayrollActualShell === "function" ? renderPayrollActualShell() : "";
      panel.innerHTML = payroll || `<p class="form-message">No tiene permiso para consultar la nómina.</p>`;
      if (payroll) bindPayrollActual(currentProfile.museum_id);
      return;
    }
    if (activeTab === "asistencia") {
      if (!hasPermission("attendance.history.read")) {
        panel.innerHTML = `<p class="form-message">No tiene permiso para consultar la asistencia.</p>`;
        return;
      }
      panel.innerHTML = renderAttendanceShell() + (hasPermission("attendance.overtime.decide") ? `
        <section class="card panel" data-finance-additional-time>
          <div class="finance-actions">
            <button class="button secondary" type="button" data-finance-additional-open aria-expanded="false">Revisar horas adicionales</button>
          </div>
          <div data-finance-additional-body hidden>
            <h3>Revisión de tiempo adicional</h3>
            <p>La nómina suma solo los minutos aprobados y no vuelve a contar la jornada ya registrada. En Puerto Rico, lo que pasa de 8 horas en el día es extraordinario aunque la semana no llegue a 40. Lo que pasa de 40 horas ordinarias en la semana también es extraordinario. El mismo minuto no se paga dos veces. Una solicitud ya decidida no se puede aprobar otra vez.</p>
            <p class="form-message" data-finance-additional-message></p>
            <div class="table-wrap"><table class="data-table">
              <thead><tr><th>Empleado</th><th>Salida real</th><th>Minutos</th><th>Clasificación</th><th>Estado</th><th>Decisión</th></tr></thead>
              <tbody data-finance-additional-rows><tr><td colspan="6">Abra el panel para consultar.</td></tr></tbody>
            </table></div>
            <button class="button secondary" type="button" data-finance-additional-refresh>Actualizar</button>
          </div>
        </section>` : "");
      bindTodayStaffStatus();
      bindAttendanceHistory();
      bindFinanceAdditionalTimeReview();
      return;
    }
    if (activeTab === "reportes") {
      if (!reportCenterEnabled) { panel.innerHTML = renderReports(); return; }
      const museum = currentProfile.museum_id;
      const actor = getSupabaseSession()?.user?.id;
      const access = () => Boolean(actor && currentProfile?.museum_id === museum &&
        getSupabaseSession()?.user?.id === actor && isSensitiveModuleUnlocked("finance") &&
        hasPermission("finance.read") && !module.hidden && activeTab === "reportes");
      const revalidate = async () => {
        if (!access()) throw Error("Acceso financiero no autorizado.");
        await refreshCurrentPermissions();
        const profile = await fetchSupabaseProfile();
        if (!access() || profile?.museum_id !== museum) throw Error("El museo o los permisos cambiaron.");
      };
      // GOV-FIN-002: institution-specific rule, never a global INSTITUVA default.
      const historicalMuseum = isMMPRAccountingMuseum(museum);
      const accountingStart = historicalMuseum ? "2026-09-15" : null;
      // Preserve existing database policies. No new grants or security-definer endpoints.
      const canReadHistory = () => Boolean(accountingStart && access() &&
        (museoEnvironment.name === "staging" ? hasPermission("audit.read") : currentProfile?.role === "administrador"));
      const history = async () => {
        // Same audit contract; staging predates the production actor column rename.
        const actorColumn = museoEnvironment.name === "staging" ? "actor_user_id" : "user_id";
        if (!canReadHistory()) throw Error("La bitácora histórica requiere autorización de auditoría.");
        const result = [];
        let cursor = "";
        for (;;) {
          await revalidate();
          if (!canReadHistory()) throw Error("Autorización de auditoría no disponible.");
          const page = await supabaseGet(`/rest/v1/audit_logs?select=id,record_id,${actorColumn},action,created_at,old_value,new_value&museum_id=eq.${encodeURIComponent(museum)}&table_name=eq.finance_records&action=in.(update_finance_record,finance_clear_test_amounts,finance_budget_line_reclassify)&created_at=lt.2026-10-03T04%3A00%3A00Z&order=id.asc&limit=100${cursor}`);
          if (!Array.isArray(page) || page.some(entry => !Object.prototype.hasOwnProperty.call(entry, actorColumn))) throw Error("Respuesta de auditoría inválida.");
          result.push(...page.map(entry => ({...entry,user_id:entry[actorColumn]})));
          if (page.length < 100) break;
          const next = "&id=gt." + encodeURIComponent(page[page.length - 1].id);
          if (!page[page.length - 1].id || next === cursor) throw Error("Paginación histórica incompleta.");
          cursor = next;
        }
        if (new Set(result.map(d=>d.id)).size !== result.length) throw Error("Historial duplicado; revise la consulta.");
        // Optional display names only: use existing profile RLS and the same museum scope.
        const actorIds=[...new Set(result.map(d=>d.user_id).filter(id=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))];
        const names=new Map();
        for(let offset=0;offset<actorIds.length;offset+=50){
          await revalidate();
          if(!canReadHistory())throw Error("Autorización de auditoría no disponible.");
          const batch=actorIds.slice(offset,offset+50);
          try{
            const profiles=await supabaseGet(`/rest/v1/profiles?select=id,full_name&museum_id=eq.${encodeURIComponent(museum)}&id=in.(${batch.map(encodeURIComponent).join(",")})`);
            if(Array.isArray(profiles))for(const p of profiles)if(batch.includes(p.id)&&typeof p.full_name==="string"&&p.full_name.trim())names.set(p.id,p.full_name.trim());
          }catch(error){ /* Unavailable names do not invalidate the original audit evidence. */ }
          if(!canReadHistory())throw Error("Autorización de auditoría no disponible.");
        }
        await revalidate();
        if(!canReadHistory())throw Error("Autorización de auditoría no disponible.");
        return result.map(d=>({...d,actor_name:names.get(d.user_id)||null})).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||String(a.id).localeCompare(String(b.id)));
      };
      const months = () => financeMonths.map((_, i) => financePeriodDate(financeYear,i,fiscalYearStartMonth).slice(0,7));
      // Same invoice fields and statuses, with museum/date scope and keyset pagination.
      const invoices = async (from, to) => {
        const docs = [];
        let cursor = "";
        for (;;) {
          if (!access()) throw Error("Acceso financiero no autorizado.");
          const page = await supabaseGet(`/rest/v1/finance_documents?select=id,status,invoice_date,invoice_number,vendor_name,description,total&museum_id=eq.${encodeURIComponent(museum)}&status=in.(pending_review,confirmed)&invoice_date=gte.${encodeURIComponent(from)}&invoice_date=lte.${encodeURIComponent(to)}&order=id.asc&limit=100${cursor}`);
          if (!Array.isArray(page)) throw Error("Respuesta de facturas inválida.");
          docs.push(...page);
          if (page.length < 100) break;
          const next = "&id=gt." + encodeURIComponent(page[page.length - 1].id);
          if (next === cursor || !page[page.length - 1].id) throw Error("Paginación de facturas incompleta.");
          cursor = next;
        }
        return [docs.filter(d=>d.status==="pending_review"),docs.filter(d=>d.status==="confirmed")];
      };
      financeReportsMount(panel, {
        access, revalidate, permission:hasPermission, today:puertoRicoToday, year:()=>financeYear,
        accountingStart, canReadHistory, history, monthBudget:loadFinanceReportMonthBudget, museumName:()=>reportMuseumName, months,
        inFiscalRange:(from,to)=>months().includes(from.slice(0,7))&&months().includes(to.slice(0,7)),
        categories:k=>[...new Set(reportMovements.filter(m=>m.record_type===(k==="income"?"income":"expense")).map(m=>m.category))].filter(Boolean).sort(),
        movements:()=>reportMovements, real:()=>realMovements,
        totals:financeTotals, monthReal:financeMonthReal, payrollTotal:payrollActualTotal,
        invoices, checks:()=>supabasePost("/rest/v1/rpc/list_finance_checks",{}),
        checkRows:financeCheckReportRows, checkType:financeCheckTypeLabel,
        payroll:(from,to)=>supabasePost("/rest/v1/rpc/payroll_actual",{p_from:from,p_to:to}),
        attendance:(from,to)=>fetchAttendanceHistory(from,to,false),
        audit:year=>supabasePost("/rest/v1/rpc/finance_audit_history",{p_year:year})
      });
      return;
    }
    if (activeTab === "configuracion") panel.innerHTML = renderConfiguration();
  };

  const showFinanceGateError = (text) => {
    gate.hidden = false;
    gate.style.display = "";
    module.hidden = true;
    module.style.display = "none";
    if (summary) summary.innerHTML = "";
    if (panel) panel.innerHTML = "";
    if (loginMessage) {
      loginMessage.textContent = text;
      loginMessage.className = "form-message error";
    }
    if (loginFallback) {
      loginFallback.hidden = false;
      loginFallback.href = loginUrlWithReturn("finanzas.html");
    }
  };



  const quickBooksHeaders = [
    "Tipo",
    "Fecha",
    "Número de transacción",
    "Categoría",
    "Descripción",
    "Cliente / visitante",
    "Método de pago",
    "Subtotal",
    "IVU",
    "Total",
    "Fuente de ingreso"
  ];

  const escapeCsvValue = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const toCsv = (headers, records) => [
    headers.map(escapeCsvValue).join(","),
    ...records.map((record) => headers.map((header) => escapeCsvValue(record[header])).join(","))
  ].join("\n");

  const downloadExportFile = (filename, content, type = "text/csv;charset=utf-8") => {
    const blob = new Blob([`\uFEFF${content}`], { type });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const monthDate = index => financePeriodDate(financeYear, index, fiscalYearStartMonth);

  const accountingCategoryForConcept = (concept = "") => {
    const text = concept.toLowerCase();
    if (text.includes("entrada") || text.includes("tableta")) return "Boletería";
    if (text.includes("sala") || text.includes("renta") || text.includes("alquiler")) return "Renta de Espacios";
    if (text.includes("membres")) return "Membresías";
    if (text.includes("tienda") || text.includes("gift")) return "Gift Shop";
    if (text.includes("donaci")) return "Donaciones";
    if (text.includes("actividad") || text.includes("gala") || text.includes("auspicio")) return "Actividades Especiales";
    return "Otros Ingresos";
  };

  // Historical QuickBooks labels. Not a ledger, and not updated for Servicios Contratados.
  const expenseCategoryForConcept = (row) => {
    const concept = row.concept.toLowerCase();
    const category = row.category.toLowerCase();
    if (category.includes("nómina") || category.includes("beneficio")) return "Nómina";
    if (concept.includes("mantenimiento") || concept.includes("reparacion")) return "Mantenimiento";
    if (concept.includes("artegrafiko") || concept.includes("director") || concept.includes("asistente")) return "Servicios Profesionales";
    if (concept.includes("publicidad")) return "Mercadeo";
    if (concept.includes("electricidad") || concept.includes("agua") || concept.includes("internet") || concept.includes("telefonía")) return "Utilidades";
    if (concept.includes("seguridad")) return "Seguridad";
    if (concept.includes("limpieza")) return "Limpieza";
    if (concept.includes("material") || concept.includes("uniforme")) return "Materiales";
    return "Otros Gastos";
  };

  const customerForCategory = (category) => ({
    "Boletería": "Visitantes del museo",
    "Renta de Espacios": "Cliente institucional",
    "Membresías": "Miembro del museo",
    "Gift Shop": "Visitantes del museo",
    "Donaciones": "Donante",
    "Actividades Especiales": "Participantes / auspiciadores",
    "Otros Ingresos": "Museo de la Música"
  })[category] || "Museo de la Música";

  const buildQuickBooksTransactions = () => {
    const transactions = [];
    rows.forEach((row) => {
      row.values.forEach((value, monthIndex) => {
        const total = Number(value || 0);
        if (total <= 0) return;
        const isIncome = row.type === "income";
        const category = isIncome ? accountingCategoryForConcept(row.concept) : expenseCategoryForConcept(row);
        transactions.push({
          "Tipo": isIncome ? "Ingreso" : "Gasto",
          "Fecha": monthDate(monthIndex),
          "Número de transacción": `FIN-${financeYear}-${String(transactions.length + 1).padStart(5, "0")}`,
          "Categoría": isIncome
            ? (quickBooksCategories.includes(category) ? category : "Otros Ingresos")
            : (quickBooksExpenseCategories.includes(category) ? category : "Otros Gastos"),
          "Descripción": row.concept,
          "Cliente / visitante": isIncome ? customerForCategory(category) : "Museo de la Música",
          "Método de pago": "Por reconciliar",
          "Subtotal": total.toFixed(2),
          "IVU": "0.00",
          "Total": total.toFixed(2),
          "Fuente de ingreso": isIncome ? row.category : ""
        });
      });
    });

    return transactions;
  };

  const summarizeQuickBooksRecords = (records, groupKey) => {
    const grouped = new Map();
    records.forEach((record) => {
      const key = record[groupKey] || "Sin clasificar";
      const current = grouped.get(key) || { key, income: 0, expense: 0, net: 0 };
      const amount = Number(record.Total || 0);
      if (record.Tipo === "Ingreso") {
        current.income += amount;
      } else {
        current.expense += amount;
      }
      current.net = current.income - current.expense;
      grouped.set(key, current);
    });
    return [...grouped.values()].map((item) => ({
      [groupKey]: item.key,
      "Total de Ingresos": item.income.toFixed(2),
      "Total de Gastos": item.expense.toFixed(2),
      "Balance Neto": item.net.toFixed(2)
    }));
  };

  const exportQuickBooks = (type) => {
    if(!canExport())return;
    const records = buildQuickBooksTransactions();
    if (type === "daily") {
      const headers = ["Fecha", "Total de Ingresos", "Total de Gastos", "Balance Neto"];
      downloadExportFile("quickbooks-resumen-diario.csv", toCsv(headers, summarizeQuickBooksRecords(records, "Fecha")));
      return;
    }
    if (type === "category") {
      const headers = ["Categoría", "Total de Ingresos", "Total de Gastos", "Balance Neto"];
      downloadExportFile("quickbooks-categoria-contable.csv", toCsv(headers, summarizeQuickBooksRecords(records, "Categoría")));
      return;
    }
    if (type === "excel") {
      downloadExportFile("quickbooks-exportacion.xls", toCsv(quickBooksHeaders, records), "application/vnd.ms-excel;charset=utf-8");
      return;
    }
    downloadExportFile("quickbooks-exportacion.csv", toCsv(quickBooksHeaders, records));
  };

  const exportCsv = () => {
    if(!canExport())return;
    const lines = [["Tipo", "Categoría", "Concepto", ...financeMonths]];
    rows.forEach((row) => lines.push([row.type, row.category, row.concept, ...row.values]));
    const csv = lines.map((line) => line.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "finanzas-museo.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };



  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeTab = tab.dataset.financeTab;
      tabs.forEach((item) => item.classList.toggle("is-active", item === tab));
      renderPanel();
    });
  });

  const financeCellMessage = (text) => {
    panel.querySelector("[data-finance-cell-message]")?.remove();
    if (!text) return;
    panel.insertAdjacentHTML("afterbegin", `<p class="form-message error" data-finance-cell-message>${safeHtml(text)}</p>`);
  };
  panel.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const input = event.target.closest("[data-finance-row]");
    if (!input || input.disabled || input.dataset.financeSaving === "1") return;
    event.preventDefault();
    input.blur();
  });
  panel.addEventListener("change", async (event) => {
    const input = event.target.closest("[data-finance-row]");
    if (!input || !canWrite() || input.disabled || input.dataset.financeSaving === "1") return;
    const row = rows.find((item) => item.id === input.dataset.financeRow);
    const monthIndex = Number(input.dataset.financeMonth);
    if (!row || Number.isNaN(monthIndex)) return;
    const previousValue = Number(row.values[monthIndex] || 0);
    const decision = commitFinanceCellAmount(input.value, input.validity?.badInput);
    if (!decision.ok) {
      input.value = previousValue;
      financeCellMessage("Esa cantidad no es válida. Usa un número de 0 en adelante, con hasta dos decimales. Se conservó el último valor guardado.");
      return;
    }
    if (Math.round(decision.amount * 100) === Math.round(previousValue * 100)) {
      input.value = previousValue;
      financeCellMessage("");
      return;
    }
    const nextValue = decision.amount;
    input.dataset.financeSaving = "1";
    input.disabled = true;
    setSyncStatus("checking", "Guardando en Supabase", `${row.concept} · ${financeMonths[monthIndex]}`);
    try {
      const savedInSupabase = await saveFinanceCellToSupabase(row, monthIndex, previousValue, nextValue);
      if (!savedInSupabase) throw new Error("Supabase no confirmó el guardado.");
      row.values[monthIndex] = nextValue;
      addAudit(row, monthIndex, previousValue, nextValue);
      financeCellMessage("");
      renderPanel();
    } catch (error) {
      input.value = previousValue;
      delete input.dataset.financeSaving;
      input.disabled = false;
      setSyncStatus("error", "Cambio no guardado", "Supabase no confirmó la operación.");
      financeCellMessage(`El cambio no se guardó. Supabase no confirmó la operación: ${error.message || "revise su sesión o conexión"}`);
    }
  });

  document.querySelectorAll("[data-finance-export-excel], [data-finance-export-pdf], [data-finance-print], [data-qb-export]").forEach(button => { button.hidden = !canExport(); });
  document.querySelector("[data-finance-export-excel]")?.addEventListener("click", exportCsv);
  document.querySelector("[data-finance-export-pdf]")?.addEventListener("click", () => { if(canExport())window.print(); });
  document.querySelector("[data-finance-print]")?.addEventListener("click", () => { if(canExport())window.print(); });
  document.querySelectorAll("[data-qb-export]").forEach((button) => {
    button.addEventListener("click", () => exportQuickBooks(button.dataset.qbExport));
  });

  if (!getSupabaseSession()?.access_token) {
    showFinanceGateError("Finanzas requiere una sesión activa. Entre por Mi cuenta para continuar.");
  } else if (!hasPermission("finance.read")) {
    showFinanceGateError("Su cuenta no tiene el permiso necesario para abrir Finanzas.");
  } else {
    const loading = module.querySelector("[data-finance-loading]");
    const loaded = module.querySelector("[data-finance-loaded]");
    const status = module.querySelector("[data-finance-load-status]");
    const retry = module.querySelector("[data-finance-retry]");
    const exports = module.querySelector("[data-finance-exports]");
    let pendingLoad = false;
    const hasAccess = () => isSensitiveModuleUnlocked("finance") && hasPermission("finance.read");
    const loadAfterUnlock = async () => {
      if (pendingLoad) return;
      pendingLoad = true;
      const startedAt=performance.now();
      delete module.dataset.financeCoreLoadMs;
      let verified = false;
      closeMembershipFinance?.();
      closeMembershipFinance = null;
      financeLoadVersion++;
      financeCoreReady = false;
      financeBudgetPromise = null;
      financeBudgetError = "";
      budgetReady = false;
      payrollRealMonths=Array(12).fill(null);
      payrollRequested=false;
      payrollLoading=false;
      payrollLoadError="";
      loaded.hidden = true;
      exports.hidden = true;
      loading.hidden = false;
      retry.hidden = true;
      status.textContent = reportCenterEnabled ? "Consultando movimientos documentados…" : "Cargando resumen anual…";
      try {
        if (!hasAccess()) throw new Error("Confirme su acceso para continuar.");
        await refreshCurrentPermissions();
        await verifyFinanceProfile();
        if (!hasAccess()) throw new Error("Confirme su acceso para continuar.");
        verified = true;
        loaded.hidden = false;
        renderPanel();
        void mountMembershipFinance();
        await syncFinanceFromSupabase();
        if (!hasAccess()) throw new Error("Confirme su acceso para continuar.");
        financeCoreReady = true;
        budgetReady = !reportCenterEnabled;
        exports.hidden = reportCenterEnabled || !canExport();
        loading.hidden = true;
        if (!independentTab()) renderPanel();
        if(reportCenterEnabled)module.dataset.financeCoreLoadMs=String(Math.round(performance.now()-startedAt));
      } catch (error) {
        if (!verified || !hasAccess() || /permission|permiso|jwt|session|sesión|unauthorized|forbidden|denied/i.test(error.message || "")) {
          sensitiveGate.showGate("Confirme su acceso para continuar.", { showForm: true, error: true });
          return;
        }
        status.textContent = "No se pudo cargar el resumen anual.";
        retry.hidden = false;
        setSyncStatus("error", "Resumen pendiente", "Puede reintentar la carga.");
      } finally {
        pendingLoad = false;
      }
    };
    const sensitiveGate = bindSensitiveModuleGate({
      moduleId: "finance",
      permission: "finance.read",
      gate,
      content: module,
      loginForm,
      loginMessage,
      loginFallbackLink: loginFallback,
      onUnlock: loadAfterUnlock
    });
    retry.addEventListener("click", loadAfterUnlock);
    sensitiveGate.init();
  }
}

function bindFinanceBudgetPreview() {
  const module = document.querySelector("[data-finance-module]");
  const gate = document.querySelector("[data-finance-gate]");
  const panel = document.querySelector("[data-finance-panel]");
  const message = document.querySelector("[data-finance-message]");
  if (!module || !gate || !panel) return;

  const loginForm = document.querySelector("[data-finance-login]");
  const loginMessage = document.querySelector("[data-finance-login-message]");
  const loginFallback = document.querySelector("[data-finance-login-fallback]");
  const syncStatuses = document.querySelectorAll("[data-finance-sync-status]");
  const canWrite = () => hasPermission("finance.write");
  let snapshot = { versions: [] };
  let activeVersionId = "";

  const setMessage = (text = "", state = "") => {
    if (!message) return;
    message.textContent = text;
    message.className = `form-message${state ? ` ${state}` : ""}`;
  };

  const setSync = (state, title, detail) => {
    syncStatuses.forEach((status) => {
      status.classList.remove("is-checking", "is-connected", "is-error");
      status.classList.add(`is-${state}`);
      const titleNode = status.querySelector("[data-finance-sync-title]");
      const detailNode = status.querySelector("[data-finance-sync-detail]");
      if (titleNode) titleNode.textContent = title;
      if (detailNode) detailNode.textContent = detail;
    });
  };

  const bridge = (kind, payload = {}) => callInstitutionalDataBridge({ kind, payload });
  const requestKey = () => crypto.randomUUID();
  const periodStarts = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 8 + index, 1));
    return date.toISOString().slice(0, 10);
  });
  const money = (value) => Number(value || 0).toLocaleString("es-PR", { style: "currency", currency: "USD" });

  const activeVersion = () => snapshot.versions.find((version) => version.id === activeVersionId)
    || snapshot.versions.find((version) => version.status === "draft")
    || snapshot.versions[0]
    || null;

  const render = () => {
    const version = activeVersion();
    if (!version) {
      panel.innerHTML = `
        <div class="finance-v1-empty">
          <p class="page-kicker">Septiembre 2026 — agosto 2027</p>
          <h3>No existe un presupuesto todavía</h3>
          <p>Esta pantalla no utiliza proyecciones, datos de demostración ni los registros legacy.</p>
          ${canWrite() ? `<form class="form-grid finance-v1-create" data-finance-create>
            <div class="field"><label for="finance-budget-title">Nombre del presupuesto</label>
            <input id="finance-budget-title" name="title" maxlength="160" value="Presupuesto anual 2026–2027" required></div>
            <button class="button submit-button" type="submit">Crear presupuesto borrador</button>
          </form>` : ""}
        </div>`;
      panel.querySelector("[data-finance-create]")?.addEventListener("submit", createBudget);
      return;
    }

    activeVersionId = version.id;
    const editable = canWrite() && version.status === "draft";
    const options = snapshot.versions.map((item) => `<option value="${item.id}" ${item.id === version.id ? "selected" : ""}>v${item.version_number} · ${safeHtml(item.title)} · ${safeHtml(item.status)}</option>`).join("");
    const header = periodStarts.map((period) => `<th scope="col">${period.slice(0, 7)}</th>`).join("");
    const rows = (version.lines || []).map((line) => {
      const amounts = new Map((line.amounts || []).map((amount) => [amount.period_start, amount.amount]));
      const cells = periodStarts.map((period) => `<td><input class="finance-cell" type="number" min="0" step="0.01"
        value="${Number(amounts.get(period) || 0).toFixed(2)}" data-finance-amount data-line-id="${line.id}" data-period="${period}"
        aria-label="${safeHtml(line.label)} ${period}" ${editable ? "" : "disabled"}></td>`).join("");
      return `<tr><th scope="row"><strong>${safeHtml(line.label)}</strong><small>${safeHtml(line.line_code)} · ${line.line_type === "income" ? "Ingreso" : "Gasto"}</small></th>${cells}<td><strong>${money((line.amounts || []).reduce((sum, item) => sum + Number(item.amount || 0), 0))}</strong></td></tr>`;
    }).join("");
    panel.innerHTML = `
      <div class="finance-v1-heading">
        <div><p class="page-kicker">Versión ${version.version_number}</p><h3>${safeHtml(version.title)}</h3>
        <p><span class="status-badge">${safeHtml(version.status)}</span> · ${version.period_start} — ${version.period_end}</p></div>
        <label class="field finance-v1-version-picker"><span>Versión</span><select data-finance-version>${options}</select></label>
      </div>
      ${editable ? `<form class="finance-v1-line-form" data-finance-line-form>
        <div class="field"><label for="finance-line-code">Código</label><input id="finance-line-code" name="code" maxlength="40" pattern="[A-Za-z0-9][A-Za-z0-9._-]*" required></div>
        <div class="field"><label for="finance-line-label">Partida</label><input id="finance-line-label" name="label" maxlength="160" required></div>
        <div class="field"><label for="finance-line-type">Tipo</label><select id="finance-line-type" name="type"><option value="income">Ingreso</option><option value="expense">Gasto</option></select></div>
        <button class="button secondary" type="submit">Añadir partida</button>
      </form>` : `<p class="form-message">Esta versión es de solo lectura.</p>`}
      <div class="table-scroll"><table class="finance-table finance-v1-table"><thead><tr><th>Partida</th>${header}<th>Total anual</th></tr></thead><tbody>${rows || `<tr><td colspan="14">No hay partidas registradas.</td></tr>`}</tbody></table></div>`;
    panel.querySelector("[data-finance-version]")?.addEventListener("change", (event) => { activeVersionId = event.target.value; render(); });
    panel.querySelector("[data-finance-line-form]")?.addEventListener("submit", addLine);
    panel.querySelectorAll("[data-finance-amount]").forEach((input) => input.addEventListener("change", saveAmount));
  };

  async function refresh() {
    if (typeof isInstitutionalDataBackendEnabled !== "function" || !isInstitutionalDataBackendEnabled()) {
      throw new Error("Finanzas v1 está habilitado únicamente en el preview conectado a Development.");
    }
    setSync("checking", "Consultando Instituva", "Cargando el presupuesto oficial.");
    snapshot = await bridge("finance_budget_snapshot", { p_budget_version_id: null }) || { versions: [] };
    setSync("connected", "Instituva Development conectado", "Fuente oficial de Finanzas v1.");
    render();
  }

  async function createBudget(event) {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    if (button) button.disabled = true;
    try {
      activeVersionId = await bridge("finance_create_budget_draft", { p_request_key: requestKey(), p_title: event.currentTarget.elements.title.value.trim() });
      setMessage("Presupuesto borrador creado.", "success");
      await refresh();
    } catch (error) {
      setMessage(error.message || "No se pudo crear el presupuesto.", "error");
      if (button) button.disabled = false;
    }
  }

  async function addLine(event) {
    event.preventDefault();
    const version = activeVersion();
    const button = event.currentTarget.querySelector("button");
    if (!version || version.status !== "draft") return;
    if (button) button.disabled = true;
    try {
      const lineId = await bridge("finance_upsert_budget_line", {
        p_budget_version_id: version.id, p_request_key: requestKey(), p_line_id: null,
        p_line_code: event.currentTarget.elements.code.value.trim().toUpperCase(),
        p_label: event.currentTarget.elements.label.value.trim(), p_line_type: event.currentTarget.elements.type.value,
        p_display_order: (version.lines || []).length
      });
      await Promise.all(periodStarts.map((period) => bridge("finance_set_budget_amount", {
        p_budget_version_id: version.id, p_budget_line_id: lineId, p_request_key: requestKey(),
        p_period_start: period, p_amount: 0
      })));
      setMessage("Partida creada con sus doce períodos.", "success");
      await refresh();
    } catch (error) {
      setMessage(error.message || "No se pudo crear la partida.", "error");
      if (button) button.disabled = false;
    }
  }

  async function saveAmount(event) {
    const input = event.currentTarget;
    const version = activeVersion();
    input.disabled = true;
    try {
      await bridge("finance_set_budget_amount", {
        p_budget_version_id: version.id, p_budget_line_id: input.dataset.lineId,
        p_request_key: requestKey(), p_period_start: input.dataset.period, p_amount: Number(input.value || 0)
      });
      setMessage("Monto guardado en Instituva.", "success");
    } catch (error) {
      setMessage(error.message || "No se pudo guardar el monto.", "error");
    } finally {
      input.disabled = false;
    }
  }

  gate.hidden = false;
  module.hidden = true;
  if (!getSupabaseSession()?.access_token) {
    gate.querySelector("[data-finance-login-message]").textContent = "Finanzas requiere una sesión activa.";
    return;
  }
  if (!hasPermission("finance.read")) {
    gate.querySelector("[data-finance-login-message]").textContent = "Su cuenta no tiene permiso finance.read.";
    return;
  }
  const sensitiveGate = bindSensitiveModuleGate({
    moduleId: "finance", permission: "finance.read", gate, content: module, loginForm,
    loginMessage, loginFallbackLink: loginFallback,
    async onUnlock() {
      try { await refresh(); }
      catch (error) { setSync("error", "Instituva no disponible", "No se mostraron datos alternos."); setMessage(error.message || "No se pudo consultar el presupuesto.", "error"); }
    }
  });
  sensitiveGate.init();
}

function bindExecutiveDirectionModule() {
  const gate = document.querySelector("[data-executive-gate]");
  const launch = document.querySelector("[data-executive-launch]");
  const loginForm = document.querySelector("[data-executive-login]");
  const loginMessage = document.querySelector("[data-executive-gate-message]");
  const launchLink = document.querySelector("[data-executive-instituva-launch]");
  const loginFallback = document.querySelector("[data-executive-login-fallback]");
  if (!gate || !launch) return;

  bindSensitiveModuleGate({
    moduleId: "executive_direction",
    permission: "executive.case.read",
    gate,
    content: launch,
    loginForm,
    loginMessage,
    loginFallbackLink: loginFallback,
    async onUnlock() {
      if (launchLink && typeof instituvaAppUrl === "function") {
        launchLink.setAttribute("href", instituvaAppUrl("/administracion/direccion-ejecutiva"));
        launchLink.setAttribute("rel", "noopener noreferrer");
      }
    }
  }).init();
}

function puertoRicoToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Puerto_Rico", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function shiftIsoDate(iso, days) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function monthEnd(iso) {
  const [year, month] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function attendancePeriodBounds(kind, anchor) {
  const [year, month, day] = anchor.split("-").map(Number);
  const pad = (value) => String(value).padStart(2, "0");
  if (kind === "day") return { from: anchor, to: anchor };
  if (kind === "week") {
    const date = new Date(Date.UTC(year, month - 1, day));
    const mondayOffset = (date.getUTCDay() + 6) % 7;
    const from = shiftIsoDate(anchor, -mondayOffset);
    return { from, to: shiftIsoDate(from, 6) };
  }
  if (kind === "month") {
    const from = `${year}-${pad(month)}-01`;
    return { from, to: `${year}-${pad(month)}-${pad(monthEnd(anchor))}` };
  }
  if (kind === "semimonth") {
    if (day <= 15) return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-15` };
    return { from: `${year}-${pad(month)}-16`, to: `${year}-${pad(month)}-${pad(monthEnd(anchor))}` };
  }
  return null;
}

function stepAttendancePeriod(kind, bounds, direction) {
  if (kind === "week") return attendancePeriodBounds("week", shiftIsoDate(bounds.from, direction * 7));
  if (kind === "month") return attendancePeriodBounds("month", shiftIsoDate(bounds.from, direction > 0 ? 32 : -1));
  if (kind === "semimonth") {
    if (direction < 0) return attendancePeriodBounds("semimonth", shiftIsoDate(bounds.from, -1));
    return attendancePeriodBounds("semimonth", shiftIsoDate(bounds.to, 1));
  }
  return bounds;
}

function bindReportsModule() {
  const gate = document.querySelector("[data-reports-gate]");
  const module = document.querySelector("[data-reports-module]");
  const loginForm = document.querySelector("[data-reports-login]");
  const loginMessage = document.querySelector("[data-reports-login-message]");
  const loginFallback = document.querySelector("[data-reports-login-fallback]");
  if (!gate || !module) return;

  bindSensitiveModuleGate({
    moduleId: "reports",
    permission: "attendance.history.read",
    gate,
    content: module,
    loginForm,
    loginMessage,
    loginFallbackLink: loginFallback,
    onUnlock: () => {
      bindTodayStaffStatus();
      bindAttendanceHistory();
      showExistingPayroll();
    }
  }).init();
}

function showExistingPayroll() {
  const host = document.querySelector("[data-payroll-host]");
  if (!host || host.dataset.mounted === "1" || typeof renderPayrollActualShell !== "function") return;
  host.dataset.mounted = "1";
  host.innerHTML = renderPayrollActualShell();
  host.querySelector("[data-payroll-assign]")?.remove();
  host.querySelector("[data-payroll-assignments]")?.remove();
  if (host.querySelector("[data-payroll-actual]") && typeof bindPayrollActual === "function") bindPayrollActual();
}

function renderAttendanceShell() {
  return `
    <div class="attendance-period" data-attendance-period>
      <div class="form-row">
        <label class="field"><span>Período</span>
          <select name="attendancePeriod">
            <option value="day" selected>Diario</option>
            <option value="week">Semanal</option>
            <option value="semimonth">Quincenal</option>
            <option value="month">Mensual</option>
            <option value="custom">Personalizado</option>
          </select>
        </label>
        <label class="field"><span>Personal</span>
          <select name="includeFormer">
            <option value="0" selected>Solo empleados activos</option>
            <option value="1">Incluir exempleados</option>
          </select>
        </label>
        <label class="field" data-period-anchor><span>Fecha</span><input type="date" name="anchor"></label>
        <label class="field" data-period-custom hidden><span>Fecha inicial</span><input type="date" name="from"></label>
        <label class="field" data-period-custom hidden><span>Fecha final</span><input type="date" name="to"></label>
      </div>
      <div class="attendance-period-nav" data-period-nav>
        <button class="button secondary" type="button" data-period-step="-1">Período anterior</button>
        <button class="button secondary" type="button" data-period-today>Período actual</button>
        <button class="button secondary" type="button" data-period-step="1">Período siguiente</button>
      </div>
      <p class="page-kicker" data-period-label></p>
    </div>
    <div data-today-staff>
      <div class="panel-heading-inline">
        <div>
          <p class="page-kicker">Asistencia</p>
          <h3>Estado del personal hoy</h3>
          <p>Empleados activos con turno programado hoy, en hora de Puerto Rico.</p>
        </div>
        <button class="button secondary" type="button" data-today-refresh>Actualizar</button>
      </div>
      <div class="attendance-summary is-five" data-today-summary></div>
      <p class="form-message" data-today-message></p>
      <div class="table-wrap attendance-table-wrap">
        <table class="data-table attendance-table">
          <thead><tr><th>Empleado</th><th>Entrada</th><th>Estado actual</th><th>Inicio de almuerzo</th><th>Regreso</th><th>Salida</th><th>Horas trabajadas hoy</th></tr></thead>
          <tbody data-today-body><tr><td colspan="7">Cargando estado de hoy...</td></tr></tbody>
        </table>
      </div>
    </div>
    <div data-attendance-history hidden>
      <p class="form-message" data-history-message></p>
      <div class="table-wrap attendance-table-wrap">
        <table class="data-table attendance-table">
          <thead><tr><th>Empleado</th><th>Días programados</th><th>Días con ponches</th><th>Horas regulares</th><th>Horas extra aprobadas</th><th>Tardanzas</th><th>Incidencias</th><th>Correcciones</th><th></th></tr></thead>
          <tbody data-history-body><tr><td colspan="9">Seleccione un período.</td></tr></tbody>
        </table>
      </div>
      <div data-punch-editor hidden></div>
    </div>`;
}

function bindAttendanceHistory() {
  const root = document.querySelector("[data-attendance-period]");
  const today = document.querySelector("[data-today-staff]");
  const history = document.querySelector("[data-attendance-history]");
  if (!root || !today || !history || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  const period = root.querySelector("[name=attendancePeriod]");
  const includeFormerInput = root.querySelector("[name=includeFormer]");
  const anchor = root.querySelector("[name=anchor]");
  const fromInput = root.querySelector("[name=from]");
  const toInput = root.querySelector("[name=to]");
  const label = root.querySelector("[data-period-label]");
  const nav = root.querySelector("[data-period-nav]");
  const message = history.querySelector("[data-history-message]");
  const body = history.querySelector("[data-history-body]");
  const statusLabel = { COMPLETA: "Completa", INCOMPLETA: "Incompleta", "SIN PONCHAR": "Sin ponchar", INCONSISTENCIA: "Inconsistencia", "EN CURSO": "En curso" };
  const heading = history.querySelector("thead tr");
  const periodColumns = heading.innerHTML;
  const dayColumns = ["Empleado", "Entrada", "Salida almuerzo", "Regreso", "Salida", "Horas regulares", "Horas extra aprobadas", "Estado", "Corrección"].map((name) => `<th>${name}</th>`).join("");
  let latestLoad = 0;
  let bounds = null;
  const hours = (minutes) => {
    const total = Math.max(0, Math.round(Number(minutes) || 0));
    return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")} min`;
  };
  const clock = (value) => value ? formatPortalDate(value, { hour: "numeric", minute: "2-digit" }) : "—";
  const title = (range) => {
    const text = new Intl.DateTimeFormat("es-PR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
    const start = text.format(new Date(`${range.from}T12:00:00Z`));
    const end = text.format(new Date(`${range.to}T12:00:00Z`));
    return range.from === range.to ? start : `${start} – ${end}`;
  };
  const canCorrect = hasPermission("attendance.punches.correct");
  const canExclude = hasPermission("attendance.exclusions.manage");
  const excludedMark = "EXCLUIDO — NO COMPUTA";
  const exclusionMotives = [["", "Seleccione un motivo"], ["system_test", "Prueba del sistema"], ["duplicate_punch", "Ponche duplicado"], ["mistaken_punch", "Ponche realizado por error"], ["incorrect_admin_record", "Registro administrativo incorrecto"], ["other", "Otro"]];
  const punchTime = (value) => value ? new Intl.DateTimeFormat("en-GB", { timeZone: "America/Puerto_Rico", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value)) : "";
  const shownTime = (value, excluded) => `${clock(value)}${value && excluded ? ` <span class="attendance-excluded">${excludedMark}</span>` : ""}`;
  const renderDays = (days, employeeId, employeeLabel) => days.map((day) => {
    const shiftButton = canExclude && day.shift_id
      ? `<button class="button secondary" type="button" data-shift-exclusion data-shift="${safeHtml(day.shift_id)}" data-action="${day.shift_excluded ? "restore" : "exclude"}">${day.shift_excluded ? "Restaurar jornada" : "Excluir jornada"}</button>`
      : "";
    const status = day.shift_excluded
      ? `<span class="attendance-excluded">${excludedMark}</span>${day.status === "INCONSISTENCIA" ? " · Inconsistencia" : ""}`
      : `${safeHtml(statusLabel[day.status] || day.status)}${day.late ? " · Tardanza" : ""}`;
    return `<tr><td>${employeeLabel ?? safeHtml(day.shift_date)}</td><td>${shownTime(day.clock_in, day.clock_in_excluded)}</td><td>${shownTime(day.lunch_out, day.lunch_out_excluded)}</td><td>${shownTime(day.lunch_in, day.lunch_in_excluded)}</td><td>${shownTime(day.clock_out, day.clock_out_excluded)}</td><td>${hours(day.regular_minutes)}</td><td>${hours(day.approved_overtime_minutes)}</td><td>${status}</td><td>${day.corrected ? "Corregido" : "—"}${canCorrect || canExclude ? ` <button class="button secondary" type="button" data-punch-edit data-employee="${safeHtml(employeeId)}" data-date="${safeHtml(day.shift_date)}">Revisar / Editar ponches</button>` : ""}${day.corrected ? ` <button class="button secondary" type="button" data-punch-history data-employee="${safeHtml(employeeId)}" data-date="${safeHtml(day.shift_date)}">Ver historial</button>` : ""} ${shiftButton}</td></tr>`;
  }).join("");
  const render = (payload, statusById, includeFormer) => {
    const rows = Array.isArray(payload?.employees) ? payload.employees : [];
    const personLabel = (row) => {
      const name = safeHtml(row.name || "Empleado");
      if (!includeFormer) return name;
      const status = String(statusById.get(row.employee_id) || "").toLowerCase();
      const label = status === "activo" || status === "active" ? "Activo" : status ? "Exempleado" : "Estado no disponible";
      return `${name} <span class="status-badge">${label}</span>`;
    };
    if (period.value === "day") {
      body.innerHTML = rows.map((row) => renderDays(row.days || [], row.employee_id, personLabel(row))).join("") || '<tr><td colspan="9">No hay jornadas registradas para esta fecha.</td></tr>';
    } else {
      body.innerHTML = rows.length ? rows.map((row) => `<tr data-history-employee="${safeHtml(row.employee_id)}"><td><strong>${personLabel(row)}</strong></td><td>${row.scheduled_days}</td><td>${row.days_with_punches}</td><td>${hours(row.regular_minutes)}</td><td>${hours(row.approved_overtime_minutes)}</td><td>${row.late_days}</td><td>${row.incident_days}</td><td>${row.corrected_days}</td><td><button class="button secondary" type="button" data-history-open>Ver días</button></td></tr><tr hidden data-history-detail="${safeHtml(row.employee_id)}"><td colspan="9"><table class="data-table"><thead><tr><th>Fecha</th><th>Entrada</th><th>Salida almuerzo</th><th>Regreso</th><th>Salida</th><th>Horas regulares</th><th>Horas extra aprobadas</th><th>Estado</th><th>Corrección</th></tr></thead><tbody>${renderDays(row.days || [], row.employee_id)}</tbody></table></td></tr>`).join("") : `<tr><td colspan="9">No hay turnos programados en este período.</td></tr>`;
    }
    body.querySelectorAll("[data-history-open]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.closest("[data-history-employee]").dataset.historyEmployee;
        const detail = body.querySelector(`[data-history-detail="${id}"]`);
        detail.hidden = !detail.hidden;
      });
    });
    body.querySelectorAll("[data-punch-edit], [data-punch-history]").forEach((button) => {
      button.addEventListener("click", () => openPunchEditor(button.dataset.employee, button.dataset.date, button.hasAttribute("data-punch-history")));
    });
    body.querySelectorAll("[data-shift-exclusion]").forEach((button) => {
      button.addEventListener("click", () => applyExclusion(button.dataset.shift, null, button.dataset.action));
    });
  };
  const editor = history.querySelector("[data-punch-editor]");
  const punchError = (error) => {
    const text = error.message || "";
    if (text.includes("ATTENDANCE_CHANGED_RELOAD")) return "Los ponches cambiaron. Vuelva a abrir la jornada.";
    if (text.includes("OVERTIME_DECISION_CONFLICT")) return "La salida no coincide con una decisión de horas extra ya tomada.";
    if (text.includes("INVALID_CORRECTION_SEQUENCE")) return "La secuencia de ponches no es válida.";
    if (text.includes("LUNCH_PAIR_INCOMPLETE")) return "El almuerzo debe tener salida y regreso, o ninguno de los dos.";
    if (text.includes("REASON_REQUIRED")) return "Seleccione un motivo.";
    if (text.includes("REASON_NOT_ALLOWED")) return "El motivo no es válido.";
    if (text.includes("EXPLANATION_REQUIRED")) return "Escriba la explicación.";
    if (text.includes("AUTHORIZER_REQUIRED")) return "Seleccione su cargo.";
    if (text.includes("AUTHORIZER_NOT_FOUND")) return "La persona que autoriza no pertenece a este museo.";
    if (text.includes("TIME_ENTRY_AMBIGUOUS") || text.includes("TIME_ENTRY_NOT_RECONCILABLE")) return "No se pudo conciliar el fichaje. No se guardó ningún cambio.";
    if (text.includes("TIME_ENTRY_OPEN_CONFLICT")) return "Restaurar dejaría dos fichajes abiertos. No se guardó ningún cambio.";
    if (text.includes("PENDING_CORRECTION")) return "Hay una corrección pendiente en esta jornada. Decídala antes de excluir.";
    if (text.includes("EXCLUSION_ACTIVE")) return "La jornada o el ponche está excluido.";
    if (text.includes("INVALID_EXCLUSION_SEQUENCE")) return "Esa exclusión dejaría una secuencia de ponches inválida. No se guardó ningún cambio.";
    if (text.includes("ALREADY_EXCLUDED")) return "Ya está excluido.";
    if (text.includes("NOT_EXCLUDED")) return "No está excluido.";
    if (text.includes("SHIFT_EXCLUDED")) return "La jornada está excluida. Restaure la jornada primero.";
    return text || "No se pudo guardar la corrección.";
  };
  const askExclusion = () => new Promise((resolve) => {
    let form = history.querySelector("[data-exclusion-form]");
    if (!form) {
      form = document.createElement("form");
      form.className = "punch-correct-form";
      form.dataset.exclusionForm = "";
      form.innerHTML = `<h3>Excluir o restaurar</h3><label class="field"><span>Motivo</span><select name="motive">${exclusionMotives.map(([value, label]) => `<option value="${safeHtml(value)}">${safeHtml(label)}</option>`).join("")}</select></label><label class="field"><span>Explicación</span><textarea name="explanation"></textarea></label><div class="attendance-period-nav"><button class="button" type="submit">Confirmar</button><button class="button secondary" type="button" data-exclusion-cancel>Cancelar</button></div><p class="form-message" data-exclusion-message></p>`;
      history.appendChild(form);
    }
    form.hidden = false;
    form.motive.value = "";
    form.explanation.value = "";
    const note = form.querySelector("[data-exclusion-message]");
    note.textContent = "";
    note.className = "form-message";
    form.querySelector("[data-exclusion-cancel]").onclick = () => { form.hidden = true; resolve(null); };
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!form.motive.value) { note.textContent = "Seleccione un motivo."; note.className = "form-message error"; return; }
      if (form.motive.value === "other" && !form.explanation.value.trim()) { note.textContent = "Escriba la explicación."; note.className = "form-message error"; return; }
      form.hidden = true;
      resolve({ motive: form.motive.value, explanation: form.explanation.value.trim() });
    };
  });
  const applyExclusion = async (shiftId, eventId, action, employeeId, shiftDate) => {
    const answer = await askExclusion();
    if (!answer || !shiftId) return;
    message.textContent = "Guardando...";
    try {
      await setAttendanceExclusion(shiftId, eventId, action, answer.motive, answer.explanation);
      message.textContent = action === "restore" ? "Restauración guardada." : "Exclusión guardada.";
      message.className = "form-message success";
      await load();
      if (employeeId && shiftDate) await openPunchEditor(employeeId, shiftDate, false);
    } catch (error) {
      message.textContent = punchError(error);
      message.className = "form-message error";
    }
  };
  const openPunchEditor = async (employeeId, shiftDate, historyOnly) => {
    editor.hidden = false;
    editor.innerHTML = "<p>Cargando jornada...</p>";
    try {
      const detail = historyOnly
        ? await fetchShiftPunchHistory(employeeId, shiftDate)
        : await fetchShiftPunchEditor(employeeId, shiftDate);
      const authorizers = !historyOnly && canCorrect ? await fetchAttendanceCorrectionAuthorizers() : [];
      const events = detail.events || {};
      const fields = [["clock_in", "Entrada"], ["lunch_out", "Salida almuerzo"], ["lunch_in", "Regreso"], ["clock_out", "Salida"]];
      const motives = [["", "Seleccione un motivo"], ["missed_clock_in", "No ponchó en la hora de entrada laboral"], ["missed_lunch_out", "No ponchó en la salida del período de almuerzo"], ["missed_lunch_in", "No ponchó en la entrada del período de almuerzo"], ["missed_clock_out", "No ponchó en la hora de salida"], ["other", "Otro"]];
      const motiveLabel = Object.fromEntries(motives.filter(([value]) => value));
      const punchLabel = Object.fromEntries(fields);
      const historyRows = (detail.history || []).map((item) => `<tr><td>${safeHtml(punchLabel[item.event_type] || item.event_type || "—")}</td><td>${clock(item.original_at)}</td><td>${clock(item.corrected_at)}</td><td>${safeHtml(motiveLabel[item.motive] || "—")}</td><td>${safeHtml(item.explanation || "—")}</td><td>${safeHtml(item.authorized_by || "—")}</td><td>${safeHtml(item.corrected_by || "—")}</td><td>${clock(item.corrected_on)}</td></tr>`).join("");
      const authorizerOptions = [`<option value="">Seleccione su cargo</option>`].concat((authorizers || []).map((person) => `<option value="${safeHtml(person.id)}" data-role="${safeHtml(person.role)}">${safeHtml(employeeAccessLabel(person.role))} · ${safeHtml(person.name || "Empleado")}</option>`)).join("");
      const punchButtons = canExclude && !historyOnly && !detail.shift_excluded
        ? fields.filter(([key]) => events[key]?.id).map(([key, name]) => `<button class="button secondary" type="button" data-event-exclusion data-event="${safeHtml(events[key].id)}" data-action="${events[key].excluded ? "restore" : "exclude"}">${events[key].excluded ? "Restaurar ponche" : "Excluir ponche"} · ${safeHtml(name)}</button>`).join("")
        : "";
      editor.innerHTML = `<h3>${historyOnly ? "Historial de ponches" : "Revisar / Editar ponches"}</h3><p>${safeHtml(shiftDate)} · Programado ${clock(detail.starts_at)} – ${clock(detail.ends_at)}</p>${detail.shift_excluded ? `<p class="attendance-excluded">${excludedMark}</p>` : ""}${historyOnly || !canCorrect ? "" : `<form class="punch-correct-form" data-punch-form><div class="form-row">${fields.map(([key, name]) => `<label class="field"><span>${name}${events[key]?.excluded ? ` <span class="attendance-excluded">${excludedMark}</span>` : ""}</span><input type="time" name="${key}" value="${punchTime(events[key]?.occurred_at)}" data-event-id="${safeHtml(events[key]?.id || "")}" data-original="${punchTime(events[key]?.occurred_at)}"${events[key]?.excluded ? " disabled" : ""}></label>`).join("")}</div><label class="field"><span>Motivo</span><select name="motive">${motives.map(([value, label]) => `<option value="${safeHtml(value)}">${safeHtml(label)}</option>`).join("")}</select></label><label class="field"><span>Explicación</span><textarea name="explanation"></textarea></label><label class="field"><span>Firmar con mi cargo</span><select required name="authorizedBy">${authorizerOptions}</select></label><div class="attendance-period-nav"><button class="button" type="submit">Guardar corrección</button><button class="button secondary" type="button" data-punch-cancel>Cancelar</button></div><p class="form-message" data-punch-message></p></form>`}${punchButtons ? `<div class="attendance-period-nav">${punchButtons}</div>` : ""}<div class="punch-history-wrap"><table class="data-table"><thead><tr><th>Ponche</th><th>Original</th><th>Corregido</th><th>Motivo</th><th>Explicación</th><th>Autorizado por</th><th>Corregido por</th><th>Fecha y hora</th></tr></thead><tbody>${historyRows || "<tr><td colspan=\"8\">Sin correcciones anteriores.</td></tr>"}</tbody></table></div>`;
      editor.querySelector("[data-punch-cancel]")?.addEventListener("click", () => { editor.hidden = true; });
      editor.querySelectorAll("[data-event-exclusion]").forEach((button) => {
        button.addEventListener("click", () => applyExclusion(detail.shift_id, button.dataset.event, button.dataset.action, employeeId, shiftDate));
      });
      editor.querySelector("[data-punch-form]")?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const note = form.querySelector("[data-punch-message]");
        const cleared = fields.some(([key]) => {
          const input = form.querySelector(`[name=${key}]`);
          return Boolean(input.dataset.original) && !input.value;
        });
        if (cleared) {
          note.textContent = "Para que un ponche deje de computar, use Excluir ponche.";
          note.className = "form-message error";
          return;
        }
        const changes = fields.flatMap(([key]) => {
          const input = form.querySelector(`[name=${key}]`);
          if (!input.value || input.value === input.dataset.original) return [];
          return [{ event_type: key, occurred_at: new Date(`${shiftDate}T${input.value}:00-04:00`).toISOString(), expected_event_id: input.dataset.eventId || null }];
        });
        if (!changes.length) { note.textContent = "No hay cambios para guardar."; return; }
        if (!form.motive.value) {
          note.textContent = "Seleccione un motivo.";
          note.className = "form-message error";
          return;
        }
        if (form.motive.value === "other" && !form.explanation.value.trim()) {
          note.textContent = "Escriba la explicación.";
          note.className = "form-message error";
          return;
        }
        if (!form.authorizedBy.value) {
          note.textContent = "Seleccione su cargo.";
          note.className = "form-message error";
          return;
        }
        note.textContent = "Guardando...";
        try {
          await correctShiftAttendancePunches(detail.shift_id, form.motive.value, form.explanation.value.trim(), form.authorizedBy.value, changes, form.authorizedBy.selectedOptions[0].dataset.role);
          note.textContent = "Corrección guardada.";
          await load();
          await openPunchEditor(employeeId, shiftDate, false);
        } catch (error) {
          note.textContent = punchError(error);
          note.className = "form-message error";
        }
      });
    } catch (error) {
      editor.innerHTML = `<p>${safeHtml(punchError(error))}</p>`;
    }
  };
  const load = async () => {
    const request = ++latestLoad;
    const kind = period.value;
    const daily = kind === "day";
    const showToday = daily && anchor.value === puertoRicoToday() && includeFormerInput?.value !== "1";
    today.hidden = !showToday;
    history.hidden = showToday;
    editor.hidden = true;
    heading.innerHTML = daily ? dayColumns : periodColumns;
    body.innerHTML = "";
    message.textContent = "";
    message.className = "form-message";
    nav.hidden = daily || kind === "custom";
    root.querySelector("[data-period-anchor]").hidden = kind === "custom";
    root.querySelectorAll("[data-period-custom]").forEach((field) => { field.hidden = kind !== "custom"; });
    if (showToday) {
      label.textContent = "Hoy";
      return;
    }
    if (daily && !anchor.value) {
      label.textContent = "Seleccione una fecha.";
      return;
    }
    if (!hasPermission("attendance.history.read")) {
      label.textContent = "";
      body.innerHTML = `<tr><td colspan="9">No tiene permiso para consultar el historial.</td></tr>`;
      return;
    }
    if (kind === "custom") {
      bounds = fromInput.value && toInput.value ? { from: fromInput.value, to: toInput.value } : null;
    } else {
      bounds = attendancePeriodBounds(kind, anchor.value || puertoRicoToday());
    }
    if (!bounds?.from || !bounds?.to || bounds.to < bounds.from) {
      label.textContent = "Indique la fecha inicial y la fecha final.";
      return;
    }
    label.textContent = title(bounds);
    message.textContent = "Consultando historial...";
    const includeFormer = includeFormerInput?.value === "1";
    try {
      const history = await fetchAttendanceHistory(bounds.from, bounds.to, includeFormer);
      if (request !== latestLoad) return;
      let statusById = new Map();
      if (includeFormer) {
        try {
          const museumId = (await fetchSupabaseProfile())?.museum_id;
          if (!museumId) throw new Error("museum");
          const people = await supabaseGet(`/rest/v1/employees?select=id,status&museum_id=eq.${encodeURIComponent(museumId)}`);
          statusById = new Map((Array.isArray(people) ? people : []).map((person) => [person.id, person.status]));
        } catch (error) {
          if (request !== latestLoad) return;
          console.error("Historial de asistencia:", error);
          message.textContent = "Historial actualizado. No se pudo distinguir activos de exempleados.";
          message.className = "form-message error";
          render(history, statusById, false);
          return;
        }
      }
      if (request !== latestLoad) return;
      render(history, statusById, includeFormer);
      message.textContent = includeFormer ? "Historial actualizado, con empleados activos y exempleados." : "Historial actualizado.";
      message.className = "form-message success";
    } catch (error) {
      if (request !== latestLoad) return;
      const text = String(error?.message || "");
      console.error("Historial de asistencia:", text);
      body.innerHTML = `<tr><td colspan="9">No se pudo consultar el historial.</td></tr>`;
      message.textContent = text.includes("RANGE_TOO_LONG")
        ? "El período personalizado no puede pasar de 366 días."
        : text.includes("INVALID_PERIOD")
          ? "Indique una fecha inicial y una fecha final válidas."
          : text.includes("FORBIDDEN") || text.includes("42501")
            ? "No tiene permiso para consultar el historial."
            : "No se pudo consultar el historial.";
      message.className = "form-message error";
    }
  };
  anchor.value = puertoRicoToday();
  fromInput.value = puertoRicoToday();
  toInput.value = puertoRicoToday();
  period.addEventListener("change", load);
  includeFormerInput?.addEventListener("change", load);
  anchor.addEventListener("change", load);
  fromInput.addEventListener("change", load);
  toInput.addEventListener("change", load);
  nav.addEventListener("click", (event) => {
    const step = event.target.closest("[data-period-step]");
    const current = event.target.closest("[data-period-today]");
    if (!step && !current) return;
    const kind = period.value;
    const next = current ? attendancePeriodBounds(kind, puertoRicoToday()) : stepAttendancePeriod(kind, bounds || attendancePeriodBounds(kind, anchor.value || puertoRicoToday()), Number(step.dataset.periodStep));
    anchor.value = next.from;
    bounds = next;
    load();
  });
  load();
}

function bindTodayStaffStatus() {
  const root = document.querySelector("[data-today-staff]");
  if (!root || root.dataset.bound === "1") return Promise.resolve();
  root.dataset.bound = "1";
  const summary = root.querySelector("[data-today-summary]");
  const body = root.querySelector("[data-today-body]");
  const message = root.querySelector("[data-today-message]");
  const refreshButton = root.querySelector("[data-today-refresh]");
  const labels = {
    TRABAJANDO: "Trabajando",
    ALMUERZO: "Almuerzo",
    "JORNADA TERMINADA": "Jornada terminada",
    "NO HA PONCHADO": "No ha ponchado",
    INCONSISTENCIA: "Inconsistencia"
  };
  const statusClass = {
    TRABAJANDO: "is-working",
    ALMUERZO: "is-lunch",
    "JORNADA TERMINADA": "is-done",
    "NO HA PONCHADO": "is-absent",
    INCONSISTENCIA: "is-alert"
  };
  let timer = 0;
  let loading = false;
  const clock = (value) => value ? formatPortalDate(value, { hour: "numeric", minute: "2-digit" }) : "—";
  const hours = (minutes) => {
    const total = Math.max(0, Math.round(Number(minutes) || 0));
    return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")} min`;
  };
  const setMessage = (text, type = "") => { message.textContent = text; message.className = `form-message ${type}`.trim(); };
  const render = (rows) => {
    const counts = { TRABAJANDO: 0, ALMUERZO: 0, "JORNADA TERMINADA": 0, "NO HA PONCHADO": 0, INCONSISTENCIA: 0 };
    rows.forEach((row) => { if (counts[row.status] !== undefined) counts[row.status] += 1; });
    summary.innerHTML = [
      ["Trabajando", counts.TRABAJANDO],
      ["En almuerzo", counts.ALMUERZO],
      ["Jornada terminada", counts["JORNADA TERMINADA"]],
      ["No han ponchado", counts["NO HA PONCHADO"]],
      ["Inconsistencias", counts.INCONSISTENCIA]
    ].map(([label, value]) => `<article><span>${label}</span><strong>${value}</strong></article>`).join("");
    body.innerHTML = rows.length ? rows.map((row) => `<tr><td><strong>${safeHtml(row.name || "Empleado")}</strong></td><td>${clock(row.clock_in)}</td><td><span class="attendance-status ${statusClass[row.status] || ""}">${safeHtml(labels[row.status] || row.status)}</span></td><td>${clock(row.lunch_out)}</td><td>${clock(row.lunch_in)}</td><td>${clock(row.clock_out)}</td><td>${hours(row.worked_minutes)}</td></tr>`).join("") : `<tr><td colspan="7">No hay empleados activos con turno programado para hoy.</td></tr>`;
  };
  const load = async () => {
    if (loading) return;
    if (!hasPermission("attendance.today.read")) {
      body.innerHTML = `<tr><td colspan="7">Esta cuenta no tiene la consulta del estado de hoy.</td></tr>`;
      setMessage("");
      return;
    }
    loading = true;
    refreshButton.disabled = true;
    try {
      render(await fetchTodayStaffStatus());
      setMessage("Estado actualizado.", "success");
    } catch (error) {
      body.innerHTML = `<tr><td colspan="7">No se pudo consultar el estado de hoy.</td></tr>`;
      setMessage(error.message || "No se pudo consultar el estado de hoy.", "error");
    } finally {
      loading = false;
      refreshButton.disabled = false;
    }
  };
  refreshButton.addEventListener("click", load);
  window.addEventListener("pagehide", () => { window.clearInterval(timer); timer = 0; }, { once: true });
  timer = window.setInterval(() => {
    if (!root.isConnected) {
      window.clearInterval(timer);
      timer = 0;
      return;
    }
    load();
  }, 60000);
  return load();
}

async function bindEmployeeProfile() {
  const profileCard = document.querySelector(".employee-profile");
  if (!profileCard) return;

  if (!canManageEmployees() && !hasPermission("roles.assign")) {
    profileCard.innerHTML = `
      <div class="module-placeholder">
        <span class="module-icon theme-red" data-icon="shield"></span>
        <h3>Acceso restringido</h3>
        <p>El perfil administrativo de empleados solo está disponible para usuarios Ejecutivos y Administradores.</p>
        <a class="button secondary" href="dashboard.html">Volver al dashboard</a>
      </div>
    `;
    renderInlineIcons();
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const id = params.get("empleado") || "guillermo-torres";
  let profile = getEmployeeById(id);
  let pendingPhoto = profile.foto || "";
  let profilePhotoReading = false;
  let profilePhotoReadError = false;
  let profileSaving = false;

  const avatar = document.querySelector("[data-profile-avatar]");
  const name = document.querySelector("[data-profile-name]");
  const position = document.querySelector("[data-profile-position]");
  const photo = document.querySelector("[data-employee-photo]");
  const photoInput = document.querySelector("[data-employee-photo-input]");
  const photoRemove = document.querySelector("[data-employee-photo-remove]");
  const photoMessage = document.querySelector("[data-employee-photo-message]");
  const saveButton = document.querySelector("[data-profile-save]");
  const profileMessage = document.querySelector("[data-profile-message]");
  const accessCard = document.querySelector("[data-employee-access]");
  const accessEmail = document.querySelector("[data-access-email]");
  const accessStatus = document.querySelector("[data-access-status]");
  const accessLastInvitation = document.querySelector("[data-access-last-invitation]");
  const accessLastSignIn = document.querySelector("[data-access-last-sign-in]");
  const accessMessage = document.querySelector("[data-access-message]");
  const accessInviteButton = document.querySelector("[data-access-invite]");
  const accessRecoveryButton = document.querySelector("[data-access-recovery]");
  const accessDeactivateButton = document.querySelector("[data-access-deactivate]");
  const accessReactivateButton = document.querySelector("[data-access-reactivate]");
  let accessState = null;
  let accessResendButton = null;
  let invitationLinkVerified = false;

  const setProfileMessage = (text, type = "") => {
    if (!profileMessage) return;
    profileMessage.textContent = text;
    profileMessage.className = `form-message ${type}`.trim();
  };

  let invitationRepairOnly = false;
  let invitationRequestId = null;
  const formatAccessDate = (value) => {
    if (!value) return "No disponible";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "No disponible" : date.toLocaleString("es-PR", { dateStyle: "medium", timeStyle: "short" });
  };

  const setAccessMessage = (text, type = "") => {
    if (!accessMessage) return;
    accessMessage.textContent = text;
    accessMessage.className = `form-message ${type}`.trim();
  };

  const renderAccessState = () => {
    if (accessResendButton) accessResendButton.hidden = true;
    if (!accessCard) return;
    const canInvite = hasPermission("users.invite") && profile.source === "supabase";
    const canDeactivate = hasPermission("users.deactivate") && profile.source === "supabase";
    accessCard.hidden = !(canInvite || canDeactivate);
    if (accessCard.hidden) return;

    const labels = {
      no_account: "Sin cuenta",
      incomplete_record: "Expediente pendiente de completar",
      link_pending: "Vinculación pendiente",
      verification_required: "Envío pendiente de verificar",
      review_required: "Identidad pendiente de revisión",
      invitation_pending: "Invitación pendiente",
      password_setup_pending: "Creación de contraseña pendiente",
      active: "Activo",
      deactivated: "Desactivado"
    };
    if (accessEmail) accessEmail.textContent = accessState?.email || profile.correo || "No disponible";
    if (accessStatus) accessStatus.textContent = labels[accessState?.status] || "No disponible";
    if (accessLastInvitation) accessLastInvitation.textContent = formatAccessDate(accessState?.last_invitation_at);
    if (accessLastSignIn) accessLastSignIn.textContent = formatAccessDate(accessState?.last_sign_in_at);

    [accessInviteButton, accessRecoveryButton, accessDeactivateButton, accessReactivateButton].forEach((button) => {
      if (button) button.hidden = true;
    });
    if (invitationRepairOnly && canInvite && accessInviteButton && !accessState) {
      accessInviteButton.hidden = false;
      accessInviteButton.textContent = "Verificar / reparar vinculación";
    }
    if (!accessState) return;
    if (["incomplete_record", "no_account"].includes(accessState.status) && canInvite && accessInviteButton) {
      accessInviteButton.hidden = false;
      accessInviteButton.disabled = accessState.can_invite !== true;
      accessInviteButton.textContent = invitationRepairOnly ? "Verificar / reparar vinculación" : "Enviar invitación";
    } else if (["invitation_pending", "link_pending", "verification_required"].includes(accessState.status) && canInvite && accessInviteButton) {
      accessInviteButton.hidden = false;
      accessInviteButton.disabled = false;
      accessInviteButton.textContent = "Verificar / reparar vinculación";
      if (accessResendButton) accessResendButton.hidden = !(invitationLinkVerified && accessState.status === "invitation_pending");
    } else if (["active","password_setup_pending"].includes(accessState.status)) {
      if (canInvite && accessRecoveryButton) accessRecoveryButton.hidden = false;
      if (canDeactivate && accessDeactivateButton) accessDeactivateButton.hidden = false;
    } else if (accessState.status === "deactivated" && canDeactivate && accessReactivateButton) {
      accessReactivateButton.hidden = false;
    }
  };

  const loadAccessState = async () => {
    if (!accessCard || profile.source !== "supabase" || !(hasPermission("users.invite") || hasPermission("users.deactivate"))) return;
    accessCard.hidden = false;
    setAccessMessage("Consultando acceso seguro…");
    try {
      accessState = await fetchSupabaseEmployeeAccess(profile.id);
      invitationRepairOnly = ["invitation_pending", "link_pending", "verification_required"].includes(accessState.status);
      renderAccessState();
      const missing = accessState.missing_fields || [];
      setAccessMessage(accessState.status === "incomplete_record"
        ? `Puede guardar el expediente antes de invitar. Complete y guarde: ${missing.map(field => field === "email" ? "correo institucional" : "nivel solicitado").join(" y ")}.`
        : accessState.status === "review_required" ? "Revise el correo y el vínculo de identidad con Administración antes de enviar un enlace."
        : accessState.status === "verification_required" ? "Existe un intento de envío sin confirmación. Verifique la vinculación antes de considerar otro envío." : "");
    } catch (error) {
      accessState = null;
      renderAccessState();
      setAccessMessage("No se pudo consultar el acceso. Inténtelo más tarde.", "error");
    }
  };

  bindEmployeeCompensation(profileCard).load(profile);
  if (avatar) avatar.textContent = profile.avatar || employeeInitials(profile);
  if (name) name.textContent = employeeDisplayName(profile);
  if (position) position.textContent = profile.posicion;
  renderAccessState();
  loadAccessState();

  document.querySelectorAll("[data-profile-field]").forEach((field) => {
    const value = profile[field.dataset.profileField] || "";
    field.value = value;
  });

  const levelField = document.querySelector('[data-profile-field="acceso"]');
  let serverLevel;
  let serverLevelConflict = false;
  if (levelField) levelField.disabled = true;
  if (saveButton) saveButton.disabled = true;
  try {
    const level = await fetchSupabaseEmployeeLevel(profile.id);
    serverLevel = level.role;
    serverLevelConflict = level.conflicting;
    const levelHint = document.querySelector("[data-employee-level-state]");
    if (levelHint) levelHint.textContent = level.source === "saved_employee_level"
      ? "Nivel solicitado para una futura invitación. Sin permiso efectivo: no hay perfil vinculado."
      : "Categoría verificada en el servidor. Define módulos y permisos específicos; conserva el rol técnico de la cuenta.";
    profile.acceso = employeeAccessLabel(serverLevel);
    if (levelField) {
      setEmployeeCategorySelection(levelField, serverLevel);
      levelField.disabled = !hasPermission("roles.assign");
    }
    if (saveButton) saveButton.disabled = false;
    if (level.conflicting) setProfileMessage("El servidor contiene varios niveles; seleccione el nivel que debe conservarse.", "error");
  } catch (error) {
    setProfileMessage("No se pudo verificar el nivel del servidor: " + error.message, "error");
  }

  const showPhoto = (photoData) => {
    if (!photo || !avatar) return;
    if (photoData) {
      photo.src = photoData;
      photo.hidden = false;
      avatar.hidden = true;
      if (photoRemove) photoRemove.hidden = false;
      if (photoMessage) photoMessage.textContent = "Foto lista para guardar con el perfil.";
      return;
    }

    photo.removeAttribute("src");
    photo.hidden = true;
    avatar.hidden = false;
    if (photoRemove) photoRemove.hidden = true;
    if (photoMessage) photoMessage.textContent = "La foto servirá como identificación visual del récord del empleado.";
  };

  showPhoto(profile.foto || "");

  if (photoInput) {
    photoInput.addEventListener("change", () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;

      if (!file.type.startsWith("image/")) {
        if (photoMessage) photoMessage.textContent = "Seleccione un archivo de imagen valido.";
        photoInput.value = "";
        return;
      }

      profilePhotoReading = true;
      profilePhotoReadError = false;
      const reader = new FileReader();
      reader.addEventListener("error", () => {
        profilePhotoReading = false;
        profilePhotoReadError = true;
        setProfileMessage("No se pudo leer la fotografía. Vuelva a seleccionarla.", "error");
      });
      reader.addEventListener("load", () => {
        profilePhotoReading = false;
        pendingPhoto = reader.result;
        showPhoto(pendingPhoto);
        setProfileMessage("Fotografía lista. Presione Guardar cambios para conservarla.");
      });
      reader.readAsDataURL(file);
    });
  }

  if (photoRemove) {
    photoRemove.addEventListener("click", () => {
      pendingPhoto = "";
      if (photoInput) photoInput.value = "";
      showPhoto("");
      setProfileMessage("Fotografía removida. Presione Guardar cambios para conservar el cambio.");
    });
  }

  // The existing panel gets a separate explicit resend action; repair never sends.
  accessResendButton = accessInviteButton ? document.createElement("button") : null;
  if (accessResendButton) {
    accessResendButton.type = "button";
    accessResendButton.className = accessInviteButton.className;
    accessResendButton.textContent = "Reenviar invitación";
    accessResendButton.hidden = true;
    accessInviteButton.insertAdjacentElement("afterend", accessResendButton);
  }
  const runInvitationAction = async (action) => {
    if (accessInviteButton?.disabled) return;
    const prompts = {
      invite: "Se enviará una invitación solo si no existe una anterior. ¿Desea continuar?",
      repair: "Se verificará y reparará la vinculación sin enviar correo. ¿Desea continuar?",
      resend: "Se enviará un nuevo enlace de invitación. El enlace anterior dejará de funcionar; la vigencia se indica en el correo. ¿Desea continuar?"
    };
    if (!window.confirm(prompts[action])) return;
    accessInviteButton.disabled = true;
    if (accessResendButton) accessResendButton.disabled = true;
    invitationRequestId ||= crypto.randomUUID();
    setAccessMessage(action === "repair" ? "Verificando vinculación..." : "Procesando invitación...");
    try {
      const result = action === "resend"
        ? await resendSupabaseEmployeeInvitation(profile.id, invitationRequestId)
        : await inviteSupabaseEmployee(profile.id, action, invitationRequestId);
      invitationRepairOnly = result.code !== "invite_failed" || action === "repair";
      if (result.code !== "invite_status_unknown") invitationRequestId = null;
      invitationLinkVerified = result.code === "invite_sent_linked";
      await loadAccessState();
      const complete = result.code === "invite_sent_linked";
      if (accessResendButton) accessResendButton.hidden = !(complete && accessState?.status === "invitation_pending" && hasPermission("users.invite"));
      setAccessMessage(result.message, complete ? "success" : "error");
    } catch {
      invitationRepairOnly = true;
      invitationLinkVerified = false;
      renderAccessState();
      if (accessResendButton) accessResendButton.hidden = true;
      setAccessMessage("No se pudo confirmar el resultado. Verifique la vinculación sin reenviar el correo.", "error");
    } finally {
      accessInviteButton.disabled = false;
      if (accessResendButton) accessResendButton.disabled = false;
      renderAccessState();
    }
  };
  accessInviteButton?.addEventListener("click", () => runInvitationAction(
    invitationRepairOnly || accessState?.status === "invitation_pending" ? "repair" : "invite"
  ));
  accessResendButton?.addEventListener("click", () => runInvitationAction("resend"));

  accessRecoveryButton?.addEventListener("click", async () => {
    accessRecoveryButton.disabled = true;
    setAccessMessage("Enviando enlace seguro…");
    try {
      await requestSupabaseEmployeeRecovery(profile.id);
      setAccessMessage("Enlace para cambiar contraseña enviado correctamente.", "success");
    } catch (error) {
      setAccessMessage(error.message || "No se pudo enviar el enlace.", "error");
    } finally {
      accessRecoveryButton.disabled = false;
    }
  });

  accessDeactivateButton?.addEventListener("click", async () => {
    if (!window.confirm(`Se desactivará exclusivamente el acceso al sistema de ${employeeDisplayName(profile)}. ¿Desea continuar?`)) return;
    accessDeactivateButton.disabled = true;
    setAccessMessage("Desactivando acceso…");
    try {
      await deactivateSupabaseEmployeeAccess(profile.id);
      await loadAccessState();
      setAccessMessage("Acceso desactivado. El expediente laboral no fue modificado.", "success");
    } catch (error) {
      setAccessMessage(error.message || "No se pudo desactivar el acceso.", "error");
    } finally {
      accessDeactivateButton.disabled = false;
    }
  });

  accessReactivateButton?.addEventListener("click", async () => {
    if (!window.confirm(`Se reactivará el acceso al sistema de ${employeeDisplayName(profile)}. ¿Desea continuar?`)) return;
    accessReactivateButton.disabled = true;
    setAccessMessage("Reactivando acceso…");
    try {
      await reactivateSupabaseEmployeeAccess(profile.id);
      await loadAccessState();
      setAccessMessage("Acceso reactivado correctamente.", "success");
    } catch (error) {
      setAccessMessage(error.message || "No se pudo reactivar el acceso.", "error");
    } finally {
      accessReactivateButton.disabled = false;
    }
  });

  saveButton?.addEventListener("click", async () => {
    if (profileSaving) return;
    if (profilePhotoReading || profilePhotoReadError) {
      setProfileMessage("Espere a que termine la lectura o vuelva a seleccionar la fotografía.", "error");
      return;
    }
    const updatedProfile = { ...profile, foto: pendingPhoto };
    document.querySelectorAll("[data-profile-field]").forEach((field) => {
      updatedProfile[field.dataset.profileField] = field.value;
    });
    updatedProfile.nombreCompleto = `${updatedProfile.nombre || ""} ${updatedProfile.apellidos || ""}`.trim();
    updatedProfile.avatar = employeeInitials(updatedProfile);

    const session = getSupabaseSession();
    if (session?.access_token && profile.source === "supabase") {
      profileSaving = true;
      saveButton.disabled = true;
      try {
        const supabaseProfile = await fetchSupabaseProfile();
        if (serverLevel === undefined) throw new Error("Nivel del servidor pendiente de verificar.");
        const categorySelected = !!updatedProfile.acceso;
        const requestedLevel = employeeAccessCode(updatedProfile.acceso || serverLevel);
        if (!updatedProfile.acceso) updatedProfile.acceso = employeeAccessLabel(serverLevel);
        if (requestedLevel !== serverLevel && !requestedLevel) throw new Error("Seleccione un nivel válido para cambiar el nivel existente.");
        if (hasPermission("roles.assign") && (requestedLevel !== serverLevel || (categorySelected && serverLevelConflict))) {
          const assigned = await assignSupabaseEmployeeLevel(profile.id, requestedLevel, serverLevel);
          if (!assigned.assigned || assigned.role !== requestedLevel) throw new Error("No se confirmó el cambio de nivel.");
          serverLevel = assigned.role;
          serverLevelConflict = false;
        } else if (requestedLevel !== serverLevel) {
          throw new Error("Solo roles.assign puede cambiar el nivel.");
        }
        if (canManageEmployees()) await updateSupabaseEmployee(profile.id, updatedProfile, supabaseProfile.museum_id);
        else if (pendingPhoto !== profile.foto) await persistSupabaseEmployeePhoto(profile.id, updatedProfile, supabaseProfile.museum_id);
        const freshProfile = (await fetchSupabaseEmployees()).find(employee => employee.id === profile.id);
        if (!freshProfile) throw new Error("No se pudo verificar el perfil guardado.");
        Object.assign(updatedProfile, freshProfile);
        pendingPhoto = updatedProfile.foto;

        const records = getEmployeeRecords();
        saveEmployeeRecords(records.map((employee) => employee.id === profile.id ? updatedProfile : employee));
        profile = updatedProfile;
        updateCurrentUserFromEmployeeCache();
        renderHeader();
        renderInlineIcons();
        bindHeaderActions();
        bindNotificationMenu();
        if (avatar) avatar.textContent = profile.avatar;
        if (name) name.textContent = employeeDisplayName(profile);
        if (position) position.textContent = profile.posicion;
        await loadAccessState();
        setProfileMessage("Perfil guardado en Supabase.", "success");
        return;
      } catch (error) {
        profile.photoReference = updatedProfile.photoReference;
        setProfileMessage(`No se pudo guardar en Supabase: ${error.message}. No se guardó una copia local.`, "error");
        return;
      } finally {
        profileSaving = false;
        saveButton.disabled = false;
      }
    }

    setProfileMessage("Entre a Supabase antes de guardar cambios del perfil. No se guardó una copia local.", "error");
  });
}

const officialMembershipPlans = [
  {
    code: "pequenos-melomanos",
    name: "Pequeños Melómanos",
    audience: "Niños hasta 12 años",
    price: 20,
    siblingPrice: 15,
    billingPeriod: "annual",
    benefits: [
      "Invitaciones a actividades especiales para niños.",
      "Participación en talleres musicales interactivos.",
      "Acceso a experiencias educativas diseñadas para jóvenes amantes de la música.",
      "Certificado anual como Amigo del Museo."
    ]
  },
  {
    code: "comunidad-especial",
    name: "Estudiantes, Maestros, Diversidad Funcional y Seniors (60+)",
    audience: "Requiere identificación válida",
    price: 25,
    billingPeriod: "annual",
    benefits: ["Entrada gratuita e ilimitada durante un año para un individuo."]
  },
  {
    code: "individual",
    name: "Membresía Individual",
    audience: "Un adulto",
    price: 50,
    billingPeriod: "annual",
    benefits: ["Entrada gratuita e ilimitada durante un año para un adulto."]
  },
  {
    code: "cortesia-anual",
    name: "Membresía de Cortesía",
    audience: "Otorgada por la Administración por un año",
    price: 0,
    billingPeriod: "annual",
    benefits: [
      "Entrada gratuita e ilimitada durante un año para un individuo.",
      "No requiere aportación económica.",
      "Emisión sujeta a autorización administrativa."
    ]
  },
  {
    code: "familiar",
    name: "Membresía Familiar",
    audience: "Dos adultos y hasta tres niños menores de edad",
    price: 100,
    billingPeriod: "annual",
    benefits: [
      "Entrada gratuita e ilimitada para dos adultos y hasta tres niños menores de edad.",
      "Acceso a actividades familiares especiales.",
      "Participación en programas educativos para toda la familia."
    ]
  },
  {
    code: "amigo-musica",
    name: "Amigo de la Música",
    audience: "Familia y hasta cuatro invitados por visita",
    price: 250,
    billingPeriod: "annual",
    benefits: [
      "Entrada para una familia y hasta cuatro invitados por visita.",
      "Publicación anual o catálogo digital del Museo.",
      "Recorrido guiado exclusivo una vez al año.",
      "Invitación a encuentros especiales con artistas, músicos, historiadores e investigadores."
    ]
  },
  {
    code: "colaborador-cultural",
    name: "Colaborador Cultural",
    audience: "Dos familias y hasta cuatro invitados por visita",
    price: 500,
    billingPeriod: "annual",
    benefits: [
      "Entrada para dos familias y hasta cuatro invitados por visita.",
      "Cinco pases de cortesía para invitados.",
      "Publicación anual del Museo.",
      "Recorrido guiado privado anual.",
      "Invitación a actividades especiales de apoyo institucional."
    ]
  },
  {
    code: "socio-ejecutivo",
    name: "Socio Ejecutivo",
    audience: "Tres familias",
    price: 1000,
    billingPeriod: "annual",
    benefits: [
      "Entrada para tres familias durante un año.",
      "Diez pases de cortesía para invitados.",
      "Publicaciones especiales y material educativo exclusivo.",
      "Reconocimiento en el Informe Anual del Museo.",
      "Recorrido privado anual con personal directivo.",
      "Invitación a actividades VIP y eventos protocolares."
    ]
  },
  {
    code: "socio-fundador",
    name: "Socio Fundador",
    audience: "Disponible únicamente durante el período inaugural",
    price: 1000,
    billingPeriod: "one_time",
    benefits: [
      "Todos los beneficios de la Membresía Ejecutiva.",
      "Reconocimiento permanente como Socio Fundador.",
      "Inclusión del nombre en el Muro de Fundadores.",
      "Certificado oficial numerado e insignia exclusiva.",
      "Invitación especial a la ceremonia inaugural.",
      "Acceso preferencial durante el primer año de operaciones.",
      "Fotografía oficial, reconocimiento en el archivo histórico y reunión anual con la dirección."
    ]
  },
  {
    code: "fundador-distinguido",
    name: "Fundador Distinguido",
    audience: "Círculo de Fundadores",
    price: 2500,
    billingPeriod: "one_time",
    benefits: [
      "Todos los beneficios del Socio Fundador.",
      "Reconocimiento especial destacado en el Muro de Fundadores.",
      "Invitación para dos personas a todas las actividades inaugurales.",
      "Reconocimiento en publicaciones oficiales relacionadas con la apertura."
    ]
  },
  {
    code: "fundador-patron",
    name: "Fundador Patrón",
    audience: "Círculo de Fundadores",
    price: 5000,
    billingPeriod: "one_time",
    benefits: [
      "Todos los beneficios del Fundador Distinguido.",
      "Reconocimiento preferencial en el Muro de Fundadores.",
      "Invitación VIP a eventos especiales y actividades protocolares.",
      "Oportunidad de auspiciar un programa educativo o actividad cultural específica."
    ]
  },
  {
    code: "patrocinador",
    name: "Patrocinador",
    audience: "Empresa, fundación u organización",
    price: 2500,
    billingPeriod: "annual",
    benefits: ["Veinticinco pases de cortesía.", "Tres Membresías Familiares."]
  },
  {
    code: "corporativo",
    name: "Corporativo",
    audience: "Empresa, fundación u organización",
    price: 5000,
    billingPeriod: "annual",
    benefits: ["Cincuenta pases de cortesía.", "Seis Membresías Familiares."]
  },
  {
    code: "benefactor",
    name: "Benefactor",
    audience: "Empresa, fundación u organización",
    price: 10000,
    billingPeriod: "annual",
    benefits: [
      "Cien pases de cortesía.",
      "Diez Membresías Familiares.",
      "Reconocimiento especial en comunicados de prensa relacionados con la aportación."
    ]
  },
  {
    code: "mecenas-musical",
    name: "Círculo de Mecenas Musicales",
    audience: "Individuos, empresas y fundaciones",
    price: 25000,
    billingPeriod: "annual_from",
    benefits: [
      "Reconocimiento permanente dentro del Museo.",
      "Acceso VIP a eventos especiales.",
      "Encuentros privados con artistas, músicos e invitados especiales.",
      "Oportunidades de auspicio de exhibiciones, galerías, programas educativos y proyectos de investigación.",
      "Reconocimiento destacado en publicaciones institucionales y actividades oficiales."
    ]
  }
];

const generalMembershipBenefits = [
  "Entrada gratuita e ilimitada al Museo durante un año.",
  "Credencial oficial de Socio del Museo de la Música de Puerto Rico.",
  "Boletín digital con noticias, actividades y eventos especiales.",
  "Invitaciones a inauguraciones de exhibiciones y nuevas experiencias museográficas.",
  "Acceso preferencial a conferencias, conversatorios, presentaciones musicales y actividades educativas.",
  "Descuentos en talleres, cursos, programas educativos, tienda oficial y alquiler de espacios.",
  "Invitación a la Fiesta Anual de Socios y Amigos del Museo.",
  "Oportunidad de participar en actividades exclusivas para miembros."
];

function bindMembershipsModule() {
  const module = document.querySelector("[data-memberships-module]");
  if (!module) return;

  const list = module.querySelector("[data-membership-list]");
  const message = module.querySelector("[data-membership-message]");
  const dialog = document.querySelector("[data-membership-dialog]");
  const form = document.querySelector("[data-membership-form]");
  const attendanceDialog = document.querySelector("[data-membership-attendance-dialog]");
  const attendanceForm = document.querySelector("[data-membership-attendance-form]");
  const planSelect = form?.querySelector("[data-membership-plan-select]");
  const search = module.querySelector("[data-membership-search]");
  let members = [];
  let attendanceRecords = [];
  let profile = null;

  const money = (value) => Number(value || 0).toLocaleString("es-PR", {
    style: "currency",
    currency: "USD"
  });
  const setMessage = (text, type = "") => {
    if (!message) return;
    message.textContent = text;
    message.className = `form-message${type ? ` ${type}` : ""}`;
  };
  const periodLabel = (period) => ({
    annual: "anuales",
    one_time: "aportación única",
    annual_from: "anuales, desde"
  }[period] || "anuales");
  const planByCode = (code) => officialMembershipPlans.find((plan) => plan.code === code);
  const memberName = (member) => `${member.first_name || ""} ${member.last_name || ""}`.trim();
  const normalizeInterests = (value) => Array.isArray(value)
    ? value
    : String(value || "").split(",").map((item) => item.trim()).filter(Boolean);

  const membershipHeaders = async () => ({
    ...(await supabaseAuthHeaders()),
    Prefer: "return=representation"
  });

  const requireAuthorizedProfile = async () => {
    if (!hasPermission("modules.memberships.read") && !hasPermission("memberships.manage") && !hasAdministrativeWorkspaceAccess()) {
      throw new Error("Su cuenta no tiene autorización para Membresías.");
    }
    profile = await currentMuseumContext();
    if (!profile?.museum_id || !["active", "activo"].includes(String(profile.status || "").toLowerCase())) {
      throw new Error("Su relación institucional no está activa para este museo.");
    }
    return profile;
  };

  const fetchMembers = async () => {
    await requireAuthorizedProfile();
    if (typeof isInstitutionalDataBackendEnabled === "function" && isInstitutionalDataBackendEnabled()) {
      const snapshot = await callInstitutionalDataBridge({ kind: "membership_list" });
      members = Array.isArray(snapshot?.members) ? snapshot.members : [];
      attendanceRecords = Array.isArray(snapshot?.attendance) ? snapshot.attendance : [];
      return;
    }
    const response = await fetch(
      `${supabaseUrl}/rest/v1/museum_members?select=*&museum_id=eq.${encodeURIComponent(profile.museum_id)}&order=last_name.asc,first_name.asc`,
      { headers: await membershipHeaders() }
    );
    const data = await response.json();
    if (!response.ok) {
      if (String(data.message || "").includes("museum_members")) {
        throw new Error("Falta instalar la base protegida de Membresías en Supabase.");
      }
      throw new Error(data.message || "No se pudieron cargar los socios.");
    }
    members = data;
    const attendanceResponse = await fetch(
      `${supabaseUrl}/rest/v1/membership_attendance?select=*&museum_id=eq.${encodeURIComponent(profile.museum_id)}&order=attended_at.desc`,
      { headers: await membershipHeaders() }
    );
    const attendanceData = await attendanceResponse.json();
    if (!attendanceResponse.ok) throw new Error(attendanceData.message || "No se pudo cargar la asistencia.");
    attendanceRecords = attendanceData;
  };

  const saveAudit = async (memberId, action, details = {}) => {
    const response = await fetch(`${supabaseUrl}/rest/v1/membership_audit_logs`, {
      method: "POST",
      headers: await membershipHeaders(),
      body: JSON.stringify({
        museum_id: profile.museum_id,
        member_id: memberId,
        action,
        details,
        performed_by: profile.id
      })
    });
    if (!response.ok) throw new Error("El socio se guardó, pero no se pudo completar la auditoría.");
  };

  const statusClass = (status) => ({
    Activo: "is-active",
    Pendiente: "is-pending",
    Vencido: "is-expired",
    Inactivo: "is-inactive"
  }[status] || "is-inactive");

  const renderStats = () => {
    const today = new Date();
    const inThirtyDays = new Date(today);
    inThirtyDays.setDate(inThirtyDays.getDate() + 30);
    const active = members.filter((member) => member.status === "Activo").length;
    const expiring = members.filter((member) => {
      if (member.status !== "Activo" || !member.expiration_date) return false;
      const expiration = new Date(`${member.expiration_date}T12:00:00`);
      return expiration >= today && expiration <= inThirtyDays;
    }).length;
    const pending = members.filter((member) => member.status === "Pendiente" || member.status === "Vencido").length;
    const revenue = members.reduce((sum, member) => sum + Number(member.amount_paid || 0), 0);
    const values = { active, expiring, pending, revenue: money(revenue) };
    Object.entries(values).forEach(([key, value]) => {
      const target = module.querySelector(`[data-membership-stat="${key}"]`);
      if (target) target.textContent = value;
    });
  };

  const renderMembers = () => {
    if (!list) return;
    const query = String(search?.value || "").trim().toLowerCase();
    const filtered = members.filter((member) => [
      memberName(member),
      member.email,
      member.member_number,
      planByCode(member.plan_code)?.name
    ].some((value) => String(value || "").toLowerCase().includes(query)));
    list.innerHTML = filtered.length ? filtered.map((member) => {
      const plan = planByCode(member.plan_code);
      const communication = member.email_consent || member.sms_consent
        ? [member.email_consent ? "Correo" : "", member.sms_consent ? "SMS" : ""].filter(Boolean).join(" / ")
        : "No autorizado";
      return `
        <tr>
          <td>
            <strong>${safeHtml(memberName(member))}</strong>
            <small>${safeHtml(member.member_number || "")}<br>${safeHtml(member.email || "")}</small>
          </td>
          <td>${safeHtml(plan?.name || member.plan_code)}</td>
          <td>
            <small>Inicio: ${safeHtml(member.start_date || "-")}<br>Vence: ${safeHtml(member.expiration_date || "No aplica")}</small>
          </td>
          <td><span class="membership-status ${statusClass(member.status)}">${safeHtml(member.status)}</span></td>
          <td>${safeHtml(communication)}</td>
          <td>
            <div class="membership-row-actions" ${hasPermission("memberships.manage") || hasAdministrativeWorkspaceAccess() ? "" : "hidden"}>
              <button class="table-action" type="button" data-membership-edit="${member.id}">Editar</button>
              <button class="table-action" type="button" data-membership-attendance="${member.id}">Asistencia</button>
            </div>
          </td>
        </tr>
      `;
    }).join("") : '<tr><td colspan="6">No se encontraron socios.</td></tr>';
    renderStats();
    renderInsights();
  };

  const renderPlans = () => {
    const grid = module.querySelector('[data-membership-view="plans"]');
    if (!grid) return;
    grid.innerHTML = officialMembershipPlans.map((plan) => `
      <article class="card membership-plan-card">
        <p class="page-kicker">${safeHtml(plan.audience)}</p>
        <h3>${safeHtml(plan.name)}</h3>
        <p class="membership-price">
          ${plan.billingPeriod === "annual_from" ? "Desde " : ""}${money(plan.price)}
          <small>${periodLabel(plan.billingPeriod)}</small>
        </p>
        ${plan.siblingPrice ? `<p class="membership-special-price">${money(plan.siblingPrice)} por cada hermano adicional</p>` : ""}
        <ul>
          ${plan.benefits.map((benefit) => `<li>${safeHtml(benefit)}</li>`).join("")}
        </ul>
      </article>
    `).join("") + `
      <article class="card membership-plan-card membership-general-benefits">
        <p class="page-kicker">Todos los socios</p>
        <h3>Beneficios generales</h3>
        <ul>${generalMembershipBenefits.map((benefit) => `<li>${safeHtml(benefit)}</li>`).join("")}</ul>
      </article>
    `;
  };

  const renderInsights = () => {
    const target = module.querySelector("[data-membership-insights]");
    if (!target) return;
    const interestCounts = new Map();
    members.filter((member) => member.analytics_consent).forEach((member) => {
      normalizeInterests(member.interests).forEach((interest) => {
        const key = interest.toLocaleLowerCase("es");
        interestCounts.set(key, { label: interest, count: (interestCounts.get(key)?.count || 0) + 1 });
      });
    });
    const interests = [...interestCounts.values()].sort((a, b) => b.count - a.count);
    const emailCount = members.filter((member) => member.email_consent).length;
    const smsCount = members.filter((member) => member.sms_consent).length;
    const analyticsCount = members.filter((member) => member.analytics_consent).length;
    const eligibleMemberIds = new Set(members.filter((member) => member.analytics_consent).map((member) => member.id));
    const categoryCounts = new Map();
    attendanceRecords.filter((record) => eligibleMemberIds.has(record.member_id)).forEach((record) => {
      const category = record.event_category || "Otro";
      categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
    });
    const attendanceCategories = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1]);
    target.innerHTML = `
      <article>
        <span>Autorizan correo</span>
        <strong>${emailCount}</strong>
      </article>
      <article>
        <span>Autorizan SMS</span>
        <strong>${smsCount}</strong>
      </article>
      <article>
        <span>Autorizan análisis</span>
        <strong>${analyticsCount}</strong>
      </article>
      <article>
        <span>Asistencias autorizadas</span>
        <strong>${attendanceRecords.filter((record) => eligibleMemberIds.has(record.member_id)).length}</strong>
      </article>
      <article class="membership-interest-summary">
        <span>Intereses principales</span>
        <div>${interests.length
          ? interests.slice(0, 12).map((item) => `<span>${safeHtml(item.label)} <strong>${item.count}</strong></span>`).join("")
          : "<small>No hay intereses autorizados registrados.</small>"
        }</div>
      </article>
      <article class="membership-interest-summary">
        <span>Asistencia por tipo de actividad</span>
        <div>${attendanceCategories.length
          ? attendanceCategories.map(([label, count]) => `<span>${safeHtml(label)} <strong>${count}</strong></span>`).join("")
          : "<small>No hay asistencias autorizadas registradas.</small>"
        }</div>
      </article>
    `;
  };

  const defaultStartDate = () => new Date().toISOString().slice(0, 10);
  const suggestedExpiration = (startDate, planCode) => {
    const plan = planByCode(planCode);
    if (!startDate || plan?.billingPeriod === "one_time") return "";
    const date = new Date(`${startDate}T12:00:00`);
    date.setFullYear(date.getFullYear() + 1);
    return date.toISOString().slice(0, 10);
  };
  const generatedMemberNumber = () => {
    const year = new Date().getFullYear();
    const sequence = String(members.length + 1).padStart(4, "0");
    return `MMPR-${year}-${sequence}`;
  };

  const openForm = (member = null) => {
    if (!form || !dialog) return;
    form.reset();
    form.elements.id.value = member?.id || "";
    form.elements.first_name.value = member?.first_name || "";
    form.elements.last_name.value = member?.last_name || "";
    form.elements.email.value = member?.email || "";
    form.elements.phone.value = member?.phone || "";
    form.elements.organization_name.value = member?.organization_name || "";
    form.elements.plan_code.value = member?.plan_code || "individual";
    form.elements.member_number.value = member?.member_number || generatedMemberNumber();
    form.elements.start_date.value = member?.start_date || defaultStartDate();
    form.elements.expiration_date.value = member?.expiration_date || suggestedExpiration(form.elements.start_date.value, form.elements.plan_code.value);
    form.elements.status.value = member?.status || "Pendiente";
    form.elements.amount_paid.value = member?.amount_paid ?? planByCode(form.elements.plan_code.value)?.price ?? 0;
    form.elements.municipal_receipt_number.value = member?.municipal_receipt_number || "";
    form.elements.interests.value = normalizeInterests(member?.interests).join(", ");
    form.elements.notes.value = member?.notes || "";
    form.elements.email_consent.checked = Boolean(member?.email_consent);
    form.elements.sms_consent.checked = Boolean(member?.sms_consent);
    form.elements.analytics_consent.checked = Boolean(member?.analytics_consent);
    const title = form.querySelector("[data-membership-form-title]");
    if (title) title.textContent = member ? "Editar socio" : "Nuevo socio";
    dialog.showModal();
  };

  const exportMembers = () => {
    const headers = ["Número", "Nombre", "Apellidos", "Correo", "Teléfono", "Membresía", "Estado", "Inicio", "Vencimiento", "Recibo Municipio de Guaynabo", "Autoriza correo", "Autoriza SMS", "Intereses"];
    const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const rows = members.filter((member) => member.email_consent || member.sms_consent).map((member) => [
      member.member_number,
      member.first_name,
      member.last_name,
      member.email,
      member.phone,
      planByCode(member.plan_code)?.name || member.plan_code,
      member.status,
      member.start_date,
      member.expiration_date,
      member.municipal_receipt_number,
      member.email_consent ? "Sí" : "No",
      member.sms_consent ? "Sí" : "No",
      normalizeInterests(member.interests).join("; ")
    ]);
    const csv = [headers, ...rows].map((row) => row.map(quote).join(",")).join("\r\n");
    const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `socios-museo-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  planSelect.innerHTML = officialMembershipPlans.map((plan) =>
    `<option value="${plan.code}">${safeHtml(plan.name)} - ${money(plan.price)}</option>`
  ).join("");
  renderPlans();

  module.querySelectorAll("[data-membership-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      module.querySelectorAll("[data-membership-tab]").forEach((tab) => tab.classList.toggle("is-active", tab === button));
      module.querySelectorAll("[data-membership-view]").forEach((view) => {
        view.hidden = view.dataset.membershipView !== button.dataset.membershipTab;
      });
    });
  });
  if (hasModuleProfile() && !hasPermission("memberships.manage") && !hasAdministrativeWorkspaceAccess()) {
    module.querySelectorAll("[data-membership-new], [data-membership-export]").forEach(button => { button.hidden = true; });
  }
  module.querySelector("[data-membership-new]")?.addEventListener("click", () => openForm());
  module.querySelector("[data-membership-export]")?.addEventListener("click", exportMembers);
  document.querySelectorAll("[data-membership-close]").forEach((button) => {
    button.addEventListener("click", () => dialog?.close());
  });
  search?.addEventListener("input", renderMembers);
  list?.addEventListener("click", (event) => {
    const editButton = event.target.closest("[data-membership-edit]");
    if (editButton) {
      openForm(members.find((member) => member.id === editButton.dataset.membershipEdit));
      return;
    }
    const attendanceButton = event.target.closest("[data-membership-attendance]");
    if (!attendanceButton || !attendanceForm || !attendanceDialog) return;
    const member = members.find((item) => item.id === attendanceButton.dataset.membershipAttendance);
    attendanceForm.reset();
    attendanceForm.elements.member_id.value = member.id;
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    attendanceForm.elements.attended_at.value = now.toISOString().slice(0, 16);
    const label = attendanceDialog.querySelector("[data-membership-attendance-member]");
    if (label) label.textContent = memberName(member);
    attendanceDialog.showModal();
  });
  document.querySelectorAll("[data-membership-attendance-close]").forEach((button) => {
    button.addEventListener("click", () => attendanceDialog?.close());
  });
  form?.elements.plan_code.addEventListener("change", () => {
    const plan = planByCode(form.elements.plan_code.value);
    form.elements.amount_paid.value = plan?.price || 0;
    form.elements.expiration_date.value = suggestedExpiration(form.elements.start_date.value, plan?.code);
  });
  form?.elements.start_date.addEventListener("change", () => {
    form.elements.expiration_date.value = suggestedExpiration(form.elements.start_date.value, form.elements.plan_code.value);
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const id = String(data.get("id") || "");
    const planCode = String(data.get("plan_code") || "");
    const status = String(data.get("status") || "Pendiente");
    const municipalReceiptNumber = String(data.get("municipal_receipt_number") || "").trim();
    if (status === "Activo" && planCode !== "cortesia-anual" && !municipalReceiptNumber) {
      setMessage("Para activar la membresía, ingrese el número de recibo emitido por el Municipio de Guaynabo.", "error");
      form.elements.municipal_receipt_number.focus();
      return;
    }
    const payload = {
      museum_id: profile.museum_id,
      member_number: String(data.get("member_number") || generatedMemberNumber()).trim(),
      first_name: String(data.get("first_name") || "").trim(),
      last_name: String(data.get("last_name") || "").trim(),
      email: String(data.get("email") || "").trim() || null,
      phone: String(data.get("phone") || "").trim() || null,
      organization_name: String(data.get("organization_name") || "").trim() || null,
      plan_code: planCode,
      status,
      start_date: String(data.get("start_date") || ""),
      expiration_date: String(data.get("expiration_date") || "") || null,
      amount_paid: Number(data.get("amount_paid") || 0),
      municipal_receipt_number: municipalReceiptNumber || null,
      interests: normalizeInterests(data.get("interests")),
      notes: String(data.get("notes") || "").trim() || null,
      email_consent: data.get("email_consent") === "on",
      sms_consent: data.get("sms_consent") === "on",
      analytics_consent: data.get("analytics_consent") === "on",
      consent_updated_at: new Date().toISOString(),
      updated_by: profile.id,
      updated_at: new Date().toISOString()
    };
    if (!id) payload.created_by = profile.id;
    try {
      if (typeof isInstitutionalDataBackendEnabled === "function" && isInstitutionalDataBackendEnabled()) {
        const bridgePayload = { ...payload };
        delete bridgePayload.museum_id;
        if (id) bridgePayload.id = id;
        const savedMember = await callInstitutionalDataBridge({
          kind: "membership_upsert",
          payload: bridgePayload
        }).then((rows) => (Array.isArray(rows) ? rows[0] : rows));
        await saveAudit(savedMember.id, id ? "member_updated" : "member_created", {
          plan_code: savedMember.plan_code,
          status: savedMember.status,
          municipal_receipt_number: savedMember.municipal_receipt_number
        });
        dialog.close();
        await fetchMembers();
        renderMembers();
        setMessage(id ? "Expediente actualizado en Instituva." : "Socio registrado en Instituva.", "success");
        return;
      }
      const response = await fetch(
        `${supabaseUrl}/rest/v1/museum_members${id ? `?id=eq.${encodeURIComponent(id)}` : ""}`,
        {
          method: id ? "PATCH" : "POST",
          headers: await membershipHeaders(),
          body: JSON.stringify(payload)
        }
      );
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.message || "No se pudo guardar el socio.");
      const savedMember = saved[0];
      await saveAudit(savedMember.id, id ? "member_updated" : "member_created", {
        plan_code: savedMember.plan_code,
        status: savedMember.status,
        municipal_receipt_number: savedMember.municipal_receipt_number
      });
      dialog.close();
      await fetchMembers();
      renderMembers();
      setMessage(id ? "Expediente actualizado en Supabase." : "Socio registrado en Supabase.", "success");
    } catch (error) {
      setMessage(error.message, "error");
    }
  });

  attendanceForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(attendanceForm);
    const memberId = String(data.get("member_id") || "");
    const member = members.find((item) => item.id === memberId);
    if (!member) return;
    if (!member.analytics_consent) {
      setMessage("El socio no ha autorizado el uso de su asistencia para análisis institucional.", "error");
      return;
    }
    try {
      const response = await fetch(`${supabaseUrl}/rest/v1/membership_attendance`, {
        method: "POST",
        headers: await membershipHeaders(),
        body: JSON.stringify({
          museum_id: profile.museum_id,
          member_id: memberId,
          event_name: String(data.get("event_name") || "").trim(),
          event_category: String(data.get("event_category") || ""),
          attended_at: new Date(String(data.get("attended_at") || "")).toISOString(),
          recorded_by: profile.id
        })
      });
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.message || "No se pudo registrar la asistencia.");
      await saveAudit(memberId, "attendance_recorded", {
        event_name: String(data.get("event_name") || "").trim(),
        event_category: String(data.get("event_category") || "")
      });
      attendanceDialog.close();
      await fetchMembers();
      renderMembers();
      setMessage("Asistencia registrada en Supabase.", "success");
    } catch (error) {
      setMessage(error.message, "error");
    }
  });

  const initialize = async () => {
    if (!getSupabaseSession()?.access_token) {
      list.innerHTML = '<tr><td colspan="6">Entre por Mi cuenta para consultar Membresías.</td></tr>';
      module.querySelector("[data-membership-new]").disabled = true;
      module.querySelector("[data-membership-export]").disabled = true;
      setMessage("Este módulo contiene información protegida y requiere una sesión administrativa.", "error");
      return;
    }
    try {
      await fetchMembers();
      renderMembers();
      setMessage("Información de socios cargada desde Supabase.", "success");
    } catch (error) {
      list.innerHTML = `<tr><td colspan="6">${safeHtml(error.message)}</td></tr>`;
      module.querySelector("[data-membership-new]").disabled = true;
      module.querySelector("[data-membership-export]").disabled = true;
      setMessage(error.message, "error");
    }
  };

  initialize();
}

function presentClock(value) {
  if (value == null || value === "") return "";
  return typeof displayClock === "function" ? displayClock(value) : String(value);
}

function formatPortalDate(value, options) {
  if (!value) return "—";
  const requested = options || {};
  const timeZone = requested.timeZone || "America/Puerto_Rico";
  const date = value instanceof Date ? value : new Date(value);
  const timeKeys = ["hour", "minute", "second", "timeStyle", "hourCycle", "dayPeriod", "fractionalSecondDigits"];
  const hasTime = timeKeys.some((key) => requested[key] != null);
  if (!hasTime || typeof formatAmericanTime !== "function") {
    return new Intl.DateTimeFormat("es-PR", { timeZone, ...requested }).format(date);
  }
  const timeText = formatAmericanTime(date, timeZone);
  if (!timeText) return "—";
  const dateKeys = ["weekday", "year", "month", "day", "era", "dateStyle"];
  if (!dateKeys.some((key) => requested[key] != null)) return timeText;
  const dateRequested = { ...requested, timeZone };
  timeKeys.forEach((key) => { delete dateRequested[key]; });
  return `${new Intl.DateTimeFormat("es-PR", dateRequested).format(date)}, ${timeText}`;
}

function renderPortalTimeEntries(entries) {
  const list = document.querySelector("[data-portal-time-list]");
  if (!list) return;
  if (!entries.length) {
    list.innerHTML = '<p class="portal-empty">Todavía no hay ponches registrados.</p>';
    return;
  }
  list.innerHTML = entries.map((entry) => `
    <article class="portal-entry">
      <div><strong>${formatPortalDate(entry.clock_in, { weekday: "short", month: "short", day: "numeric" })}</strong><span>${formatPortalDate(entry.clock_in, { hour: "numeric", minute: "2-digit" })} – ${entry.clock_out ? formatPortalDate(entry.clock_out, { hour: "numeric", minute: "2-digit" }) : "En curso"}</span></div>
      <span class="portal-entry-status ${entry.excluded_at ? "is-excluded" : entry.clock_out ? "" : "is-open"}">${entry.excluded_at ? "EXCLUIDO — NO COMPUTA" : entry.clock_out ? "Completado" : "Activo"}</span>
    </article>`).join("");
}

function renderPortalNotifications(notifications) {
  const list = document.querySelector("[data-portal-notifications]");
  if (!list) return;
  if (!notifications.length) {
    list.innerHTML = '<p class="portal-empty">No tienes notificaciones nuevas.</p>';
    return;
  }
  list.innerHTML = notifications.map((item) => `<article class="portal-notification"><strong>${safeHtml(item.title || "Aviso")}</strong><p>${safeHtml(item.message || "")}</p><small>${formatPortalDate(item.created_at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</small></article>`).join("");
}

function renderPortalTools() {
  const tools = [
    { permission: "employees.read.all", href: "recursos-humanos.html", icon: "users", label: "Equipo" },
    { permission: "finance.read", href: "finanzas.html", icon: "dollar", label: "Finanzas" },
    { permission: "schedules.read.team", href: "calendario.html", icon: "calendar", label: "Calendario del equipo" },
    { permission: "calendar.manage", href: "calendario.html", icon: "calendar", label: "Eventos" },
    { permission: "rentals.manage", href: "renta-espacios.html", icon: "building", label: "Renta de espacios" },
    { permission: "inventory.manage", href: "inventario.html", icon: "briefcase", label: "Inventario" }
  ];
  const available = tools.filter((tool, index, all) => hasPermission(tool.permission) && all.findIndex((candidate) => candidate.href === tool.href) === index);
  const region = document.querySelector("[data-portal-tools]");
  if (!region) return;
  if (!available.length) { region.closest(".portal-section").hidden = true; return; }
  region.innerHTML = available.map((tool) => `<a class="portal-tool" href="${tool.href}"><span class="portal-tool-icon">${iconSvg(tool.icon)}</span><span>${tool.label}</span></a>`).join("");
}

function bindPortalAttendanceCorrections() {
  const region = document.querySelector("[data-portal-corrections]");
  if (!region) return Promise.resolve();
  if (!hasPermission("attendance.corrections.request")) { region.hidden = true; return Promise.resolve(); }
  const form = region.querySelector("[data-correction-form]");
  const toggle = region.querySelector("[data-correction-toggle]");
  const cancel = region.querySelector("[data-correction-cancel]");
  const list = region.querySelector("[data-correction-list]");
  const message = region.querySelector("[data-correction-message]");
  const shiftSelect = form.elements.shiftId;
  const labels = { clock_in: "Entrada", lunch_out: "Salida a almuerzo", lunch_in: "Regreso de almuerzo", clock_out: "Salida final" };
  let events = [];
  const setMessage = (text, type = "") => { message.textContent = text; message.className = `portal-message ${type}`.trim(); };
  const renderRequests = (requests) => {
    const statusLabels = { pending: "Pendiente", approved: "Aprobada", rejected: "Rechazada", partially_approved: "Aprobada parcialmente", cancelled_by_requester: "Cancelada" };
    list.innerHTML = requests.length ? requests.map((request) => `<article class="portal-correction-item"><strong>${safeHtml(labels[request.requested_event_type] || request.requested_event_type)}</strong><span>${formatPortalDate(request.requested_occurred_at, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span><small>${safeHtml(request.reason)}</small><span class="portal-entry-status ${request.status === "pending" ? "is-open" : ""}">${safeHtml(statusLabels[request.status] || request.status)}</span>${request.decision_reason ? `<small>Decision: ${safeHtml(request.decision_reason)}</small>` : ""}</article>`).join("") : '<p class="portal-empty">No has solicitado correcciones.</p>';
  };
  const load = async () => {
    const [shifts, attendanceEvents, requests] = await Promise.all([fetchOwnSupabaseCorrectionShifts(45), fetchOwnSupabaseAttendanceEvents(100), fetchOwnSupabaseCorrectionRequests()]);
    events = attendanceEvents;
    shiftSelect.innerHTML = '<option value="">Seleccione un turno</option>' + shifts.map((shift) => `<option value="${safeHtml(shift.id)}">${formatPortalDate(shift.starts_at, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} - ${formatPortalDate(shift.ends_at, { hour: "numeric", minute: "2-digit" })}</option>`).join("");
    renderRequests(requests);
  };
  toggle.addEventListener("click", () => { form.hidden = false; toggle.hidden = true; });
  cancel.addEventListener("click", () => { form.hidden = true; toggle.hidden = false; form.reset(); setMessage("El registro original no sera modificado."); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const shiftId = String(data.get("shiftId") || "");
    const eventType = String(data.get("eventType") || "");
    const original = events.find((item) => item.shift_id === shiftId && item.event_type === eventType && !item.correction_request_id);
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await requestSupabaseAttendanceCorrection({ shift_id: shiftId, original_event_id: original?.id || null, event_type: eventType, proposed_occurred_at: new Date(String(data.get("proposedAt"))).toISOString(), reason: String(data.get("reason") || "") });
      form.reset(); form.hidden = true; toggle.hidden = false;
      setMessage("Solicitud enviada. El registro original no fue modificado.", "success");
      await load();
    } catch (error) {
      const text = error.message || "";
      setMessage(text.includes("PENDING_CORRECTION_EXISTS") ? "Ya existe una solicitud pendiente para ese ponche." : text.includes("REASON_REQUIRED") ? "La razón debe tener al menos 5 caracteres." : text.includes("SHIFT_OUTSIDE_WINDOW") ? "Ese turno está fuera del período permitido." : text.includes("INVALID_EVENT_TYPE") ? "Ese tipo de ponche no se puede corregir." : (text || "No se pudo enviar la solicitud."), "error");
    }
    finally { submit.disabled = false; }
  });
  return load().catch((error) => { setMessage(error.message || "No se pudieron cargar las correcciones.", "error"); });
}

function bindPunchCorrections() {
  const root = document.querySelector("[data-punch-corrections]");
  if (!root || !hasPermission("attendance.corrections.decide")) return;
  if (root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  root.hidden = false;
  const pending = root.querySelector("[data-punch-corrections-pending]");
  const recent = root.querySelector("[data-punch-corrections-recent]");
  const message = root.querySelector("[data-punch-corrections-message]");
  const refresh = root.querySelector("[data-punch-corrections-refresh]");
  const labels = { clock_in: "Entrada", lunch_out: "Salida a almuerzo", lunch_in: "Regreso de almuerzo", clock_out: "Salida" };
  const statusLabel = { approved: "Aprobada", rejected: "Rechazada" };
  const canApplyPunchCorrection = hasPermission("attendance.punches.correct");
  let timer = 0;
  let loading = false;
  const clock = (value) => value ? formatPortalDate(value, { hour: "numeric", minute: "2-digit" }) : "—";
  const when = (value) => value ? formatPortalDate(value, { dateStyle: "medium", timeStyle: "short" }) : "";
  const card = (row, actionable) => `<article class="portal-alert"><header><strong>${safeHtml(row.name || "Empleado")}</strong><span>${safeHtml(labels[row.requested_event_type] || row.requested_event_type)}</span></header><p>Turno ${clock(row.starts_at)} – ${clock(row.ends_at)}. ${row.original_at ? `Original ${clock(row.original_at)}. ` : "Sin ponche original. "}Propuesta ${clock(row.proposed_at)}.${row.difference_minutes === null || row.difference_minutes === undefined ? "" : ` Diferencia ${row.difference_minutes} min.`}</p><small>${safeHtml(row.reason || "")}${row.decided_by_name ? ` Decidió ${safeHtml(row.decided_by_name)} ${when(row.decided_at)}. ${safeHtml(row.decision_reason || "")}` : ""}${row.status && statusLabel[row.status] ? ` ${statusLabel[row.status]}.` : ""}</small>${actionable ? `<form data-punch-correction="${row.id}"><input name="reason" required placeholder="Comentario obligatorio">${canApplyPunchCorrection ? `<button class="portal-inline-button" type="submit" data-decision="approved">Aprobar</button>` : ""}<button class="portal-inline-button" type="submit" data-decision="rejected">Rechazar</button></form>` : ""}</article>`;
  const render = (payload) => {
    const open = Array.isArray(payload?.pending) ? payload.pending : [];
    const past = Array.isArray(payload?.recent) ? payload.recent : [];
    pending.innerHTML = open.length ? open.map((row) => card(row, true)).join("") : `<p class="portal-empty">No hay correcciones pendientes.</p>`;
    recent.innerHTML = past.length ? past.map((row) => card(row, false)).join("") : `<p class="portal-empty">No hay decisiones recientes.</p>`;
  };
  const load = async () => {
    if (loading || !hasPermission("attendance.corrections.decide")) return;
    loading = true;
    refresh.disabled = true;
    try {
      render(await fetchAttendanceCorrections());
      message.textContent = "Correcciones actualizadas.";
    } catch (error) {
      message.textContent = error.message || "No se pudieron consultar las correcciones.";
    } finally {
      loading = false;
      refresh.disabled = false;
    }
  };
  root.addEventListener("submit", async (event) => {
    const form = event.target.closest("[data-punch-correction]");
    if (!form) return;
    event.preventDefault();
    if (event.submitter?.dataset.decision === "approved" && !hasPermission("attendance.punches.correct")) {
      message.textContent = "No tiene autorización para corregir ponches.";
      return;
    }
    try {
      render(await decideAttendanceCorrection(form.dataset.punchCorrection, event.submitter?.dataset.decision, new FormData(form).get("reason")));
      message.textContent = "Decisión registrada.";
    } catch (error) {
      const text = error.message || "";
      message.textContent = text.includes("CORRECTION_ALREADY_DECIDED") ? "Esa solicitud ya fue procesada." : text.includes("OVERTIME_DECISION_CONFLICT") ? "Hay una decisión de horas extra ya cerrada. La corrección sigue pendiente." : text.includes("INVALID_CORRECTION_SEQUENCE") ? "Esa hora dejaría una secuencia imposible. La solicitud sigue pendiente." : text.includes("SELF_APPROVAL_FORBIDDEN") ? "No puedes decidir tu propia solicitud." : (text || "No se pudo registrar la decisión.");
      if (text.includes("CORRECTION_ALREADY_DECIDED") || text.includes("OVERTIME_DECISION_CONFLICT") || text.includes("INVALID_CORRECTION_SEQUENCE")) load();
    }
  });
  refresh.addEventListener("click", load);
  window.addEventListener("pagehide", () => { window.clearInterval(timer); timer = 0; }, { once: true });
  timer = window.setInterval(load, 60000);
  return load();
}

function bindFinanceAdditionalTimeReview() {
  const root = document.querySelector("[data-finance-additional-time]");
  if (!root || !hasPermission("attendance.overtime.decide")) return;
  const toggle = root.querySelector("[data-finance-additional-open]");
  const body = root.querySelector("[data-finance-additional-body]");
  const rows = root.querySelector("[data-finance-additional-rows]");
  const message = root.querySelector("[data-finance-additional-message]");
  const refresh = root.querySelector("[data-finance-additional-refresh]");
  const statusLabel = { pending: "Pendiente", approved: "Aprobado", partially_approved: "Parcialmente aprobado", rejected: "Rechazado" };
  const classification = "8 h diarias y 40 h semanales";
  let busy = false;
  const unique = (items) => {
    const seenIds = new Set();
    return (Array.isArray(items) ? items : []).filter((item) => {
      if (!item?.id) return false;
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    });
  };
  const decisionError = (text) => {
    if (text.includes("OVERTIME_ALREADY_DECIDED")) return "Esa solicitud ya fue decidida y no se puede aprobar otra vez.";
    if (text.includes("DECISION_REASON_REQUIRED")) return "Escribe una razón para la decisión.";
    if (text.includes("PARTIAL_MINUTES_INVALID")) return "Los minutos parciales deben ser mayores que cero.";
    if (text.includes("MINUTES_EXCEED_DETECTED")) return "No se pueden aprobar más minutos de los detectados.";
    if (text.includes("USE_FULL_APPROVAL")) return "Esa cantidad es el total. Usa Aprobar.";
    if (text.includes("FORBIDDEN")) return "No tienes autorización para decidir tiempo adicional.";
    return text || "No se pudo registrar la decisión.";
  };
  const render = (payload) => {
    const pending = unique(payload?.pending);
    const recent = unique(payload?.recent);
    const pendingRows = pending.map((item) => `
        <tr>
          <td>${safeHtml(item.name || "Empleado")}</td>
          <td>${safeHtml(item.clock_out ? formatPortalDate(item.clock_out, { dateStyle: "short", timeStyle: "short" }) : "—")}</td>
          <td>${Number(item.additional_minutes) || 0} min</td>
          <td>${classification}</td>
          <td>Pendiente</td>
          <td><form data-finance-additional-decision="${safeHtml(item.id)}">
            <input name="reason" required placeholder="Razón obligatoria">
            <input name="minutes" type="number" min="1" placeholder="Minutos parciales">
            <button class="button secondary" type="button" data-decision="approve_all">Aprobar</button>
            <button class="button secondary" type="button" data-decision="approve_partial">Aprobar parcialmente</button>
            <button class="button secondary" type="button" data-decision="reject">Rechazar</button>
          </form></td>
        </tr>`).join("");
    const recentRows = recent.map((item) => `
        <tr>
          <td>${safeHtml(item.name || "Empleado")}</td>
          <td>${safeHtml(item.clock_out ? formatPortalDate(item.clock_out, { dateStyle: "short", timeStyle: "short" }) : "—")}</td>
          <td>${Number(item.approved_minutes) || 0} de ${Number(item.additional_minutes) || 0} min</td>
          <td>${classification}</td>
          <td>${safeHtml(statusLabel[item.status] || item.status || "Decidida")}</td>
          <td>Ya decidida</td>
        </tr>`).join("");
    rows.innerHTML = pendingRows || recentRows
      ? pendingRows + recentRows
      : '<tr><td colspan="6">No hay solicitudes pendientes.</td></tr>';
    message.textContent = `${pending.length} solicitud(es) pendiente(s). No se ha registrado ningún pago.`;
  };
  const load = async () => {
    if (busy || !hasPermission("attendance.overtime.decide")) return;
    busy = true;
    refresh.disabled = true;
    message.textContent = "Consultando solicitudes pendientes...";
    try {
      render(await fetchOvertimeReviews());
      try {
        const warnings = await fetchWeeklyHourWarnings();
        const count = Array.isArray(warnings) ? warnings.length : 0;
        if (count) message.textContent = `${count} empleado(s) se acercan a 40 horas programadas esta semana. ${message.textContent}`;
      } catch (error) {
        /* A warning failure must not block the review or attendance punches. */
      }
    } catch (error) {
      message.textContent = error?.message || "No fue posible consultar las solicitudes.";
      rows.innerHTML = '<tr><td colspan="6">Consulta no disponible.</td></tr>';
    } finally {
      busy = false;
      refresh.disabled = false;
    }
  };
  rows.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-decision]");
    if (!button || !rows.contains(button)) return;
    event.preventDefault();
    const form = button.closest("[data-finance-additional-decision]");
    if (!form) return;
    if (busy) return;
    let feedback = form.querySelector("[data-decision-feedback]");
    if (!feedback) {
      feedback = document.createElement("p");
      feedback.className = "form-message";
      feedback.setAttribute("data-decision-feedback", "");
      feedback.setAttribute("role", "status");
      feedback.setAttribute("aria-live", "polite");
      form.appendChild(feedback);
    }
    if (!hasPermission("attendance.overtime.decide")) {
      feedback.textContent = "No tienes permiso para aprobar estas horas.";
      return;
    }
    const decision = button.dataset.decision;
    if (!decision) {
      feedback.textContent = "No se identificó la decisión. Actualiza la página e inténtalo nuevamente.";
      return;
    }
    const reason = String(new FormData(form).get("reason") || "").trim();
    const minutes = new FormData(form).get("minutes");
    if (!reason) {
      feedback.textContent = "Escribe la razón obligatoria antes de aprobar.";
      form.querySelector('[name="reason"]')?.focus();
      return;
    }
    busy = true;
    feedback.textContent = "Guardando decisión en Supabase...";
    message.textContent = "Guardando decisión...";
    form.querySelectorAll("button").forEach((button) => { button.disabled = true; });
    try {
      const result = await decideOvertimeReview(form.dataset.financeAdditionalDecision, decision, minutes === "" ? null : Number(minutes), reason);
      feedback.textContent = "Decisión registrada correctamente.";
      render(result);
      message.textContent = "Decisión registrada. La nómina se recalcula; no se ejecutó un pago.";
    } catch (error) {
      const detail = decisionError(error?.message || "");
      feedback.textContent = detail;
      message.textContent = detail;
    } finally {
      busy = false;
      form.querySelectorAll("button").forEach((button) => { button.disabled = false; });
    }
  });
  toggle.addEventListener("click", () => {
    body.hidden = !body.hidden;
    toggle.setAttribute("aria-expanded", String(!body.hidden));
    if (!body.hidden) load();
  });
  refresh.addEventListener("click", load);
}

function bindOvertimeReviews() {
  const root = document.querySelector("[data-overtime-reviews]");
  if (!root || !hasPermission("attendance.overtime.decide")) return;
  if (root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  root.hidden = false;
  const pending = root.querySelector("[data-overtime-pending]");
  const recent = root.querySelector("[data-overtime-recent]");
  const message = root.querySelector("[data-overtime-message]");
  const refresh = root.querySelector("[data-overtime-refresh]");
  const statusLabel = { pending: "Pendiente", approved: "Aprobado", partially_approved: "Parcialmente aprobado", rejected: "Rechazado" };
  let timer = 0;
  let loading = false;
  const clock = (value) => value ? formatPortalDate(value, { hour: "numeric", minute: "2-digit" }) : "—";
  const when = (value) => value ? formatPortalDate(value, { dateStyle: "medium", timeStyle: "short" }) : "";
  const card = (row, actionable) => `<article class="portal-alert"><header><strong>${safeHtml(row.name || "Empleado")}</strong><span class="attendance-status ${row.status === "pending" ? "is-alert" : "is-done"}">${safeHtml(statusLabel[row.status] || row.status)}</span></header><p>Turno ${clock(row.starts_at)} – ${clock(row.ends_at)}. Salida real ${clock(row.clock_out)}.</p><small>Tiempo adicional detectado: ${row.additional_minutes} min.${row.approved_minutes === null || row.approved_minutes === undefined ? "" : ` Aprobados: ${row.approved_minutes} min.`}${row.decided_by_name ? ` Decidió ${safeHtml(row.decided_by_name)} ${when(row.decided_at)}.` : ""}${row.decision_reason ? ` ${safeHtml(row.decision_reason)}` : ""}</small>${actionable ? `<form data-overtime-decision="${row.id}"><input name="reason" required placeholder="Razón obligatoria"><input name="minutes" type="number" min="1" placeholder="Minutos parciales"><button class="portal-inline-button" type="submit" data-decision="approve_all">Aprobar todo</button><button class="portal-inline-button" type="submit" data-decision="approve_partial">Aprobar parcialmente</button><button class="portal-inline-button" type="submit" data-decision="reject">Rechazar</button></form>` : ""}</article>`;
  const render = (payload) => {
    const open = Array.isArray(payload?.pending) ? payload.pending : [];
    const past = Array.isArray(payload?.recent) ? payload.recent : [];
    pending.innerHTML = open.length ? open.map((row) => card(row, true)).join("") : `<p class="portal-empty">No hay horas extra pendientes.</p>`;
    recent.innerHTML = past.length ? past.map((row) => card(row, false)).join("") : `<p class="portal-empty">No hay decisiones recientes.</p>`;
  };
  const load = async () => {
    if (loading || !hasPermission("attendance.overtime.decide")) return;
    loading = true;
    refresh.disabled = true;
    try {
      render(await fetchOvertimeReviews());
      message.textContent = "Horas extra actualizadas.";
    } catch (error) {
      message.textContent = error.message || "No se pudieron consultar las horas extra.";
    } finally {
      loading = false;
      refresh.disabled = false;
    }
  };
  const decisionError = (text) => {
    if (text.includes("OVERTIME_ALREADY_DECIDED")) return "Esa revisión ya fue procesada. Se actualizó la información.";
    if (text.includes("DECISION_REASON_REQUIRED")) return "Escribe una razón para la decisión.";
    if (text.includes("PARTIAL_MINUTES_INVALID")) return "Los minutos parciales deben ser mayores que cero.";
    if (text.includes("MINUTES_EXCEED_DETECTED")) return "No se pueden aprobar más minutos de los detectados.";
    if (text.includes("USE_FULL_APPROVAL")) return "Esa cantidad es el total. Usa Aprobar todo.";
    if (text.includes("FORBIDDEN")) return "No tienes autorización para decidir horas extra.";
    return text || "No se pudo registrar la decisión.";
  };
  root.addEventListener("submit", async (event) => {
    const form = event.target.closest("[data-overtime-decision]");
    if (!form) return;
    event.preventDefault();
    const decision = event.submitter?.dataset.decision;
    const reason = new FormData(form).get("reason");
    const minutes = new FormData(form).get("minutes");
    try {
      render(await decideOvertimeReview(form.dataset.overtimeDecision, decision, minutes === "" ? null : Number(minutes), reason));
      message.textContent = "Decisión registrada.";
    } catch (error) {
      message.textContent = decisionError(error.message || "");
      if ((error.message || "").includes("OVERTIME_ALREADY_DECIDED")) load();
    }
  });
  refresh.addEventListener("click", load);
  window.addEventListener("pagehide", () => { window.clearInterval(timer); timer = 0; }, { once: true });
  timer = window.setInterval(load, 60000);
  return load();
}

function bindAttendanceOperationalAlerts() {
  const root = document.querySelector("[data-attendance-alerts]");
  if (!root || !hasPermission("attendance.alerts.read")) return;
  if (root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  root.hidden = false;
  const list = root.querySelector("[data-alerts-list]");
  const message = root.querySelector("[data-alerts-message]");
  const refresh = root.querySelector("[data-alerts-refresh]");
  const labels = {
    late: "Tardanza",
    missing_clock_in: "No ha ponchado entrada",
    lunch_exceeded: "Almuerzo excedido",
    missing_lunch: "Falta registro de almuerzo",
    early_clock_out: "Salida temprana",
    missing_clock_out: "Falta ponche de salida",
    inconsistent_sequence: "Secuencia de ponches inconsistente"
  };
  const statusLabel = { active: "Activa", auto_resolved: "Resuelta automáticamente", reviewed: "Revisada" };
  const operationalDay = (date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Puerto_Rico" }).format(date);
  const alertDayLabel = (value) => {
    const [year, month, day] = String(value || "").slice(0, 10).split("-").map(Number);
    if (!year || !month || !day) return "";
    return new Intl.DateTimeFormat("es-PR", { timeZone: "America/Puerto_Rico", day: "numeric", month: "short", year: "numeric" }).format(new Date(Date.UTC(year, month - 1, day, 16, 0, 0)));
  };
  let shownDay = operationalDay();
  let timer = 0;
  let loading = false;
  const detail = (row) => {
    const d = row.details || {};
    const clock = (value) => value ? formatPortalDate(value, { hour: "numeric", minute: "2-digit" }) : "";
    if (row.alert_type === "late") return `Entrada ${clock(d.clock_in)}. Tardanza de ${d.late_minutes} min.`;
    if (row.alert_type === "lunch_exceeded") return `Excede el almuerzo por ${d.exceeded_minutes} min.`;
    if (row.alert_type === "early_clock_out") return `Salió ${d.early_minutes} min antes del fin del turno.`;
    if (row.alert_type === "missing_clock_in") return "El turno ya pasó la tolerancia y no hay entrada.";
    if (row.alert_type === "missing_lunch") return "El turno terminó sin registros de almuerzo.";
    if (row.alert_type === "missing_clock_out") return "El turno terminó y no hay salida.";
    return "La secuencia de ponches no es válida.";
  };
  const render = (rows) => {
    list.innerHTML = rows.length ? rows.map((row) => `<article class="portal-alert"><header><strong>${safeHtml(row.name || "Empleado")}</strong><span class="attendance-status ${row.status === "active" ? "is-alert" : "is-done"}">${safeHtml(statusLabel[row.status] || row.status)}</span></header><p>${safeHtml(labels[row.alert_type] || row.alert_type)}</p><small>${safeHtml(alertDayLabel(row.alert_date))}. ${safeHtml(detail(row))}${row.review_comment ? ` Comentario: ${row.review_comment}` : ""}</small>${row.status === "reviewed" ? "" : `<form data-alert-review="${row.id}"><input name="comment" maxlength="500" placeholder="Comentario opcional"><button class="portal-inline-button" type="submit">Revisada</button></form>`}</article>`).join("") : `<p class="portal-empty">No hay alertas operativas para hoy.</p>`;
  };
  const load = async () => {
    const day = operationalDay();
    if (day !== shownDay) {
      shownDay = day;
      const date = document.querySelector("[data-portal-date]");
      if (date) date.textContent = formatPortalDate(new Date(), { weekday: "long", month: "long", day: "numeric" });
    }
    if (loading || !hasPermission("attendance.alerts.read")) return;
    loading = true;
    refresh.disabled = true;
    try {
      render(await fetchAttendanceAlerts());
      message.textContent = "Alertas actualizadas.";
    } catch (error) {
      message.textContent = error.message || "No se pudieron consultar las alertas.";
    } finally {
      loading = false;
      refresh.disabled = false;
    }
  };
  list.addEventListener("submit", async (event) => {
    const form = event.target.closest("[data-alert-review]");
    if (!form) return;
    event.preventDefault();
    try {
      render(await reviewAttendanceAlert(form.dataset.alertReview, new FormData(form).get("comment")));
      message.textContent = "Alerta marcada como revisada.";
    } catch (error) {
      message.textContent = error.message || "No se pudo revisar la alerta.";
    }
  });
  refresh.addEventListener("click", load);
  window.addEventListener("pagehide", () => { window.clearInterval(timer); timer = 0; }, { once: true });
  timer = window.setInterval(load, 60000);
  return load();
}

function calendarDateLabel(iso) {
  const [year, month, day] = String(iso || "").split("-").map(Number);
  if (!year || !month || !day) return "";
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("es-PR", {
    weekday: "long", day: "numeric", month: "short", timeZone: "UTC"
  });
}

function addCalendarDays(iso, days) {
  const [year, month, day] = String(iso || "").split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function bindMyAssignedShifts(employee) {
  const section = document.querySelector("[data-my-shifts]");
  if (!section) return;
  const habitual = section.querySelector("[data-portal-habitual]");
  if (habitual) habitual.textContent = employee?.horario ? presentClock(employee.horario) : "Sin horario habitual en el expediente";
  const assigned = section.querySelector("[data-my-shifts-assigned]");
  if (!employee || !hasPermission("schedules.read.self")) {
    if (assigned) assigned.hidden = true;
    return;
  }
  const list = section.querySelector("[data-my-shifts-list]");
  const label = section.querySelector("[data-my-shifts-label]");
  let weekFrom = null;
  let weekTo = null;
  const renderDay = (day) => {
    const lines = [];
    if (day.day_off) lines.push("<span>Libre</span>");
    (day.shifts || []).forEach((shift) => lines.push(`<span>${safeHtml(describeAssignedShift(shift))}</span>`));
    (day.withdrawn || []).forEach((shift) => lines.push(`<span>${safeHtml(describeAssignedShift(shift))}</span>`));
    if (!day.day_off && !(day.shifts || []).length) lines.push("<span>Sin turno asignado</span>");
    return `<article class="portal-shift-day"><strong>${safeHtml(calendarDateLabel(day.shift_date))}</strong>${lines.join("")}</article>`;
  };
  const load = async (from, to) => {
    const data = await listMyAssignedShifts(from, to);
    weekFrom = data.from;
    weekTo = data.to;
    if (habitual && data.habitual) habitual.textContent = presentClock(data.habitual);
    label.textContent = `${calendarDateLabel(weekFrom)} – ${calendarDateLabel(weekTo)}`;
    list.innerHTML = (data.days || []).map(renderDay).join("") || `<p class="portal-empty">Sin turno asignado</p>`;
  };
  section.querySelector("[data-my-shifts-prev]").addEventListener("click", () => {
    if (!weekFrom || !weekTo) return;
    load(addCalendarDays(weekFrom, -7), addCalendarDays(weekTo, -7)).catch((error) => { list.innerHTML = `<p class="portal-empty">${safeHtml(assignedShiftMessage(error, "No se pudo cargar el horario."))}</p>`; });
  });
  section.querySelector("[data-my-shifts-next]").addEventListener("click", () => {
    if (!weekFrom || !weekTo) return;
    load(addCalendarDays(weekFrom, 7), addCalendarDays(weekTo, 7)).catch((error) => { list.innerHTML = `<p class="portal-empty">${safeHtml(assignedShiftMessage(error, "No se pudo cargar el horario."))}</p>`; });
  });
  load(null, null).catch((error) => { list.innerHTML = `<p class="portal-empty">${safeHtml(assignedShiftMessage(error, "No se pudo cargar el horario."))}</p>`; });
}

function executiveStaffRows(employees, shifts) {
  const priority = { INCONSISTENCIA: 5, "NO HA PONCHADO": 4, TRABAJANDO: 3, ALMUERZO: 2, "JORNADA TERMINADA": 1 };
  const people = new Map();
  const known = new Map((employees || []).map((employee) => [employee.id, employee]));
  const include = (employee) => employee?.accessProfile !== "director_ejecutivo" && (!employee?.statusCode || employee.statusCode === "activo");
  for (const employee of employees || []) {
    if (!include(employee)) continue;
    people.set(employee.id, { employee, status: "SIN TURNO", rank: 0 });
  }
  for (const shift of shifts || []) {
    const employee = known.get(shift.employee_id);
    if (employee?.accessProfile === "director_ejecutivo") continue;
    if (employee && !include(employee)) continue;
    const rank = priority[shift.status] || 0;
    const current = people.get(shift.employee_id);
    if (!current || rank > current.rank) {
      people.set(shift.employee_id, {
        employee: employee || { id: shift.employee_id, nombreCompleto: shift.name || "Empleado", avatar: "" },
        status: shift.status || "SIN TURNO",
        rank
      });
    }
  }
  return [...people.values()].sort((a, b) => executivePersonName(a.employee).localeCompare(executivePersonName(b.employee), "es"));
}

function executivePersonName(employee) {
  return employee?.nombreCompleto || `${employee?.nombre || ""} ${employee?.apellidos || ""}`.trim() || "Empleado";
}

function executivePhotoUrl(employee) {
  const photo = String(employee?.foto || "");
  return /^https:\/\//.test(photo) ? photo : "";
}

function executivePhoneHref(phone) {
  const text = String(phone || "").trim();
  if (!/^[0-9+().\-\s]{7,24}$/.test(text)) return "";
  const href = text.replace(/[^\d+]/g, "");
  return /^\+?[0-9]{7,15}$/.test(href) ? `tel:${href}` : "";
}

function executiveUpcomingEvents(events, today) {
  return (events || [])
    .filter((event) => String(event?.event_date || "") >= String(today || ""))
    .sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)) || String(a.start_time || "").localeCompare(String(b.start_time || "")));
}

function executiveEventTime(value) {
  return typeof displayClock === "function" ? displayClock(value) : "";
}

function executiveEventDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  if (!match) return "";
  return new Intl.DateTimeFormat("es-PR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
}

function executiveStaffLabel(status) {
  const labels = {
    "SIN TURNO": "Sin turno",
    TRABAJANDO: "Trabajando",
    ALMUERZO: "Almuerzo",
    "JORNADA TERMINADA": "Jornada terminada",
    "NO HA PONCHADO": "No ha ponchado",
    INCONSISTENCIA: "Inconsistencia"
  };
  return labels[status] || status || "Sin turno";
}

async function bindExecutiveEmployeePortal(profile, employee) {
  const root = document.querySelector("[data-employee-portal]");
  root?.classList.add("is-executive");
  document.title = "Mi Espacio Ejecutivo | Museo de la Música";
  const heading = document.querySelector(".portal-welcome h1");
  if (heading) heading.textContent = "Mi Espacio Ejecutivo";
  const role = document.querySelector("[data-portal-role]");
  if (role) role.textContent = employeeDisplayName(employee);
  const date = document.querySelector("[data-portal-date]");
  if (date) date.textContent = formatPortalDate(new Date(), { weekday: "long", month: "long", day: "numeric" });
  document.querySelector("[data-portal-account]")?.closest(".portal-section")?.setAttribute("hidden", "");
  document.querySelector(".portal-clock-card")?.setAttribute("hidden", "");
  document.querySelector("[data-my-shifts]")?.setAttribute("hidden", "");
  document.querySelector("[data-portal-time-list]")?.closest(".portal-section")?.setAttribute("hidden", "");
  document.querySelector("[data-portal-corrections]")?.setAttribute("hidden", "");
  document.querySelector("[data-executive-space]")?.removeAttribute("hidden");
  document.querySelector("[data-portal-logout]")?.addEventListener("click", () => clearLoginState(true, "logout"));
  renderPortalTools();
  const notifications = document.querySelector("[data-portal-notifications]")?.closest(".portal-section");
  if (notifications) notifications.hidden = !hasPermission("notifications.read.self");
  if (hasPermission("notifications.read.self")) {
    fetchOwnSupabaseNotifications(5).then(renderPortalNotifications).catch(() => {
      const list = document.querySelector("[data-portal-notifications]");
      if (list) list.innerHTML = '<p class="portal-empty">No se pudieron cargar los avisos.</p>';
    });
  }
  const employeesPromise = fetchSupabaseEmployees();
  await Promise.allSettled([
    renderExecutiveAttendance(employeesPromise),
    renderExecutiveDirectory(employeesPromise),
    renderExecutiveCalendar(),
    renderExecutiveFinance(profile, null)
  ]);
}

async function renderExecutiveAttendance(employeesPromise) {
  const body = document.querySelector("[data-executive-staff]");
  if (!body) return;
  const show = (text) => { body.innerHTML = `<p class="portal-empty">${safeHtml(text)}</p>`; };
  try {
    if (!hasPermission("attendance.today.read")) {
      show("No tiene permiso para consultar la asistencia de hoy.");
      return;
    }
    const [employees, shifts] = await Promise.all([employeesPromise, fetchTodayStaffStatus()]);
    const rows = executiveStaffRows(employees, shifts);
    body.innerHTML = rows.length ? rows.map((row) => {
      const name = executivePersonName(row.employee);
      const photo = executivePhotoUrl(row.employee);
      const portrait = photo
        ? `<img class="executive-photo" src="${safeHtml(photo)}" alt="">`
        : `<span class="executive-avatar" aria-hidden="true">${safeHtml(row.employee.avatar || name.slice(0, 1))}</span>`;
      return `<div class="executive-staff-row"><span>${portrait}</span><strong>${safeHtml(name)}</strong><span class="executive-status" data-status="${safeHtml(row.status)}">${safeHtml(executiveStaffLabel(row.status))}</span></div>`;
    }).join("") : `<p class="portal-empty">No hay personal activo para mostrar.</p>`;
  } catch (error) {
    show(error.message || "No se pudo consultar la asistencia.");
  }
}

async function renderExecutiveDirectory(employeesPromise) {
  const list = document.querySelector("[data-executive-directory]");
  const search = document.querySelector("[data-executive-directory-search]");
  if (!list) return;
  try {
    const employees = await employeesPromise;
    const render = () => {
      const query = String(search?.value || "").trim().toLocaleLowerCase("es");
      const visible = employees.filter((employee) => executivePersonName(employee).toLocaleLowerCase("es").includes(query));
      list.innerHTML = visible.length ? visible.map((employee) => {
        const name = executivePersonName(employee);
        const photo = executivePhotoUrl(employee);
        const portrait = photo
          ? `<img class="executive-photo" src="${safeHtml(photo)}" alt="">`
          : `<span class="executive-avatar" aria-hidden="true">${safeHtml(employee.avatar || name.slice(0, 1))}</span>`;
        const role = [employee.posicion, employee.departamento].filter(Boolean).join(" · ");
        const phone = executivePhoneHref(employee.telefono);
        const phoneHtml = phone
          ? `<a class="executive-phone" href="${safeHtml(phone)}">${safeHtml(employee.telefono)}</a>`
          : "";
        return `<article class="executive-person">${portrait}<div><strong>${safeHtml(name)}</strong><span>${safeHtml(role || "Sin puesto registrado")}</span>${phoneHtml}</div></article>`;
      }).join("") : `<p class="portal-empty">Ningún nombre coincide.</p>`;
    };
    search?.addEventListener("input", render);
    render();
  } catch (error) {
    list.innerHTML = `<p class="portal-empty">${safeHtml(error.message || "No se pudo consultar el directorio.")}</p>`;
  }
}

async function renderExecutiveCalendar() {
  const list = document.querySelector("[data-executive-calendar]");
  if (!list) return;
  try {
    const events = executiveUpcomingEvents(await fetchSupabaseCalendarEvents("general"), puertoRicoToday());
    list.innerHTML = events.length ? events.map((event) => {
      const time = executiveEventTime(event.start_time);
      const place = String(event.location || "").trim();
      return `<article class="executive-event"><time datetime="${safeHtml(event.event_date)}">${safeHtml(executiveEventDate(event.event_date))}${time ? ` · ${safeHtml(time)}` : ""}</time><strong>${safeHtml(event.title || "Actividad")}</strong>${place ? `<span>${safeHtml(place)}</span>` : ""}</article>`;
    }).join("") : `<p class="portal-empty">No hay actividades próximas.</p>`;
  } catch (error) {
    list.innerHTML = `<p class="portal-empty">${safeHtml(error.message || "No se pudo consultar el calendario.")}</p>`;
  }
}

function renderExecutiveFinanceResult(result) {
  const totals = document.querySelector("[data-executive-finance-totals]");
  const message = document.querySelector("[data-executive-finance-message]");
  if (!totals || !message) return;
  if (!result || result.status !== "ready") {
    totals.hidden = true;
    totals.textContent = "";
    message.innerHTML = `<strong>Resumen financiero no disponible</strong><span>${safeHtml(result?.message || "No se pudo consultar el resumen.")}</span>`;
    return;
  }
  const money = (value) => Number(value).toLocaleString("es-PR", { style: "currency", currency: "USD" });
  const included = (result.months || []).filter((month) => month.included);
  const caption = included.length ? `${financeCalendarMonths()[included[0].month - 1]} ${included[0].year}${included.length > 1 ? ` – ${financeCalendarMonths()[included.at(-1).month - 1]} ${included.at(-1).year}` : ""}` : "";
  message.replaceChildren();
  if (caption) {
    const period = document.createElement("span");
    period.textContent = caption;
    message.append(period);
  }
  totals.hidden = false;
  totals.innerHTML = `<div><span>Total ingresos</span><strong>${money(result.income)}</strong></div><div><span>Total gastos (incluyendo nómina)</span><strong>${money(result.expense)}</strong></div><div><span>Balance neto</span><strong>${money(result.net)}</strong></div>`;
}

async function loadExecutiveFinance(profile, range) {
  if (!hasPermission("finance.read")) {
    return { status: "blocked", message: "No tiene permiso para consultar las finanzas." };
  }
  if (typeof executiveFinanceSummary !== "function") {
    return { status: "blocked", message: "No se pudo consultar el resumen." };
  }
  const today = puertoRicoToday();
  let fiscalStartMonth;
  if (range) {
    const selected = executiveFinanceSelectedMonths(range);
    if (selected.error) return executiveFinanceSummary({ today, range, movements: [] });
  } else {
    const museumRows = await supabaseGet(`/rest/v1/museums?select=fiscal_year_start_month&id=eq.${encodeURIComponent(profile.museum_id)}&limit=1`);
    fiscalStartMonth = Number(museumRows[0]?.fiscal_year_start_month);
    const fiscal = executiveFinanceFiscalWindow(fiscalStartMonth, today);
    if (fiscal.error) return executiveFinanceSummary({ fiscalStartMonth, today, movements: [] });
  }
  const movements = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await fetchActiveFinanceMovements(profile.museum_id, offset);
    movements.push(...page.map((movement) => {
      const line = movement.finance_budget_lines || {};
      return {
        id: movement.id,
        occurred_on: movement.occurred_on,
        amount: movement.amount,
        voided_at: movement.voided_at,
        record_type: line.record_type,
        category: line.category,
        counts_in_operating_balance: line.counts_in_operating_balance
      };
    }));
    if (page.length < 1000) break;
  }
  return executiveFinanceSummary({ today, fiscalStartMonth, range, movements });
}

async function renderExecutiveFinance(profile, range) {
  const message = document.querySelector("[data-executive-finance-message]");
  if (message && !range) message.textContent = "Consultando movimientos…";
  try {
    renderExecutiveFinanceResult(await loadExecutiveFinance(profile, range));
  } catch (error) {
    renderExecutiveFinanceResult({ status: "blocked", message: error.message || "No se pudo consultar el resumen." });
  }
}

function bindExecutiveFinanceControls(profile) {
  const globalButton = document.querySelector("[data-executive-finance-global]");
  const rangeButton = document.querySelector("[data-executive-finance-range]");
  const form = document.querySelector("[data-executive-finance-form]");
  if (!globalButton || !rangeButton || !form || form.dataset.bound === "1") return;
  form.dataset.bound = "1";
  const today = puertoRicoToday();
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const months = financeCalendarMonths();
  const fill = (select, selected) => {
    select.innerHTML = months.map((name, index) => `<option value="${index + 1}"${index + 1 === selected ? " selected" : ""}>${name}</option>`).join("");
  };
  fill(form.elements.fromMonth, month);
  fill(form.elements.toMonth, month);
  [form.elements.fromYear, form.elements.toYear].forEach((select) => {
    select.innerHTML = [year - 1, year, year + 1].map((value) => `<option value="${value}"${value === year ? " selected" : ""}>${value}</option>`).join("");
  });
  const activate = (global) => {
    globalButton.setAttribute("aria-selected", global ? "true" : "false");
    rangeButton.setAttribute("aria-selected", global ? "false" : "true");
    form.hidden = global;
  };
  globalButton.addEventListener("click", () => {
    activate(true);
    renderExecutiveFinance(profile, null);
  });
  rangeButton.addEventListener("click", () => {
    activate(false);
    const totals = document.querySelector("[data-executive-finance-totals]");
    const message = document.querySelector("[data-executive-finance-message]");
    if (totals) { totals.hidden = true; totals.textContent = ""; }
    if (message) message.textContent = "Elija el mes inicial y el mes final.";
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    renderExecutiveFinance(profile, {
      from: { year: Number(form.elements.fromYear.value), month: Number(form.elements.fromMonth.value) },
      to: { year: Number(form.elements.toYear.value), month: Number(form.elements.toMonth.value) }
    });
  });
}

function needsEarlyPunchConfirmation(action, latestEvent, now = Date.now()) {
  const previousType = action === "lunch_out" ? "clock_in" : action === "clock_out" ? "lunch_in" : null;
  if (!previousType || latestEvent?.event_type !== previousType) return false;
  const previousAt = Date.parse(latestEvent.occurred_at);
  // A missing or invalid timestamp is not evidence that the full hour elapsed.
  if (!Number.isFinite(previousAt)) return true;
  const elapsed = now - previousAt;
  return elapsed < 60 * 60 * 1000;
}

async function renderAttendanceMorningBrief(employee) {
  const section = document.querySelector("[data-morning-brief]");
  if (!section || !["administrador_general", "director_ejecutivo", "gerente_administrativo"].includes(employee?.accessProfile)) return;
  section.hidden = false;
  const target = section.querySelector("[data-brief-rows]");
  const live = section.querySelector("[data-live-limit]");
  let refreshing = false;
  const refreshLimits = async () => {
    if (refreshing || document.hidden) return;
    refreshing = true;
    try {
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Puerto_Rico", year:"numeric", month:"2-digit", day:"2-digit" }).format(new Date());
      const notices = await supabaseGet("/rest/v1/employee_notifications?select=message&category=eq.attendance_daily_limit&recipient_user_id=eq." +
        encodeURIComponent(employee.authUserId) + "&attendance_day=eq." + encodeURIComponent(day) + "&order=created_at.desc");
      live.replaceChildren(...notices.map(n => {
        const item = document.createElement("p");
        item.textContent = n.message;
        return item;
      }));
    } catch { live.textContent = "No se pudieron consultar los avisos de hoy."; }
    finally { refreshing = false; }
  };
  const interval = window.setInterval(refreshLimits, 60000);
  window.addEventListener("pagehide", () => window.clearInterval(interval), { once:true });
  target.textContent = "Consultando asistencia…";
  try {
    const rows = await supabasePost("/rest/v1/rpc/open_attendance_morning_brief", {});
    void refreshLimits();
    target.replaceChildren();
    const week = attendancePeriodBounds("week", puertoRicoToday());
    const shortDate = new Intl.DateTimeFormat("es-PR", { day: "numeric", month: "short", timeZone: "UTC" });
    const label = iso => shortDate.format(new Date(iso + "T00:00:00Z"));
    section.querySelector("[data-brief-period]").textContent = `Semana del ${label(week.from)} al ${label(week.to)}`;
    const more = section.querySelector("[data-brief-more]");
    const ordered = rows.filter(row => row.day <= week.to).sort((a, b) => b.day.localeCompare(a.day));
    const dayLabel = new Intl.DateTimeFormat("es-PR", { dateStyle: "full", timeZone: "UTC" });
    let index = 0;
    function appendWeek(from) {
      let daySection;
      let previousDay;
      while (index < ordered.length && ordered[index].day >= from) {
        const row = ordered[index++];
        if (row.day !== previousDay) {
          daySection = document.createElement("section");
          daySection.className = "attendance-brief-day";
          const heading = document.createElement("h3");
          heading.textContent = dayLabel.format(new Date(row.day + "T00:00:00Z"));
          daySection.append(heading);
          target.append(daySection);
          previousDay = row.day;
        }
        const article = document.createElement("article");
        const name = document.createElement("strong");
        name.textContent = row.employee;
        const detail = document.createElement("p");
        detail.textContent = (row.pending ? "Revisar · " : "Resuelto · ") + row.details;
        const link = document.createElement("a");
        link.textContent = "Ver con INSTITUVA AI";
        link.href = "asistente-ia.html?context=asistencia";
        link.addEventListener("click", () => {
          // The case stays in this authenticated tab, outside the URL and access logs.
          sessionStorage.setItem("attendance-ai-case", JSON.stringify({
            user: getSupabaseSession()?.user?.id, employee: row.employee, day: row.day
          }));
        });
        article.append(name, detail, link);
        daySection.append(article);
      }
      more.hidden = index >= ordered.length;
    }
    appendWeek(week.from);
    if (!index) target.textContent = "Sin incidencias en el resumen de esta semana.";
    more.onclick = () => {
      if (index >= ordered.length) return;
      const previous = attendancePeriodBounds("week", ordered[index].day);
      appendWeek(previous.from);
    };
  } catch {
    target.textContent = "No se pudo cargar el resumen de Asistencia.";
  }
}

async function bindEmployeePortal() {
  if (!document.querySelector("[data-employee-portal]")) return;
  const session = getSupabaseSession();
  if (!session?.access_token) { window.location.replace(`login.html?environment=${encodeURIComponent(museoEnvironment.name)}`); return; }
  const profile = await fetchSupabaseProfile();
  let employee = null;
  try {
    employee = await fetchOwnSupabaseEmployee();
  } catch (error) {
    if (!String(error?.message || "").includes("ambiguo")) throw error;
    document.querySelector(".portal-clock-card")?.setAttribute("hidden", "");
    const account = document.querySelector("[data-portal-account]");
    if (account) account.textContent = "No se pudo confirmar un vínculo único de empleado.";
    return;
  }
  if (employee?.accessProfile === "administrador_general") {
    const brief = document.querySelector("[data-morning-brief]");
    const staff = document.querySelector('[aria-labelledby="executive-staff-title"]');
    const welcome = document.querySelector(".portal-welcome");
    if (brief && staff && welcome) {
      welcome.after(brief);
      if (hasPermission("attendance.today.read")) {
        brief.before(staff);
        void renderExecutiveAttendance(fetchSupabaseEmployees());
      }
    }
  }
  await renderAttendanceMorningBrief(employee);
  if (employee?.accessProfile === "director_ejecutivo") {
    bindExecutiveFinanceControls(profile);
    await bindExecutiveEmployeePortal(profile, employee);
    return;
  }
  document.querySelector("[data-portal-name]").textContent = employee ? employeeDisplayName(employee) : (profile?.full_name || session.user?.email || "Usuario");
  document.querySelector("[data-portal-role]").textContent = employee?.posicion || (hasPermission("attendance.corrections.approve") ? "Recursos Humanos" : "Usuario autorizado");
  bindMyAssignedShifts(employee);
  if (!employee) {
    document.querySelector(".portal-clock-card")?.setAttribute("hidden", "");
    document.querySelector("[data-portal-time-list]")?.closest(".portal-section")?.setAttribute("hidden", "");
    document.querySelector("[data-portal-corrections]")?.setAttribute("hidden", "");
  }
  const personal = { clock: Boolean(employee && hasPermission("time.clock")), attendance: Boolean(employee && hasPermission("time.read.self")), schedule: Boolean(employee && hasPermission("schedules.read.self")) };
  document.querySelector(".portal-clock-card").hidden = !personal.clock && !personal.schedule;
  const scheduleLine = document.querySelector(".portal-schedule");
  if (scheduleLine) scheduleLine.hidden = !personal.schedule;
  document.querySelector("[data-portal-corrections]").hidden = !employee || !hasPermission("attendance.corrections.request");
  document.querySelector("[data-portal-notifications]").closest(".portal-section").hidden = !hasPermission("notifications.read.self");
  document.querySelector("[data-portal-clock-button]").hidden = !personal.clock;
  document.querySelector("[data-portal-time-list]").closest(".portal-section").hidden = !personal.attendance;
  document.querySelector("[data-portal-account]").textContent = employee ? [employeeDisplayName(employee), employee.correo, employee.telefono].filter(Boolean).join(" · ") : (profile.full_name || profile.email || "Mi cuenta");
  document.querySelector("[data-portal-date]").textContent = formatPortalDate(new Date(), { weekday: "long", month: "long", day: "numeric" });
  bindAttendanceOperationalAlerts();
  bindPunchCorrections();
  bindOvertimeReviews();
  const button = document.querySelector("[data-portal-clock-button]");
  const status = document.querySelector("[data-portal-clock-status]");
  const message = document.querySelector("[data-portal-message]");
  let latestPunchEvent = null;
  let punchInFlight = false;
  const actionLabels = {
    clock_in: "Registrar entrada",
    lunch_out: "Salida a almuerzo",
    lunch_in: "Regreso de almuerzo",
    clock_out: "Registrar salida"
  };
  const currentShiftPunchAction = (events) => {
    const operative = [...(events || [])].sort((a, b) => new Date(a.occurred_at) - new Date(b.occurred_at));
    const latest = operative[operative.length - 1]?.event_type;
    if (!latest) return "clock_in";
    if (latest === "clock_in") return "lunch_out";
    if (latest === "lunch_out") return "lunch_in";
    if (latest === "lunch_in") return "clock_out";
    return null;
  };
  const historicalShiftNote = (openShifts) => {
    const prior = (openShifts || [])[0];
    if (!prior?.shift_date) return "";
    const label = new Intl.DateTimeFormat("es-PR", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${prior.shift_date}T12:00:00Z`));
    return prior.excluded
      ? `Jornada del ${label} inconsistente y excluida. No afecta el ponche de hoy.`
      : `Jornada del ${label} inconsistente. No afecta el ponche de hoy.`;
  };
  const requestPresence = () => new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error("Este dispositivo no permite validar la ubicacion.")); return; }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ method: "geolocation", latitude: coords.latitude, longitude: coords.longitude, accuracy_meters: coords.accuracy }),
      () => reject(new Error("Debe permitir la ubicacion para confirmar que esta en el Museo.")),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  });
  const refresh = async () => {
    const [entries, state] = await Promise.all([
      personal.attendance ? fetchOwnSupabaseTimeEntries(7, employee.id) : [],
      personal.clock ? fetchMyCurrentPunchState() : { events: [], historical_open: [] }
    ]);
    renderPortalTimeEntries(entries);
    const events = state?.events || [];
    const action = currentShiftPunchAction(events);
    const latest = [...events].sort((a, b) => new Date(a.occurred_at) - new Date(b.occurred_at));
    const lastEvent = latest[latest.length - 1];
    latestPunchEvent = lastEvent || null;
    const note = document.querySelector("[data-portal-shift-note]");
    button.hidden = !personal.clock;
    button.disabled = !action;
    if (action) {
      button.dataset.action = action;
      button.textContent = actionLabels[action];
    } else {
      delete button.dataset.action;
      button.textContent = "Jornada completada";
    }
    button.classList.toggle("is-clocked-in", action && action !== "clock_in");
    status.textContent = lastEvent ? `Ultimo registro: ${formatPortalDate(lastEvent.occurred_at, { hour: "numeric", minute: "2-digit" })}` : "Fuera de turno";
    if (note) {
      const text = historicalShiftNote(state?.historical_open);
      note.hidden = !text;
      note.textContent = text;
    }
  };
  button.addEventListener("click", async () => {
    if (!personal.clock || !button.dataset.action || punchInFlight) return;
    const requestedAction = button.dataset.action;
    punchInFlight = true;
    button.disabled = true;
    try {
      if (needsEarlyPunchConfirmation(requestedAction, latestPunchEvent)) {
        const question = requestedAction === "lunch_out"
          ? "¿Estás seguro de que deseas salir a almuerzo?"
          : "¿Estás seguro de que deseas finalizar tu jornada laboral?";
        if (!window.confirm(question)) {
          message.textContent = "Ponche cancelado. No se registró ningún cambio.";
          message.className = "portal-message";
          return;
        }
      }
      message.textContent = "Validando presencia fisica...";
      const presence = await requestPresence();
      await clockSupabaseEmployeeTime(requestedAction, presence);
      await refresh();
      message.textContent = "Ponche registrado correctamente.";
      message.className = "portal-message success";
    } catch (error) {
      message.textContent = error.message || "No se pudo registrar el ponche.";
      message.className = "portal-message error";
    } finally {
      punchInFlight = false;
      button.disabled = !button.dataset.action;
    }
  });
  document.querySelector("[data-portal-logout]")?.addEventListener("click", () => clearLoginState(true, "logout"));
  renderPortalTools();
  if (employee?.accessProfile === "gerente_administrativo") await bindAdministrativeSpace(profile, employee);
  await Promise.all([refresh(), hasPermission("notifications.read.self") ? fetchOwnSupabaseNotifications(5).then(renderPortalNotifications) : Promise.resolve(), employee && hasPermission("attendance.corrections.request") ? bindPortalAttendanceCorrections() : Promise.resolve()]).catch((error) => { message.textContent = error.message || "No se pudo cargar la información personal."; message.className = "portal-message error"; });
}
function ensureEnvironmentOnLocalAuthCallback() {
  // Never guess or change the Auth environment while handling credentials.
  return false;
}

function redirectAuthCallbackToLogin() {
  const params = getAuthCallbackParams();
  if (!isPasswordSetupCallback(params) || isLoginPage()) return false;
  // Old links to another page must not re-export credentials through a second URL.
  const clean = new URL(window.location.href);
  ["type", "access_token", "refresh_token", "token_hash", "invitation_token", "code", "expires_in", "token_type", "error_description", "error", "error_code"].forEach(key => clean.searchParams.delete(key));
  window.history.replaceState(null, "", clean.pathname + clean.search);
  Object.keys(params).forEach(key => { params[key] = null; delete params[key]; });
  delete window.__instituvaAuthCallback;
  sessionStorage.removeItem(`${passwordSetupPendingKey}-session`);
  clearPasswordSetupPending();
  clearPasswordSetupVerifier();
  const next = new URL(passwordRecoveryRedirectUrl());
  next.searchParams.set("reason", "invalid-link");
  window.location.replace(next.href);
  return true;
}

function bindInstituvaAppLinks() {
  if (typeof instituvaAppUrl !== "function") return;
  document.querySelectorAll("[data-instituva-app-path]").forEach((element) => {
    const path = element.getAttribute("data-instituva-app-path");
    if (!path) return;
    const url = instituvaAppUrl(path);
    element.setAttribute("href", url);
    element.setAttribute("rel", "noopener noreferrer");
    element.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const href = element.getAttribute("href");
      if (!href || href === "#") {
        event.preventDefault();
        window.location.assign(url);
      }
    });
  });
}

async function initApp() {
  if (ensureEnvironmentOnLocalAuthCallback()) return;
  if (redirectAuthCallbackToLogin()) return;
  // Recovery/invite must stay on login until the password is saved.
  if (!isLoginPage() && isPasswordSetupPending()) {
    window.location.replace(passwordRecoveryRedirectUrl());
    return;
  }
  bindInstituvaAppLinks();
  if (isLoginPage()) {
    bindLoginDemo();
    return;
  }
  if (!getSupabaseSession()?.access_token) {
    window.location.replace(loginUrlWithReturn(getCurrentPage() === "dashboard.html" || getCurrentPage() === "index.html" ? "" : getCurrentPage()));
    return;
  }
  try {
    await refreshCurrentPermissions();
  } catch {
    clearLoginState(false);
    window.location.replace(loginUrlWithReturn(""));
    return;
  }
  if (enforceAuthenticatedPageAccess()) return;
  const canUseSupportAi = async () => {
    if (!instituvaAiUiEnabled || !isSupportAccountDisplay()) return false;
    const context = await fetchSupabaseProfile().catch(() => null);
    return context?.role === "instituva_support" && context.status === "active" &&
      context.id === getSupabaseSession()?.user?.id && Boolean(context.museum_id);
  };
  // The AI companion is self-contained. Never initialize unrelated museum
  // modules inside the iframe: an exception there could leave the page hidden.
  if (getCurrentPage() === "asistente-ia.html") {
    try {
      // Fail closed if the employee record cannot be verified.
      const support = await canUseSupportAi();
      const loaded = !support && await syncEmployeeCacheFromSupabase();
      if (!loaded && !support) throw Error("EMPLOYEE_LOOKUP_UNAVAILABLE");
      const allowedProfiles = new Set([
        "administrador_general", "director_ejecutivo",
        "gerente_administrativo", "gerente_museografica"
      ]);
      const userId = getSupabaseSession()?.user?.id || "";
      const allowedEmployee = loaded && getEmployeeRecords().some(employee =>
        employee.authUserId === userId && employee.statusCode === "activo" &&
        allowedProfiles.has(employee.accessProfile));
      if (!instituvaAiUiEnabled || !(support || allowedEmployee)) {
        showProtectedAccessDenied("Su perfil no autoriza utilizar INSTITUVA AI.");
        return;
      }
      if (typeof bindInstituvaAi !== "function") throw Error("AI_SCRIPT_UNAVAILABLE");
      bindInstituvaAi();
      document.body.classList.add("app-ready");
    } catch {
      showProtectedAccessDenied("No se pudo inicializar INSTITUVA AI. Actualice la página o contacte al administrador.");
    }
    return;
  }
  renderSidebar();
  renderHeader();
  renderFooter();
  filterDashboardModules();
  filterProfileModuleLinks();
  renderInlineIcons();
  bindHeaderActions();
  document.body.classList.add("app-ready");
  await syncEmployeeCacheFromSupabase().catch(() => null);
  updateCurrentUserFromEmployeeCache();
  const aiAuthorizedRoles = new Set(["administrador_general","director_ejecutivo","gerente_administrativo","gerente_museografica"]);
  const aiSessionUserId = getSupabaseSession()?.user?.id || "";
  const aiActiveStaff = getEmployeeRecords().find(e => e.authUserId === aiSessionUserId && e.statusCode === "activo" && aiAuthorizedRoles.has(e.accessProfile));
  const canUseAi = instituvaAiUiEnabled && (Boolean(aiActiveStaff) || await canUseSupportAi());
  if (getCurrentPage() === "asistente-ia.html" && !canUseAi) {
    showProtectedAccessDenied("Su perfil no autoriza utilizar INSTITUVA AI.");
    return;
  }
  if (getCurrentPage() === "asistente-ia.html" && canUseAi && typeof bindInstituvaAi === "function") bindInstituvaAi();
  if (canUseAi && getCurrentPage() !== "asistente-ia.html" && document.querySelector(".app-shell") && document.querySelector("[data-header]")) {
    const aiDockScript = document.createElement("script");
    aiDockScript.src = "js/instituva-ai-dock.js?v=20261129-send-blue-1";
    document.head.appendChild(aiDockScript);
  }
  renderHeader();
  renderInlineIcons();
  bindHeaderActions();
  populateSystemDataSelects();
  bindMaterialsRequestModule();
  bindDigitalRouteModule();
  bindHumanResourcesModule();
  bindNotificationsModule();
  bindFinanceModule();
  if (typeof bindExternalAccountants === "function") bindExternalAccountants();
  bindExecutiveDirectionModule();
  bindReportsModule();
  await bindEmployeeProfile();
  bindSidebarToggle();
  bindNotificationMenu();
  if (!(getCurrentPage() === "asistente-ia.html" && new URLSearchParams(window.location.search).get("dock") === "1")) bindIdleLogout();
  bindRentalCatalog();
  bindRentalGeneralRules();
  bindRentalSpacePage();
  bindRentalForm();
  bindLoanReceiptForm();
  bindInventoryModule();
  if (typeof bindCollectionsCatalog === "function") await bindCollectionsCatalog();
  if (typeof bindCollectionIntake === "function") bindCollectionIntake();
  if (typeof bindCollectionDocument === "function") bindCollectionDocument();
  bindCalendarModules();
  bindMembershipsModule();
  await bindEmployeePortal();
  filterProfileModuleLinks();
}

document.addEventListener("DOMContentLoaded", initApp);
