// GOV-I18N-001 phase: central catalog for completed surfaces only.
// Resolution: explicit profile language, then the museum default, then Spanish.
// A browser language is only a suggestion and is never stored here.
const instituvaI18n = {
  version: "2026-12-11.1",
  locales: Object.freeze(["es", "en"]),
  completedSurfaces: Object.freeze(["account"]),
  catalog: Object.freeze({
    account: Object.freeze({
      es: Object.freeze({
        forbidden: "Su perfil no autoriza consultar esta cuenta.",
        loading: "Cargando la suscripción del museo…",
        back: "← Cuenta INSTITUVA",
        billingTitle: "Facturación",
        accountTitle: "Cuenta INSTITUVA",
        planTitle: "Plan ",
        contractedPlan: "Plan contratado",
        unassigned: "Sin plan asignado",
        subscription: "Suscripción",
        invoiceHistory: "Historial de facturas",
        invoicePlan: "Plan",
        invoiceDate: "Fecha",
        invoicePrice: "Precio",
        invoiceState: "Estado de factura",
        invoiceChannel: "Canal",
        channelStripe: "Stripe",
        channelCheck: "Cheque",
        channelTransfer: "Transferencia",
        invoiceDocument: "Factura",
        invoiceEmpty: "No hay facturas institucionales registradas. Esta pantalla no simula cargos ni pagos.",
        invoicePending: "Pendiente",
        invoicePaid: "Pagada",
        invoiceVoided: "Anulada",
        invoiceMatched: "Coincide con el catálogo",
        invoiceMismatch: "Requiere conciliación con el catálogo",
        invoiceUnknownPlan: "Plan no identificado",
        reconcile: "El catálogo comercial requiere conciliación con el servidor. Consulta con INSTITUVA antes de cambiar de plan.",
        monthly: "Mensualidad",
        perMonth: " / mes",
        from: "Desde ",
        employees: "Empleados",
        upTo: "Hasta ",
        byContract: "Según contrato",
        upToContracted: "Hasta ",
        agents: "Agentes IA",
        storage: "Almacenamiento",
        support: "Soporte técnico",
        response: "Respuesta inicial anunciada",
        backup: "Respaldo anunciado",
        setup: "Implementación inicial",
        included: "Módulos incluidos en el catálogo comercial",
        customConfiguration: "Configuración personalizada",
        customIntegrations: "Integraciones según contrato",
        customDevelopment: "Desarrollo según alcance contratado",
        platformUpdates: "Actualizaciones de la plataforma",
        higherPlans: "Disponibles en planes superiores",
        modulesNote: "Los módulos anunciados no modifican los permisos del usuario. La activación y las capacidades efectivas requieren validación del servidor.",
        askInstituva: "Para solicitar un cambio de plan, comunícate con INSTITUVA. No se genera un cargo al consultar.",
        intro: "Administra tu plan institucional.",
        catalogUnavailable: "Catálogo no disponible.",
        viewPlan: "Ver plan",
        currentPlan: "Plan contratado",
        customCapacity: "Capacidad personalizada",
        employeesUnit: " empleados",
        state: "Estado",
        activeEmployees: "Empleados activos",
        of: " de ",
        unavailable: "No disponible",
        stateUnavailable: "Estado no disponible",
        seatFull: "Capacidad alcanzada. Para incorporar más empleados se requiere el plan correspondiente.",
        hiringStopped: "Las nuevas altas están detenidas por el servidor.",
        billingLink: "Facturación →",
        notContracted: "No contratada",
        suggest: "El navegador sugiere un idioma compatible. No se aplicó.",
        useLanguage: "Usar este idioma",
        active: "Activa",
        pending: "Pendiente de activación",
        pastDue: "Pago vencido",
        canceled: "Inactiva",
        legacy: "Acceso heredado · sin plan asignado",
        unsubscribed: "Sin suscripción"
      }),
      en: Object.freeze({
        forbidden: "Your profile is not authorized to view this account.",
        loading: "Loading the museum subscription…",
        back: "← INSTITUVA account",
        billingTitle: "Billing",
        accountTitle: "INSTITUVA account",
        planTitle: "Plan ",
        contractedPlan: "Contracted plan",
        unassigned: "No plan assigned",
        subscription: "Subscription",
        invoiceHistory: "Invoice history",
        invoicePlan: "Plan",
        invoiceDate: "Date",
        invoicePrice: "Price",
        invoiceState: "Invoice status",
        invoiceChannel: "Channel",
        channelStripe: "Stripe",
        channelCheck: "Check",
        channelTransfer: "Transfer",
        invoiceDocument: "Invoice",
        invoiceEmpty: "No institutional invoices are registered. This screen does not simulate charges or payments.",
        invoicePending: "Pending",
        invoicePaid: "Paid",
        invoiceVoided: "Voided",
        invoiceMatched: "Matches the catalog",
        invoiceMismatch: "Requires catalog reconciliation",
        invoiceUnknownPlan: "Plan not identified",
        reconcile: "The commercial catalog must be reconciled with the server. Contact INSTITUVA before changing plans.",
        monthly: "Monthly fee",
        perMonth: " / month",
        from: "From ",
        employees: "Employees",
        upTo: "Up to ",
        byContract: "As contracted",
        upToContracted: "Up to ",
        agents: "AI agents",
        storage: "Storage",
        support: "Technical support",
        response: "Announced first response",
        backup: "Announced backup",
        setup: "Initial implementation",
        included: "Modules included in the commercial catalog",
        customConfiguration: "Custom configuration",
        customIntegrations: "Integrations as contracted",
        customDevelopment: "Development as contracted",
        platformUpdates: "Platform updates",
        higherPlans: "Available on higher plans",
        modulesNote: "Announced modules do not change the user's permissions. Activation and effective capabilities require server validation.",
        askInstituva: "To request a plan change, contact INSTITUVA. Viewing a plan does not create a charge.",
        intro: "Manage the institutional plan.",
        catalogUnavailable: "Catalog unavailable.",
        viewPlan: "View plan",
        currentPlan: "Contracted plan",
        customCapacity: "Custom capacity",
        employeesUnit: " employees",
        state: "Status",
        activeEmployees: "Active employees",
        of: " of ",
        unavailable: "Unavailable",
        stateUnavailable: "Status unavailable",
        seatFull: "Capacity reached. Adding employees requires the corresponding plan.",
        hiringStopped: "New hires are stopped by the server.",
        billingLink: "Billing →",
        notContracted: "Not contracted",
        suggest: "The browser suggests a compatible language. It was not applied.",
        useLanguage: "Use this language",
        active: "Active",
        pending: "Pending activation",
        pastDue: "Past due",
        canceled: "Inactive",
        legacy: "Inherited access · no plan assigned",
        unsubscribed: "Unsubscribed"
      })
    })
  }),
  resolve(input) {
    const explicit = instituvaI18n.normalize(input && input.explicit);
    if (explicit) return { language: explicit, source: "profile" };
    const museum = instituvaI18n.normalize(input && input.museum);
    if (museum) return { language: museum, source: "museum" };
    return { language: "es", source: "fallback" };
  },
  suggestion(input) {
    const resolved = instituvaI18n.resolve(input);
    if (resolved.source === "profile") return null;
    const browser = instituvaI18n.normalize(input && input.browser);
    if (!browser || browser === resolved.language) return null;
    return browser;
  },
  normalize(value) {
    const text = String(value || "").toLowerCase();
    if (text.startsWith("es")) return "es";
    if (text.startsWith("en")) return "en";
    return null;
  },
  text(surface, language, key) {
    const catalog = instituvaI18n.catalog[surface];
    if (!catalog || !instituvaI18n.completedSurfaces.includes(surface)) {
      throw new Error("I18N_SURFACE_INCOMPLETE");
    }
    const locale = language === "en" ? "en" : "es";
    const value = catalog[locale][key];
    if (typeof value !== "string" || value === "") throw new Error("I18N_MISSING_KEY");
    const other = catalog[locale === "en" ? "es" : "en"][key];
    if (typeof other !== "string" || other === "") throw new Error("I18N_MISSING_KEY");
    return value;
  }
};
