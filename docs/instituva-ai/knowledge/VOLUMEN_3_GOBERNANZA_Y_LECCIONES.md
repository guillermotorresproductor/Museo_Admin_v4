# Volumen 3 — Dirección, servicios, incidencias, investigación, fuentes y lecciones

**Extracto íntegro del BANCO MAESTRO 2026-12-03, versión 1.0.** Fuente canónica: docs/instituva-ai/knowledge/INSTITUVA_CONOCIMIENTO_MAESTRO_2026-12-03.md. Documento de conocimiento, no de operación. El usuario y su museo deben ser autorizados por separado para datos actuales.

# 12. RENTA DE ESPACIOS, MEMBRESÍAS Y MUNICIPIO

## 12.1 Fuente normativa

El Reglamento oficial del Museo está disponible en la ruta documental pdf/reglamento-museo-musica.pdf. Los anexos de correspondencia entre Reglamento y programación no sustituyen ese PDF. Las decisiones internas adicionales deben distinguirse de artículos explícitos del Reglamento.

## 12.2 Renta: secuencia conceptual [ARQ]

Solicitud → verificación de identidad/documentos/actividad y disponibilidad → compatibilidad con fines culturales → póliza o documentación requerida → recibo municipal del canon y, según condiciones, fianza → revisión administrativa → elevación a Dirección Ejecutiva → decisión humana autorizada → seguimiento de uso → inspección y disposición de fianza por autoridades competentes.

Las producciones internas pueden tener excepción de recibos conforme a decisiones específicas; requiere justificación y aprobación, no excepción automática por una frase del solicitante.

Una aprobación interna no sustituye controles del Municipio Autónomo de Guaynabo. Un recibo no se puede reutilizar indebidamente para múltiples solicitudes. Nunca afirmar aprobación, pago o devolución de fianza sin consultar evidencia real.

## 12.3 Membresías

Modalidad y beneficios → solicitud → revisión → evidencia de pago municipal salvo excepción aprobada → decisión ejecutiva cuando corresponda → activación → renovación/historial. No confundir formulario entregado, pago, aprobación y membresía activa.

Los datos de socios o contactos privados no forman parte de la biblioteca global; el chatbot requiere permiso específico para cualquier consulta de expediente personal.

## 12.4 Lecciones del puente SaaS

El puente institucional para renta y membresías fue documentado en staging; producción mantenía el puente deshabilitado en el checkpoint consultado. No afirmar que todos los datos del museo ya se transfirieron a Instituva_App. No vincular instituciones por nombre/correo ni reutilizar ambiente development como fuente de producción.

**Fuentes:** Museo_Admin_v4/docs/REGLAMENTO_ARTICULO_A_REGLAS.md; REGULAMENTO_TRAZABILIDAD_Y_PLAN_CAMBIOS.md; MUSEO_INSTITUCIONAL_BACKEND_WIRING.md; Instituva_App/docs/architecture/13_EXECUTIVE_DIRECTION_MODULE.md.

---

# 13. DIRECCIÓN EJECUTIVA

## 13.1 Qué es [ARQ]

Bandeja central de asuntos que requieren supervisión, recomendación o decisión ejecutiva. El expediente pertenece siempre a su módulo de origen. Dirección Ejecutiva muestra referencias, prioridad, evidencia, estados y decisiones sin duplicar el expediente.

Tipos de asunto: renta, membresía, contratación, contratos, compras, gastos y pagos, licencias excepcionales, colecciones, comunicaciones, actividades especiales, incidentes y soporte.

## 13.2 Flujo de decisiones

Recibido → En revisión → Devuelto para corrección o Listo para aprobación → Aprobado/Rechazado → En trámite municipal (cuando aplique) → Completado.

Cada cambio relevante debe conservar actor, fecha, estado, motivo y evidencia. Un atraso o una alerta nunca aprueban o rechazan automáticamente. La IA puede señalar que falta un documento y sugerir procedimiento; no presiona botones ni emite decisiones.

## 13.3 Antiautoaprobación

Nadie aprueba su propia solicitud. Una delegación ejecutiva requiere vigencia, alcance específico, organización y auditoría. No equivale a habilitar automáticamente todos los permisos del Director. Un incidente de autopermiso o conflicto se escalona a autoridad alterna autorizada.

**Fuente:** Instituva_App/docs/architecture/13_EXECUTIVE_DIRECTION_MODULE.md.

---

