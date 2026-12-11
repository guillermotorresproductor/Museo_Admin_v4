# GOV-COM-001 y GOV-I18N-001 — decisiones autorizadas 2026-12-11

Estado: política aprobada por el propietario; implementación por fases; no equivale a certificación ni a activación de producción. Complementa ADR-011 sin sustituirlo. Referencia de reversión: 3ef753fb546b8fa5fe97bc86ebd16eeccae04f11.

## GOV-COM-001 — Uniformidad comercial

- Esencial: USD 1,000/mes, máximo 10 empleados activos; Profesional: USD 1,600/mes, máximo 25; Empresarial desde USD 2,500/mes y cupo contratado explícito. No vender cupos adicionales. No descuentos ni excepciones nuevas; conservar los contratos y registros históricos.
- Esencial incluye Panel principal, Recursos Humanos, Finanzas, Colecciones, Inventario de equipos, Mi Espacio, Membresías, Calendario de eventos, Notificaciones y Formularios y papelería. Profesional añade Renta de espacios, Ujieres, Mantenimiento y Boletín institucional. Empresarial incorpora personalizaciones según contrato.
- Catálogo central versionado como autoridad comercial. Website, Stripe, cuenta institucional e IA deben coincidir. La presentación actual de beneficios no constituye autorización de acceso. Los permisos RBAC, RLS y el aislamiento por museum_id prevalecen; derechos por plan deben verificarse también en el servidor. Nunca bloquear ni borrar datos históricos de un museo mediante cambios visuales.
- Al cambiar a un plan inferior, bloquear si el número de empleados activos excede el cupo; hacer la validación en la misma transacción y con bloqueo de fila. Verificar mediante pruebas sintéticas antes de activar. No asignar Esencial a un museo heredado sin comprobar compatibilidad operativa y contrato.
- Facturación comercial separada de Finanzas del museo; estados de suscripción separados de estados de factura (pagada, pendiente, anulada). Consultar documentos mediante autorización de museo y rol. Nunca simular una factura, un pago o un cargo real. Stripe y facturas institucionales deberán conciliarse sin duplicados. No crear cobros automáticos por consultar un plan.

## GOV-I18N-001 — Internacionalización nativa

- Prioridad: elección explícita de usuario persistida en perfil; idioma por defecto del museo; español como respaldo. En acceso inicial el navegador únicamente sugiere un idioma compatible; jamás sustituye una preferencia explícita.
- Catálogo de traducciones central, versionado y validado; separar claves y códigos internos de los textos. Inicialmente español e inglés una vez completos; ampliar solo a idiomas validados. Actualizar html lang, accesibilidad, pluralización, fechas, números, moneda, mensajes, menús, formularios, notificaciones, reportes y documentos de forma coherente.
- INSTITUVA AI recibe la preferencia validada por servidor como contexto y responde en el idioma elegido salvo solicitud explícita distinta; preservar el aislamiento, permisos y modo de solo lectura. No traducir ni modificar datos originales, valores, nombres propios, identificadores o documentos históricos. Contratos mantienen original y reglas legales.
- No depender de traducción del navegador. No publicar módulos con claves faltantes o mezcla lingüística accidental. Probar todos los idiomas habilitados, incluyendo errores, textos dinámicos y formatos, sin alterar comportamiento ni permisos.
- El módulo de Cuenta en este PR todavía utiliza textos españoles; no se afirma que el motor global, persistencia, traducciones completas o contexto IA estén implementados.

## Fase de programación 2026-12-11b

La migración `202612110001` escribe el catálogo de módulos, el bloqueo transaccional de reducción, las facturas institucionales y la preferencia de idioma. `202612110002` añade el canal Stripe y el canal de cheque o transferencia sobre el mismo catálogo, con el documento original inmutable y una bitácora. Un periodo abierto no admite una segunda factura. Ninguna de las dos escribe en Finanzas. `202612110003` aplica la misma decisión de plan a las rentas guardadas en `app_records` y no reescribe ni borra filas existentes. `202612110004` separa la fecha de emisión del período facturado y reserva referencias, importes y documentos al permiso técnico del mismo museo. La IA recibe el catálogo público y, solo con ese permiso, el plan del museo; no recibe facturas ni identificadores de Stripe. No asigna Esencial y no modifica una cuenta real de Stripe. El motor lingüístico cubre la superficie Cuenta; el resto permanece en español hasta tener catálogo completo. INSTITUVA AI recibe el contexto de solo lectura cuando la función existe.

## Puertas antes de producción

Pruebas de regresión sintéticas y de permisos por museo; revisión de diferencias comerciales y módulos usados, límites concurrentes, reducción, facturación, idioma y accesibilidad; respaldo y reversión verificados; validación de despliegue. No aplicar migraciones, modificar Stripe ni convertir acceso heredado desde este PR. Verificar evidencia de almacenamiento, SLA y respaldos antes de afirmar prestaciones. No conectar datos de prueba a producción.
