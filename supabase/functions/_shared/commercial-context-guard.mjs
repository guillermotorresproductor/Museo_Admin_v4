// Generated from historical and candidate manifests. New release requires server binding attestation. Do not edit.
const instituvaCommercialContext = (function commercialGuard(releases){
 const object=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
 const states=new Set(["active","pending","past_due","canceled","legacy_access","unsubscribed"]);
 function resolve(raw){if(!object(raw))return null;const e=releases.find(r=>r.version===raw.catalog_version);return e&&(!e.bindingRequired||raw.catalog_binding_verified===true)?e:null;}
 function match(expected,plans,currency,perPlanCurrency){
  if(!expected||currency!==expected.currency||!Array.isArray(plans)||plans.length!==expected.plans.length||plans.some(p=>!object(p))||new Set(plans.map(p=>p.code)).size!==expected.plans.length)return false;
  return expected.plans.every(w=>{const p=plans.find(x=>x.code===w.code);return p&&p.monthly_amount_cents===w.monthly_amount_cents&&p.employee_limit===w.employee_limit&&(!perPlanCurrency||p.currency===expected.currency)&&Array.isArray(p.modules)&&p.modules.length===w.modules.length&&new Set(p.modules).size===w.modules.length&&w.modules.every(m=>p.modules.includes(m));});
 }
 function accountMatches(raw){const e=resolve(raw);return !!e&&match(e,raw.catalog,e.currency,true);}
 function normalizeAi(raw){
  if(!object(raw)||raw.read_only!==true)return null;
  const language=raw.language==="en"?"en":"es",e=resolve(raw);
  if(!match(e,raw.plans,raw.currency,false))return {read_only:true,language,catalog_version:null,currency:null,plans:[],commercial_disclosed:false,museum_plan_code:null,museum_status:null};
  const disclosed=raw.commercial_disclosed===true&&(raw.museum_plan_code===null||e.plans.some(p=>p.code===raw.museum_plan_code))&&states.has(raw.museum_status);
  return {read_only:true,language,language_explicit:raw.language_explicit===true,catalog_version:e.version,currency:e.currency,plans:e.plans.map(p=>({...p,modules:[...p.modules]})),commercial_disclosed:disclosed,museum_plan_code:disclosed?raw.museum_plan_code:null,museum_status:disclosed?raw.museum_status:null};
 }
 function moduleLabel(version,code,language){const e=releases.find(r=>r.version===version);return e?.labels[code]?.[language==="en"?"en":"es"]??code;}
 return Object.freeze({accountMatches,normalizeAi,moduleLabel});
})([
  {
    "version": "2026-12-11.1",
    "currency": "USD",
    "bindingRequired": false,
    "plans": [
      {
        "code": "esencial",
        "monthly_amount_cents": 100000,
        "employee_limit": 10,
        "modules": [
          "dashboard",
          "human_resources",
          "finance",
          "collections",
          "inventory",
          "employee_space",
          "memberships",
          "events",
          "notifications",
          "forms"
        ]
      },
      {
        "code": "profesional",
        "monthly_amount_cents": 160000,
        "employee_limit": 25,
        "modules": [
          "dashboard",
          "human_resources",
          "finance",
          "collections",
          "inventory",
          "employee_space",
          "memberships",
          "events",
          "notifications",
          "forms",
          "rentals",
          "ushers",
          "maintenance",
          "announcements"
        ]
      },
      {
        "code": "empresarial",
        "monthly_amount_cents": 250000,
        "employee_limit": null,
        "modules": [
          "dashboard",
          "human_resources",
          "finance",
          "collections",
          "inventory",
          "employee_space",
          "memberships",
          "events",
          "notifications",
          "forms",
          "rentals",
          "ushers",
          "maintenance",
          "announcements"
        ]
      }
    ],
    "labels": {
      "dashboard": {
        "es": "Panel principal",
        "en": "Dashboard"
      },
      "human_resources": {
        "es": "Recursos Humanos",
        "en": "Human Resources"
      },
      "finance": {
        "es": "Finanzas",
        "en": "Finance"
      },
      "collections": {
        "es": "Colecciones museográficas",
        "en": "Museum collections"
      },
      "inventory": {
        "es": "Inventario de equipos",
        "en": "Equipment inventory"
      },
      "employee_space": {
        "es": "Mi Espacio",
        "en": "My Space"
      },
      "memberships": {
        "es": "Membresías",
        "en": "Memberships"
      },
      "events": {
        "es": "Calendario de eventos",
        "en": "Event calendar"
      },
      "notifications": {
        "es": "Notificaciones",
        "en": "Notifications"
      },
      "forms": {
        "es": "Formularios y papelería",
        "en": "Forms and stationery"
      },
      "rentals": {
        "es": "Renta de espacios",
        "en": "Space rentals"
      },
      "ushers": {
        "es": "Calendario de ujieres",
        "en": "Usher calendar"
      },
      "maintenance": {
        "es": "Mantenimiento",
        "en": "Maintenance"
      },
      "announcements": {
        "es": "Boletín institucional",
        "en": "Institutional bulletin"
      }
    }
  },
  {
    "version": "2026-12-12.candidate.1",
    "currency": "USD",
    "bindingRequired": true,
    "plans": [
      {
        "code": "esencial",
        "monthly_amount_cents": 100000,
        "employee_limit": 10,
        "modules": [
          "dashboard",
          "employee_space",
          "digital_clock",
          "collections",
          "finance",
          "human_resources",
          "inventory",
          "events",
          "forms",
          "instituva_ai"
        ]
      },
      {
        "code": "profesional",
        "monthly_amount_cents": 160000,
        "employee_limit": 25,
        "modules": [
          "dashboard",
          "employee_space",
          "digital_clock",
          "collections",
          "finance",
          "human_resources",
          "inventory",
          "events",
          "forms",
          "instituva_ai",
          "rentals",
          "memberships",
          "ticket_reconciliation",
          "notifications",
          "ushers",
          "maintenance",
          "announcements"
        ]
      },
      {
        "code": "empresarial",
        "monthly_amount_cents": 250000,
        "employee_limit": null,
        "modules": [
          "dashboard",
          "employee_space",
          "digital_clock",
          "collections",
          "finance",
          "human_resources",
          "inventory",
          "events",
          "forms",
          "instituva_ai",
          "rentals",
          "memberships",
          "ticket_reconciliation",
          "notifications",
          "ushers",
          "maintenance",
          "announcements"
        ]
      }
    ],
    "labels": {
      "dashboard": {
        "es": "Panel principal dedicado",
        "en": "Dedicated dashboard"
      },
      "employee_space": {
        "es": "Mi Espacio",
        "en": "My Space"
      },
      "digital_clock": {
        "es": "Ponche Digital",
        "en": "Digital time clock"
      },
      "collections": {
        "es": "Colecciones Museográficas",
        "en": "Museum collections"
      },
      "finance": {
        "es": "Finanzas",
        "en": "Finance"
      },
      "human_resources": {
        "es": "Recursos Humanos",
        "en": "Human resources"
      },
      "inventory": {
        "es": "Inventario de equipos",
        "en": "Equipment inventory"
      },
      "events": {
        "es": "Calendario de eventos",
        "en": "Event calendar"
      },
      "forms": {
        "es": "Formularios y papelería",
        "en": "Forms and stationery"
      },
      "instituva_ai": {
        "es": "INSTITUVA IA",
        "en": "INSTITUVA AI"
      },
      "rentals": {
        "es": "Renta de Espacios",
        "en": "Space rentals"
      },
      "memberships": {
        "es": "Membresías",
        "en": "Memberships"
      },
      "ticket_reconciliation": {
        "es": "Cuadre de Boletería",
        "en": "Ticket reconciliation"
      },
      "notifications": {
        "es": "Notificaciones",
        "en": "Notifications"
      },
      "ushers": {
        "es": "Calendario de Ujieres",
        "en": "Usher calendar"
      },
      "maintenance": {
        "es": "Itinerario de Mantenimiento",
        "en": "Maintenance schedule"
      },
      "announcements": {
        "es": "Boletines Institucionales",
        "en": "Institutional bulletins"
      }
    }
  }
]);
export {instituvaCommercialContext};