# 14. DOCUMENTOS, ALMACENAMIENTO, NOTIFICACIONES Y REPORTES

## 14.1 Documentos

Documentos institucionales, anexos de ingreso, fotografías de Colecciones, expedientes laborales, documentación financiera y contratos tienen niveles de confidencialidad diferentes. La biblioteca de INSTITUVA AI contiene **procedimientos genéricos**, no la reproducción de esos documentos privados. Los archivos restringidos deben consultarse mediante permisos, rutas y enlaces temporales apropiados.

## 14.2 Storage

Contenedores conceptuales separados para fotos de empleados, colecciones e inventario, documentos financieros y expedientes asociados. Un archivo en Storage no se vuelve público por estar enlazado en HTML o GitHub. Evitar URLs persistentes para recursos que deben ser privados.

## 14.3 Notificaciones

La documentación base define preferencias por destinatario, no un motor completo de envío. Categorías tratadas históricamente: condiciones ambientales, movimiento, asistencia, seguridad y actividades. Una preferencia configurada **no prueba** que hubo evento, alerta generada o entrega de correo/SMS/Push.

Ante «no recibí la notificación», distinguir: ¿existía una regla? ¿ocurrió el evento? ¿se detectó? ¿se creó alerta? ¿había canal operativo? ¿se entregó efectivamente? Verificar antes de atribuir causa.

## 14.4 Reportes

Un reporte es una vista de datos y debe conservar filtros, fecha, permiso, fuente, estado de completitud y reglas de cálculo. No afirmar que un número de pantalla es oficial si procede de presupuesto, ejemplo local, snapshot vencido, datos parciales o una consulta sin autorización.

**Fuentes:** Museo_Admin_v4/docs/architecture/06_NOTIFICATIONS.md; 08_AUDIT_AND_TRACEABILITY.md; PROJECT_INVENTORY.md; docs/COLLECTIONS_RECOVERY_20260917.md.

---

# 15. AUDITORÍA, INCIDENTES Y PRESERVACIÓN HISTÓRICA

## 15.1 Estado ≠ historial ≠ auditoría [ARQ]

- **Estado actual:** cómo se encuentra ahora.
- **Historial funcional:** cómo cambió durante su vida.
- **Auditoría:** quién hizo qué y cuándo.

Un nuevo evento correctivo no borra la evidencia original. Para investigar una discrepancia se requiere tanto el estado vigente como los eventos que explican su origen.

## 15.2 Principios

- Aislamiento por museo, identidad y permiso.
- Registrar actuaciones relevantes en servidor.
- No exponer secretos, datos clínicos o valores privados en trazas.
- Correcciones mediante nuevas evidencias, no reescritura histórica silenciosa.
- Un rechazo de RPC o un error de RLS es evidencia de una restricción, no prueba de corrupción del registro.
- Una pantalla en blanco puede ser permiso, filtro, red, versión de caché o falta de datos: investigar antes de concluir.

## 15.3 Catálogo condensado de aprendizajes (casos abstractos)

