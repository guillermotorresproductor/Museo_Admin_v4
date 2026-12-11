// Generated snapshot of Instituva_Web/src/data/subscription-catalog.json. Do not edit manually.
const instituvaSubscriptionCatalog = {
  "version": "2026-12-11.1",
  "currency": "USD",
  "employeeAddOns": false,
  "modules": {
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
  },
  "plans": [
    {
      "code": "esencial",
      "slug": "essential",
      "monthlyCents": 100000,
      "employeeLimit": 10,
      "aiAgents": 1,
      "storageGB": 50,
      "setupCents": 100000,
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
      ],
      "featured": false,
      "labels": {
        "es": {
          "name": "Esencial",
          "audience": "Instituciones pequeñas",
          "agents": "1 agente de inteligencia artificial",
          "users": "Hasta 10 empleados",
          "storage": "50 GB",
          "support": "Estándar",
          "backup": "Diario",
          "response": "48 horas laborables",
          "setup": "$1,000",
          "benefits": [
            "Panel principal y módulos administrativos esenciales",
            "Recursos humanos y finanzas",
            "Colecciones museográficas e inventario",
            "Mi Espacio, membresías y calendario de eventos",
            "Notificaciones, formularios y papelería",
            "Actualizaciones de la plataforma",
            "50 GB de almacenamiento",
            "Soporte técnico estándar"
          ]
        },
        "en": {
          "name": "Essential",
          "audience": "Small institutions",
          "agents": "1 AI agent",
          "users": "Up to 10 employees",
          "storage": "50 GB",
          "support": "Standard",
          "backup": "Daily",
          "response": "48 business hours",
          "setup": "$1,000",
          "benefits": [
            "Dashboard and essential administrative modules",
            "Human resources and finance",
            "Museum collections and inventory",
            "My Space, memberships and event calendar",
            "Notifications, forms and stationery",
            "Platform updates",
            "50 GB of storage",
            "Standard technical support"
          ]
        }
      }
    },
    {
      "code": "profesional",
      "slug": "professional",
      "monthlyCents": 160000,
      "employeeLimit": 25,
      "aiAgents": 3,
      "storageGB": 250,
      "setupCents": 150000,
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
      ],
      "featured": true,
      "labels": {
        "es": {
          "name": "Profesional",
          "audience": "Instituciones en crecimiento",
          "agents": "3 agentes de inteligencia artificial",
          "users": "Hasta 25 empleados",
          "storage": "250 GB",
          "support": "Prioritario",
          "backup": "Diario",
          "response": "24 horas laborables",
          "setup": "$1,500",
          "benefits": [
            "Todos los módulos institucionales",
            "Agentes IA especializados",
            "Informes administrativos",
            "250 GB de almacenamiento",
            "Soporte técnico prioritario"
          ]
        },
        "en": {
          "name": "Professional",
          "audience": "Growing institutions",
          "agents": "3 AI agents",
          "users": "Up to 25 employees",
          "storage": "250 GB",
          "support": "Priority",
          "backup": "Daily",
          "response": "24 business hours",
          "setup": "$1,500",
          "benefits": [
            "All institutional modules",
            "Specialized AI agents",
            "Administrative reports",
            "250 GB of storage",
            "Priority technical support"
          ]
        }
      }
    },
    {
      "code": "empresarial",
      "slug": "enterprise",
      "monthlyCents": 250000,
      "employeeLimit": null,
      "aiAgents": null,
      "storageGB": 500,
      "setupCents": 300000,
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
      ],
      "featured": false,
      "labels": {
        "es": {
          "name": "Empresarial",
          "audience": "Grandes organizaciones culturales",
          "agents": "Agentes IA personalizados",
          "users": "Empleados según las necesidades",
          "storage": "Desde 500 GB",
          "support": "Especializado",
          "backup": "Personalizado",
          "response": "Según contrato",
          "setup": "Desde $3,000",
          "benefits": [
            "Configuración institucional personalizada",
            "Integraciones según requerimientos",
            "Desarrollo especializado según alcance",
            "Desde 500 GB de almacenamiento",
            "Soporte técnico especializado"
          ]
        },
        "en": {
          "name": "Enterprise",
          "audience": "Large cultural organizations",
          "agents": "Customized AI agents",
          "users": "Contracted employee capacity",
          "storage": "From 500 GB",
          "support": "Specialized",
          "backup": "Customized",
          "response": "As contracted",
          "setup": "From $3,000",
          "benefits": [
            "Customized institutional configuration",
            "Integrations as required",
            "Specialized development as scoped",
            "From 500 GB of storage",
            "Specialized technical support"
          ]
        }
      }
    }
  ]
};