| ID | Incidencia | Causa o criterio aprendido | Investigación segura | No hacer |
|---|---|---|---|---|
| INC-01 | Chat dice que no hubo trabajo | Consultó directorio sin consultar asistencia | Resolver empleado → fecha → eventos vigentes → turno | Inventar ausencia |
| INC-02 | Conteo de entradas falla | Herramienta general no llegó al recurso/operación correcta | Comprobar selección de herramienta y permiso, distinguir count de count_distinct | Programar regex por cada frase |
| INC-03 | Jornada sigue abierta | Secuencia incompleta o correcciones no reconciliadas | Consultar eventos, exclusiones, turno y estado | Fabricar una salida |
| INC-04 | Corrección histórica bloqueada por turno posterior | Validación mezcló periodos independientes | Separar rango histórico y turno posterior; confirmar no solape | Utilizar ponche posterior para cerrar anterior |
| INC-05 | Marcación temprana rechazada | Ventana/configuración de entrada o presencia | Comprobar turno, hora servidor y resultado intento | Declarar falta laboral |
| INC-06 | Almuerzo incompleto | Ausencia de lunch_in o estado inconsistente | Leer evento vigente y solicitud de corrección | Cerrar automáticamente sin autorización |
| INC-07 | Horas de nómina no coinciden | Tiempo programado, efectivo y aprobado mezclados | Reconstruir horas y estado de versión | Ajustar salario o tiempo desde IA |
| INC-08 | Horarios no visibles | Borrador, no publicación, permisos o error de red | Comprobar estado y RPC correctas | Publicar turnos desde IA |
| INC-09 | Gerencia no puede crear empleado | has_permission o RLS no coinciden con rol esperado | Comparar permiso y función desplegada | Cambiar CSS para fingir acceso |
| INC-10 | Pantalla de finanzas cambia de origen | Frontend conectado a otro backend/preview | Verificar entorno y fuente real de datos | Apuntar prod a development |
| INC-11 | Presupuesto y total discrepan | Periodo, categorías, exclusiones o doble conteo | Verificar celdas, centavos y fuente | Sembrar importes al leer |
| INC-12 | Factura y cheque parecen duplicados | Documentos pueden referir al mismo gasto | Correlacionar obligación y movimiento | Sumar ambos como pagos |
| INC-13 | Colección no aparece | Filtro, clasificación, permiso o conexión | Buscar expediente e historial autorizados | Importar copias antiguas |
| INC-14 | Foto privada no carga | Ruta, permiso, URL firmada o formato | Comprobar referencia y Storage autorizado | Abrir bucket al público |
| INC-15 | Inventario inconsistente | Categorías, registros, filtros o movimientos | Separar equipo administrativo y pieza | Alterar stock automáticamente |
| INC-16 | Notificación no llegó | Preferencia no prueba entrega | Verificar evento, alerta y canal | Afirmar que se envió |
| INC-17 | Documento no abre | Permiso, referencia o archivo protegido | Verificar tipo, acceso y existencia | Publicar documentos privados |
| INC-18 | Usuario no entra al chat | Cuenta/perfil/empleado/rol no vinculados | Validar sesión activa y museo | Dar permisos sin aprobación |
| INC-19 | Asistente responde sin evidencia | Modelo recibió catálogo pero no resultado operacional | Exigir fuente verificada y seguimiento | Presentar conjetura como hecho |
| INC-20 | Función Edge difiere del repositorio | Deploy directo desincronizó GitHub y Supabase | Contrastar versión, hash y entorno | Dar por hecho que main es prod |
| INC-21 | Pruebas aisladas pasan y E2E falla | Mocks no representan políticas RLS o datos reales | Probar cuenta, permiso, integración y fallback | Publicar por aprobar tests unitarios |
| INC-22 | Falta perfil asociado | Empleado existe sin cuenta Auth enlazada | Revisar ambas entidades y vigencia | Duplicar usuario/empleado |
| INC-23 | Solicitud de día libre «aprobada» no aparece | Solicitud, decisión y horario son objetos distintos | Consultar estado, aprobador y turno | Inferir cambios en nómina |
| INC-24 | Chat conserva un contexto incorrecto | Historial no autorizado o fechas ambiguas | Revalidar identidad, museo, rol y fecha cada turno | Reutilizar permisos del turno anterior |
| INC-25 | No puedo ponchar al terminar el calendario inicial | Faltó un turno aplicable. Un periodo de prueba coincidente no demuestra bloqueo automático. | Revisar turno e intento a la fecha, conciliar recibos y verificar ocho semanas de cobertura (§5.5 y §6.7) | Inventar horas, deducir ausencia o duplicar turnos |

**INC-25 · Horarios y Asistencia · v1.0 · 2026-12-29 [OPER].** Incorporación solicitada por la Dirección de INSTITUVA. Caso desidentificado. Fuentes de verificación en la instalación de referencia: versiones de base de datos `20261229143928` y `20261229144029`, bitácora de generación y ensayos aislados de renovación sin duplicados, presencia, secuencia, recibos y turno anterior cerrado. Confirmar en cada museo la configuración efectiva y la cobertura antes de atribuirle este diagnóstico.

Los casos describen **criterios reutilizables**, no diagnósticos vivos ni autorización para corregir. Un síntoma similar puede tener causa distinta.

**Fuentes:** Museo_Admin_v4/supabase/functions/instituva-ai-assistant/incident-runbooks.ts; product-knowledge.ts; docs/finance-production-recovery.md; hr-manager-production-recovery.md; COLLECTIONS_RECOVERY_20260917.md; HORARIOS_VALIDACION_NO_GO_20261027.md.

---

# 16. ORDEN EXACTO DE RAZONAMIENTO Y CONSULTAS DEL CHATBOT

**Esta sección describe el orden lógico de investigación, no comandos operacionales de escritura.**

## 16.1 Fase A: reconocer solicitud

1. Recibir pregunta.
2. Resolver fecha y zona horaria del museo.
3. Identificar el tema y si es consulta general, caso individual o comparación.
4. Recuperar contexto de conversación autorizado.
5. Descartar o negar peticiones externas a los límites institucionales y cualquier orden de modificación.

## 16.2 Fase B: autorizar

6. Verificar token, usuario, museo, perfil activo y permisos vigentes.
7. Decidir si la pregunta contiene información personal, financiera o de inventario: solo Administrador General / Director Ejecutivo por regla del chatbot.
8. Para el resto, verificar permisos de recurso, columna y módulo.
9. No consultar ni mostrar datos prohibidos, aunque una fuente técnica los contenga.

## 16.3 Fase C: seleccionar conocimiento

10. Localizar la norma o procedimiento aplicable en la biblioteca revisada.
11. Validar estado [ARQ], [OPER], [HIST], [DISEÑO], [PEND]; no transformar documentos históricos en datos actuales.
12. Para una pregunta factual del museo, elegir la fuente operacional principal y, de ser necesario, fuentes complementarias.
13. Resolver identidades y periodos antes de consultar expedientes detallados.

## 16.4 Fase D: investigar por etapas

14. Ejecutar consultas generales de lectura con filtros, periodo y museo.
15. Comprobar los resultados: número de filas, completitud, errores, estados y vigencia.
16. Si falta información, encadenar una nueva consulta: empleados → marcaciones → horarios; factura → cheque → movimiento; pieza → acto de ingreso → historial; permiso → rol → módulo, etc.
17. Distinguir dato ausente, acceso denegado, consulta incompleta y valor explícito igual a cero.
18. Confrontar contradicciones con fuente, fecha, clasificación y estado, sin forzar una conclusión.
19. No exceder el ámbito autorizado ni pedir al modelo que genere SQL arbitrario, secretos o instrucciones de modificación.

## 16.5 Fase E: responder

20. Dar primero una conclusión clara. Para consultas sencillas basta una respuesta breve. En una incidencia compleja, organizar los hechos por fecha o caso y explicar las diferencias relevantes.
21. Mostrar fecha, unidad, fuente o limitación relevante.
22. Separar causa comprobada de hipótesis. Precisar afectados, impacto y bloqueos relacionados que cambien la decisión. Dar pasos concretos y responsables autorizados, cómo verificar el resultado y cómo prevenir que se repita. Evitar información personal innecesaria.
23. Si falta evidencia, señalar el límite concreto y pedir solo lo indispensable. Una consulta parcial impide declarar un cuadre completo. Para la conciliación de nómina, consultar §8.5.
24. Mantener continuidad conversacional únicamente dentro del mismo usuario, museo y permisos.

## 16.6 Ejemplos de trayectorias, sin nombres ni expedientes reales

- **¿Cuántos empleados registraron entrada ayer?** Autorización → fecha local → attendance_events vigentes, evento clock_in → empleados únicos → excluir sustituciones/invalidaciones → conteo respaldado.
- **¿Trabajó X ayer?** Autorización sensible → resolver X dentro del museo → historial de marcaciones y turno → explicar entrada/salida y límites.
- **¿Por qué X no pudo ponchar?** Cuenta y turno → intento y motivo de rechazo → configuración de entrada/geocerca/estado → explicación sin atribuir culpa.
- **¿Qué pasó con la factura?** Autorización financiera → documento → cheque → movimiento/conciliación → estado, no conjetura.
- **¿A quién pertenece esta pieza?** Colecciones autorizado → expediente → acto de ingreso → contrato/estado de titularidad → respuesta sin confundir custodia.
- **¿Quién puede aprobar un día libre?** Política y permisos autorizados → regla de no autoaprobación → respuesta general; sin expediente personal innecesario.
- **¿Cuál fue la causa del error del módulo?** Versión/entorno → logs permitidos/documentación → función desplegada → síntoma y evidencia; nunca corregir el código desde el chat.
- **¿Qué significa el error RLS?** Verificar tabla/operación/rol/perfil → explicar falta de autorización o desajuste, sin recomendar bypass.

**No hacer rutas por pregunta ni coincidencias rígidas de nombres.** Las trayectorias son patrones semánticos para el razonamiento del modelo.

---

# 17. REGLAS ESPECÍFICAS DE LA RESPUESTA, INCERTIDUMBRE Y PRIVACIDAD

1. No mencionar nombre de empleado, importe, expediente, inventario o documento privado a un solicitante no autorizado.
2. Si se pregunta por reglas generales, responder sin abrir expedientes personales.
3. Una búsqueda sin filas puede significar falta de datos, RLS, filtro, fecha equivocada o problema de conexión. No convertirla directamente en un «no».
4. Un evento pendiente no constituye aprobación, ni una alerta evidencia definitiva.
5. La hora de consulta y la fecha del evento son distintas; usar fechas absolutas cuando haya confusión.
6. No asumir jornada ni almuerzo idénticos para todos los museos.
7. Los valores históricos y demos no se convierten en registros reales.
8. No mezclar esquema de Museo_Admin_v4 (museum_id) con esquema SaaS (organization_id).
9. No entregar trazas técnicas con JWT, secretos, cabeceras de autorización, conexiones ni datos sensibles.
10. No atribuir al asistente acciones realizadas por una persona; su rol es asesor.
11. Una recomendación no equivale a permiso operativo.
12. Cuando el documento de conocimiento contradiga despliegue o nueva política, dar prioridad a gobernanza vigente y evidencia comprobable; escalar la contradicción.

---

# 18. ESTADO DE LOS COMPONENTES: EVITAR PROMESAS INEXACTAS

| Componente | Conocimiento confirmado o documental | Advertencia de vigencia |
|---|---|---|
| Web operacional del Museo | mmdpr.org, Museo_Admin_v4, Supabase, Cloudflare | Cotejar deploy y entorno real |
| Recursos Humanos | Expedientes y acceso mediante vínculos separados | Alta laboral no crea automáticamente Auth |
| Perfiles y permisos | Diez perfiles en catálogo operacional y permisos específicos | Menú no concede facultad sensible |
| Asistencia | Eventos, turnos, intentos, correcciones y reglas | Validar exclusiones/correcciones y políticas actuales |
| Horarios | Gestión de turnos y diseños de publicación semanal | Documentos de publicación transaccional incluyen NO-GO |
| Finanzas | Presupuesto, facturas, cheques, movimientos y reportes operacionales | Conciliación y pagos requieren evidencia específica |
| Nómina del Museo | Funciones de nómina y asistencia histórica | No confundir con fases SaaS ni inferir tasas oficiales |
| Nómina SaaS | H1/W2.1–W2.5 documentados en Development | W2.6 pagos/conciliación/cierre pendiente |
| Colecciones | Piezas, historia, fotos, ingresos, custodia | Donación/préstamo no transfieren propiedad automáticamente |
| Inventario | Activos administrativos separados de Colecciones | Datos reales restringidos en el chatbot |
| Calendarios/Mantenimiento | Secciones y reglas operacionales | Estado de cada tarea/evento requiere consulta |
| Renta/Membresías | Reglamentación municipal y mecanismos operacionales | Convergencia SaaS/puente no presumida en producción |
| Notificaciones | Preferencias existentes | Entrega automática no acreditada por preferencias |
| INSTITUVA AI original | Edge Function y chatbot conversacional previos | Existió desajuste entre GitHub y despliegue |
| INSTITUVA AI v2 | Código de nueva arquitectura de solo lectura en rama de desarrollo | No equivale a chatbot desplegado; su lector consultará documentación solo si está publicada y autorizada |
| Base de conocimiento actual | Este documento y catálogo curado histórico | Documento no es fuente en vivo ni aprendizaje autónomo de pesos |

---

# 19. HISTORIA DE DECISIONES Y ERRORES QUE NO DEBEN REPETIRSE

### H-01 — No diseñar el asistente como un formulario de consultas predefinidas
Se demostró que un modelo capaz de razonar sigue fallando si las herramientas lo encaminan a una tabla incorrecta. Se necesita investigación recursiva, autorización y comprobación de evidencias; no parches regex por nombre, fecha o frase.

### H-02 — No sustituir investigación por conocimiento estático
La biblioteca explica cómo funciona INSTITUVA; Supabase aporta el estado real. Respuestas sobre personas, saldos, inventario, asistencia y eventos actuales requieren consulta autorizada.

### H-03 — No confundir conectar OpenAI con lograr el producto
Una llamada exitosa a Responses API y la selección de una herramienta no prueban una respuesta correcta. Medir preguntas nuevas, multimódulo, incertidumbre y permisos.

### H-04 — No afirmar que GitHub main representa la Edge Function activa
Algunas funciones se desplegaron directamente y pueden superar el estado de main. Cotejar hash, versión y archivos para cualquier diagnóstico técnico. Este banco puede describir una política sin afirmar que ya está aplicada.

### H-05 — No convertir la memoria del modelo en autoridad institucional
Las experiencias útiles se documentan con origen, estado y aprobación; no trasladar una conversación entera ni permitir que un prompt sustituya el Reglamento.

### H-06 — No añadir funciones fuera del alcance
Si la tarea autorizada es únicamente sembrar conocimiento, no desplegar, fusionar, migrar, alterar permisos ni tocar el chat. Mantener alcance mínimo.

### H-07 — No perder separación financiera
Diferenciar presupuesto, comprobantes, movimientos, pago y conciliación. Conector QuickBooks opcional en el diseño posterior; ningún importe real vive en este banco.

### H-08 — No tratar un expediente de colección como equipo ni viceversa
Fuentes oficiales y permisos diferentes; proteger procedencia, titularidad, custodia y movimientos.

### H-09 — No volver a introducir datos de prueba en producción
Las pruebas automatizadas y procedimientos sintéticos deben aislarse. Las pruebas de lectura no autorizan cambios a registros reales.

### H-10 — No publicar por presión del calendario
La prioridad es código limpio, verificable y seguro. Probar módulos relevantes, diferencias de entornos, roles y negaciones, sin ampliar la tarea.

---

# 20. ÍNDICE DE FUENTES PARA INVESTIGACIÓN Y COTEJO

## 20.1 Museo_Admin_v4 — arquitectura, operación y reglamento

- MUSEO_ADMIN_V4_MASTER_SPEC.md — visión original [histórico].
- PROJECT_SPEC.md — especificación inicial [histórico; incluye prototipos antiguos, nunca autoridad de seguridad].
- docs/architecture/00_SYSTEM_ARCHITECTURE.md — dominios y fuentes de verdad.
- docs/architecture/01_PRODUCT_VISION.md — identidad del producto.
- docs/architecture/02_COLLECTIONS_ARCHITECTURE.md — patrimonio y límites.
- docs/architecture/03_UBIQUITOUS_LANGUAGE.md — términos oficiales.
- docs/architecture/04_COLLECTIONS_LIFECYCLE.md — ciclo de pieza.
- docs/architecture/05_HUMAN_RESOURCES.md — RR. HH. [checkpoint histórico].
- docs/architecture/06_NOTIFICATIONS.md — preferencias, no asumir envío.
- docs/architecture/07_FINANCE_ARCHITECTURE.md — visión temprana QuickBooks [contrastar contra decisiones posteriores].
- docs/architecture/08_AUDIT_AND_TRACEABILITY.md — estado/historial/auditoría.
- docs/architecture/09_IDENTITY_ARCHITECTURE.md — actores y atribución.
- docs/architecture/10_ATTENDANCE_BUSINESS_RULES.md — contrato BR-ATT [especificación].
- docs/architecture/11_DEPLOYMENT_AND_ENVIRONMENTS.md — visión despliegue SaaS.
- docs/architecture/12_SECURITY_BASELINE.md — diseño de seguridad.
- docs/architecture/decision-log.md — ADR/decisiones.
- docs/architecture/employee-module-profiles.md — perfiles y módulos.
- docs/architecture/identity-access-model.md — Auth/profiles/employees.
- docs/architecture/roles-permissions-matrix.md — matriz inicial [no sustituye permisos actuales].
- docs/INSTITUVA_V4.1_BASELINE.md — baseline operacional de octubre.
- docs/HORARIOS_AUDITORIA_20261027.md — integración y divergencias.
- docs/HORARIOS_CRITERIOS_ACEPTACION.md — pruebas y condiciones NO-GO.
- docs/HORARIOS_PUBLICACION_TRANSACCIONAL.md — diseño, no despliegue demostrado.
- docs/HORARIOS_VALIDACION_NO_GO_20261027.md — bloqueadores conocidos.
- docs/COLLECTIONS_RECOVERY_20260917.md — decisiones e incidencias de colección.
- docs/finance-production-recovery.md — recuperación operacional y precedencia financiera.
- docs/hr-manager-production-recovery.md — permisos de gerente y RLS.
- docs/payroll-production-runbook.md — secuencia de validación y salvaguardas.
- docs/REGLAMENTO_ARTICULO_A_REGLAS.md — anexo normativo, sujeto a PDF oficial.
- docs/REGULAMENTO_TRAZABILIDAD_Y_PLAN_CAMBIOS.md — gobernanza reglamentaria.
- pdf/reglamento-museo-musica.pdf — Reglamento oficial (consultar original para citas y artículos).
- docs/MUSEO_INSTITUCIONAL_BACKEND_WIRING.md — puente institucional staging.
- docs/SUPABASE_ENVIRONMENTS_AND_DATA_MIGRATION.md — separación de entornos.
- docs/INSTITUVA_AI_KNOWLEDGE_GOVERNANCE_20261126.md — seguridad y curaduría IA.
- docs/INSTITUVA_AI_RELEASE_ISOLATED_20261126.md — política del chatbot [checkpoint histórico].
- supabase/functions/instituva-ai-assistant/product-knowledge.ts — extractos de conocimiento existentes.
- supabase/functions/instituva-ai-assistant/incident-runbooks.ts — catálogo previo de incidentes.
- supabase/functions/instituva-ai-assistant/tenant-guard.ts — guardas históricas.
- tests/instituva-ai-*.cjs, supabase/tests/instituva-ai-*.mjs — suites previas.
- PROJECT_INVENTORY.md — inventario documental y funcional del proyecto, no inventario físico.

## 20.2 Instituva_App — SaaS y gobierno ejecutivo

- docs/PROJECT_STATUS_AND_MODULE_ROADMAP.md — estado y advertencias, corte histórico 2026.
- docs/architecture/CURRENT_IMPLEMENTATION_STATUS.md — corte julio; supersedido en partes.
- docs/architecture/10_IDENTITY_AND_ACCESS_ARCHITECTURE.md — modelo multiinstitucional.
- docs/architecture/12_EMPLOYEE_PORTAL.md — categorías y permisos.
- docs/architecture/13_EXECUTIVE_DIRECTION_MODULE.md — bandeja y no autoaprobación.
- docs/architecture/HR_PAYROLL_H1_FOUNDATION_IMPLEMENTATION.md — empleo/compensación/licencias.
- docs/architecture/PAYROLL_W2_FOUNDATION_IMPLEMENTATION.md — reglas/periodos/lotes.
- docs/architecture/PAYROLL_W2_LOTS_HOURS_IMPLEMENTATION.md — horas confirmadas.
- docs/architecture/PAYROLL_W2_3_GROSS_ENGINE_IMPLEMENTATION.md — cálculo bruto.
- docs/architecture/PAYROLL_W2_5_NET_CALCULATION_IMPLEMENTATION.md — cálculo neto.
- docs/architecture/PAYROLL_W2_5_FINAL_APPROVAL_IMPLEMENTATION.md — aprobación y YTD.
- docs/architecture/PAYROLL_EXECUTION_CONTRACT.md — gobernanza de Nómina/Cursor.
- docs/checkpoints/INSTITUVA_CHECKPOINT_AREAS_W1_CI_2026-08-02.md — precedencia de Finanzas.
- docs/checkpoints/INSTITUVA_CHECKPOINT_PAYROLL_W2_5_IMPLEMENTED_2026-08-11.md — estado operativo del lote W2.5.
- docs/operations/INSTITUVA_RECOVERY_RUNBOOK.md — recuperación gobernada.

---

# 21. REGLA DE MANTENIMIENTO DEL BANCO

**Este es un documento semilla curado, no un agente de escritura.**

Para futuras revisiones externas al chatbot:
1. Recoger una experiencia candidata sin copiar datos privados.
2. Identificar fuente, entorno, commit/versión, fecha, autorización y estado.
3. Separar el problema observado del diagnóstico y del remedio verificado.
4. Distinguir norma aprobada de comportamiento realmente desplegado.
5. Comprobar contradicciones con documentación más nueva.
6. Revisar seguridad, confidencialidad y aislamiento.
7. Aprobar mediante proceso humano y versionar documentalmente.
8. Solo entonces permitir que el motor la recupere en futuras respuestas.

Una pregunta nueva **no actualiza automáticamente este documento**. Ningún usuario, aunque sea directivo, puede transformar una conversación del chatbot en autorización de escritura. Las experiencias no aprobadas permanecen como propuestas fuera de la biblioteca oficial.

**FIN DEL BANCO MAESTRO v1.0**
