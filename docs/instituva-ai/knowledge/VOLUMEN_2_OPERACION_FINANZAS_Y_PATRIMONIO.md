# Volumen 2 — Asistencia, finanzas, nómina, colecciones, inventario y operación

**Extracto íntegro del BANCO MAESTRO 2026-12-03, versión 1.0.** Fuente canónica: docs/instituva-ai/knowledge/INSTITUVA_CONOCIMIENTO_MAESTRO_2026-12-03.md. Documento de conocimiento, no de operación. El usuario y su museo deben ser autorizados por separado para datos actuales.

# 6. ASISTENCIA, PONCHES, CORRECCIONES Y TIEMPO LABORAL

## 6.1 Secuencia ordinaria de eventos [ARQ]

**clock_in → lunch_out → lunch_in → clock_out.**

La entrada, salida a almuerzo, regreso y salida final son marcaciones independientes. La hora oficial corresponde al servidor (UTC almacenado); mostrar fechas y horas locales en America/Puerto_Rico cuando esa sea la zona configurada. Una marca de salida no sustituye una marca de regreso de almuerzo.

La hora real, la hora prevista, el tiempo trabajado, el tiempo aprobable y el tiempo aprobado para nómina son conceptos distintos.

## 6.2 Parámetros de referencia de la especificación BR-ATT [ARQ]

- Ventana temprana de entrada: 15 minutos antes del turno.
- Hasta 5 minutos después del comienzo: tolerancia.
- Más de 5 y hasta 30 minutos: tardanza.
- Más de 30 minutos: ausencia parcial y revisión.
- Estos valores son los iniciales de la especificación de julio 2026; **consultar configuración efectiva vigente**, pues una política versionada puede modificarlos.
- Validación de presencia puede emplear geocerca, WiFi, QR temporal o kiosco conforme a lo implementado. Decisión operacional histórica: radio aproximado de 100 m; no asumir ese valor para otros museos.
- Almuerzo esperado usual: 60 minutos, pero confirmar cada turno.
- La doble acción de salida dentro de un intervalo corto fue objeto de un mecanismo de confirmación; no diagnosticar fallo sin verificar la versión vigente [HIST].
- No confundir rechazo por geolocalización o falta de turno con ausencia laboral comprobada.

## 6.3 Estados e incidencias [OPER/ARQ]

Tablas conceptuales de investigación:
- employees: identidad del expediente laboral, estado y asistencia requerida.
- employee_shifts: turnos.
- attendance_events: eventos reales; correcciones pueden usar supersedes_event_id.
- attendance_attempts: intentos aceptados/rechazados (no equivalen a ponches confirmados).
- attendance_correction_requests: solicitudes de corrección.
- attendance_exclusions: exclusiones operacionales.
- attendance_operational_alerts: señales para revisión, **no diagnóstico automático**.
- employee_time_entries: segmentos de tiempo.
- attendance_auto_closures: cierre administrativo especial, cuando se encuentre efectivamente activo.

**Regla de reconstrucción:** excluir eventos sustituidos y excluir eventos/turnos excluidos por políticas pertinentes; relacionar turno, marcaciones, corrección aprobada y segmento de tiempo. No sumar eventos crudos como si cada evento fuera una jornada independiente. Una jornada posterior abierta no debe bloquear por sí misma una corrección histórica independiente y no solapada.

## 6.4 Flujo de investigación del asistente

1. Autenticar y verificar autorización para datos personales de asistencia.
2. Interpretar la fecha relativa en zona del museo: ayer, viernes pasado, esta semana, etc.
3. Resolver identidad del empleado en el **museo actual**, con desambiguación cuando proceda.
4. Consultar turnos y eventos para esa persona y periodo.
5. Distinguir marcaciones vigentes, sustituídas, rechazadas y excluidas.
6. Comprobar continuidad cronológica: entrada → almuerzo → regreso → salida.
7. Si la pregunta exige horas trabajadas, utilizar el cálculo validado o construir intervalos verificables conforme a reglas; no equiparar duración desde entrada hasta salida con horas netas sin descontar almuerzo ni excepciones.
8. Identificar si hubo corrección aprobada, exclusión, jornada pendiente, falta de salida o cierre administrativo.
9. Responder solamente aquello que la evidencia demuestra.

**Ejemplo genérico:** «¿Trabajó el empleado X ayer?» exige consultar los eventos de X para ayer. La existencia de X en el directorio NO demuestra que trabajó, y la ausencia de un registro en una consulta incompleta tampoco demuestra que faltó. Si se encuentran entrada y salida, afirmar «tiene entrada y salida registradas» y diferenciarlo de certificación de nómina.

## 6.5 Corrección de ponches [ARQ/HIST]

- Se preserva el evento original; una corrección crea un evento relacionado.
- Motivo, solicitante, aprobador, fecha y rastro de auditoría son indispensables.
- No se permite aprobar la propia solicitud.
- En la versión revisada, Administrador General, Director Ejecutivo y Gerente Administrativo pueden corregir ponches ajenos con permiso efectivo de corrección y registro del rol responsable. Gestionar horarios por sí solo no concede ese permiso. [OPER · INC-25]
- Un error histórico no se «arregla» inventando horas ni reutilizando la salida de un turno futuro.
- Una alerta sobre una jornada abierta requiere comprobar la secuencia real antes de deducir su causa.
- La IA explica y recomienda; jamás emite una corrección.

## 6.6 Horas y pago

- El exceso diario de ocho horas **no** debe tratarse automáticamente como horas extras ni como tiempo aprobado.
- La política administrativa comunicada de 40 horas semanales no sustituye requisitos legales o reglas de clasificación del módulo de nómina.
- Una entrada temprana o una salida tardía conserva su hora real, pero no constituye por sí sola aprobación de trabajo adicional.
- La nómina se reconcilia contra tiempo aprobado, compensación efectiva, clasificación legal y versiones del lote.

## 6.7 «No pude ponchar porque no tenía horario» [OPER · INC-25]

**Diagnóstico.** Con permisos del museo activo, contrastar la fecha y hora locales del intento con el turno que estaba publicado en ese momento, los eventos vigentes y la jornada. Un turno añadido después puede aparecer hoy aunque faltara al ponchar. Revisar también si hay una jornada abierta o un turno nocturno. Si el botón no aparece, comprobar si se está mostrando un turno ya cerrado del día anterior. Ver §5.5 para restablecer la programación.

| Evidencia | Interpretación y respuesta |
| --- | --- |
| `NO_ASSIGNED_SHIFT` | El sistema no encontró un turno aplicable. En el flujo anterior podía rechazar antes de validar la ubicación. El intento por sí solo no acredita presencia, ausencia ni horas trabajadas. |
| `UNSCHEDULED_REVIEW` | Se conservó un recibo sin turno con la hora del servidor. Está pendiente de revisión aunque el intento figure como aceptado. No genera por sí mismo una jornada ni horas aprobadas. |
| Rechazo de presencia, ventana de entrada o secuencia | Revisar el motivo concreto, la ubicación autorizada, la hora permitida o el último evento. Evitar atribuir todos los rechazos a la falta de horario. |

**Qué hacer ahora.** Si la jornada corresponde, revisar Mi Espacio y registrar la marcación desde el perímetro autorizado con la ubicación habilitada. Donde esté activo el mecanismo de recibos, se mantienen los controles de identidad, presencia y secuencia. Ante un recibo pendiente, continuar las siguientes marcaciones en orden, sin repetir la entrada. Se registra la evidencia, se abre una incidencia si falta y se avisa a los responsables autorizados. Un recibo en día libre tampoco autoriza trabajo adicional.

**Cómo conciliar.** Si ya hubo un rechazo o falta el recibo, comunicar fecha, hora aproximada y mensaje al Gerente Administrativo. El responsable verifica los intentos, los eventos y la evidencia independiente de la jornada. Si procede una corrección, aplicar §6.5 con motivo, autorización y bitácora. Nunca convertir intentos repetidos en horas ni reconstruir una salida a partir del horario previsto. INSTITUVA IA orienta y consulta dentro de los permisos disponibles. Si falta evidencia, indicarlo expresamente.

**Respuesta breve cuando consta el recibo.** «Tu marcación quedó registrada para revisión porque no había un turno asignado. No necesitas repetirla. Continúa con los demás ponches y comunícalo al Gerente Administrativo para que revise tu jornada».

**Referencia:** INC-25 v1.0 · 2026-12-29 · §15.3.

**Fuentes:** Museo_Admin_v4/docs/architecture/10_ATTENDANCE_BUSINESS_RULES.md; tests/attendance-historical-correction-future-open.test.cjs; supabase/functions/instituva-ai-assistant/attendance-event-corrections.ts; product-knowledge.ts; incident-runbooks.ts; Instituva_App/docs/attendance/auto-close-lunch-absence-validation-20261106.md [experimental].

---

# 7. FINANZAS Y CONTABILIDAD

## 7.1 Dos planos diferentes

**Módulo Finanzas operacional del Museo:** registros, partidas presupuestarias, ingresos, gastos, facturas, cheques, movimientos, reportes y vistas de nómina/asistencia; autorizado por permisos independientes. Una partida de presupuesto no prueba gasto realizado.

**Visión contable SaaS:** documentos arquitectónicos tempranos reservaban QuickBooks como fuente contable futura. Sin embargo, el documento de recuperación financiera y el checkpoint posterior del SaaS establecen la política evolucionada: **INSTITUVA propietario del proceso administrativo/operacional y QuickBooks como conector opcional**. No describir QuickBooks como integración activa ni dar por hecho que todas sus funciones ya funcionan.

Una discrepancia entre fuentes requiere identificar dominio, año fiscal, estado de implementación y qué sistema produce el importe citado.

## 7.2 Objetos diferenciados [OPER]

- finance_records: celdas o registros presupuestarios/financieros de administración.
- finance_budget_lines: partidas.
- finance_documents: evidencia documental, incluyendo facturas.
- finance_checks: cheques o instrumentos emitidos/registrados.
- finance_movements: movimiento económico confirmado, distinto de una simple intención presupuestaria.
- finance_check_invoice_matches: vínculos de conciliación cuando existan.
- audit_logs: trazabilidad.
- employee_compensation / employee_budget_assignments: compensación y asignación presupuestaria, no una segunda tabla libre para recalcular nómina.

Nunca sumar presupuesto, facturas, cheques y movimientos como si fueran cuatro gastos adicionales de un mismo hecho económico.

## 7.3 Flujo de análisis financiero

1. Identificar museo, año fiscal, periodo, concepto, tipo de importe y autorización.
2. Distinguir **presupuesto** de **factura**, **cheque** de **movimiento** y **pago** de **conciliación**.
3. Consultar registros originales y sus estados.
4. Relacionar por identificadores, obligaciones, números de referencia y fechas.
5. Detectar posibles duplicidades, sin declarar duplicado por coincidencia de importe exclusivamente.
6. Resumir importes en centavos, sin doble contabilización de Nómina/Beneficios.
7. Indicar claramente si la comparación fue presupuestaria, operacional o contable oficial.
8. No marcar pagado, conciliar, crear cheque, anular ni editar importes desde IA.

**Año presupuestario del Museo:** existe diseño histórico septiembre–agosto. No aplicar a cualquier otro museo sin consultar configuración vigente.

## 7.4 Controles y jerarquía

- finance.read, finance.write y finance.export son permisos independientes.
- La información financiera solicitada en INSTITUVA AI está restringida a Administrador General y Director Ejecutivo según la nueva política específica del chatbot.
- Un contable externo puede recibir acceso separado para lectura y exportación **por la aplicación**, sin escritura ni acceso automático a empleados, asistencia o inventario; no asumir que puede usar el chatbot.
- Los datos de compensación se protegen incluso cuando hay permisos generales de RR. HH.
- Transacciones financieras requieren trazabilidad, controles de duplicados, autorizaciones y preservación de registros.

## 7.5 Incidencias y enseñanzas

**Pantalla de Finanzas sustituida por presupuesto SaaS:** se aprendió a recuperar controlador operacional original sin apuntar producción al entorno development. Verificar fuente backend antes de atribuir «datos faltantes» a pérdida real.

**Resumen no coincide:** revisar periodo fiscal, registros guardados, categorías, exclusiones, redondeos de centavos, doble conteo y cambios de versión. Nunca «sembrar» importes predeterminados como reparación.

**Factura y cheque similares:** comprobar obligación/documento, movimiento, destinatario, fecha, importe, estado y vínculo de conciliación. Dos documentos por un pago no equivalen automáticamente a doble gasto.

**Cifras demo o históricos:** no tratarlas como importes reales ni como balances vigentes. Esta biblioteca no contiene importes ni terceros concretos.

**Fuentes:** Museo_Admin_v4/docs/finance-production-recovery.md; docs/payroll-production-runbook.md; INSTITUVA_V4.1_BASELINE.md; Instituva_App/docs/PROJECT_STATUS_AND_MODULE_ROADMAP.md; docs/checkpoints/INSTITUVA_CHECKPOINT_AREAS_W1_CI_2026-08-02.md.

---

# 8. NÓMINA, COMPENSACIÓN Y APROBACIONES

## 8.1 Etapas de la arquitectura SaaS [OPER en desarrollo; no pago real]

- **H1:** historial laboral, compensación por vigencia, licencias y correcciones.
- **W2.1:** configuración, grupos, periodos, reglas, auditoría y numeración de lotes.
- **W2.2:** lotes, snapshots, periodos y minutos laborales confirmados; excepciones y versiones.
- **W2.3:** clasificación y cálculo de bruto bajo reglas tipadas.
- **W2.4:** revisión y preparación ejecutiva; remisión al Director.
- **W2.5:** cálculo neto, revisión final y aprobación por Director, registros históricos conforme al contrato.
- **W2.6:** emisión de pagos, conciliación y cierre: **documentado como pendiente, no implementado en el checkpoint consultado**.

Estos pasos pertenecen a la línea Instituva_App, con checkpoints históricos de Development. No equivalen a certificación de una nómina real en mmdpr.org ni a autorización de pagar.

## 8.2 Secuencia lógica y segregación de funciones

Expediente laboral vigente → compensación por fecha → turnos/ponches/licencias y correcciones aprobadas → horas confirmadas W2.2 → clasificación legal/bruto W2.3 → neto W2.5 → revisión y aprobación humana final → futuro pago W2.6 → conciliación y cierre.

**No saltar etapas:**
- Una versión de horas no equivale a bruto.
- Bruto no equivale a neto.
- Neto calculado no equivale a aprobado.
- Aprobado no equivale a pagado.
- Pagado no equivale a conciliado/cerrado.

Si faltan reglas/tasas, vigencias, una salida válida o existe corrección pendiente bloqueante, comunicar el bloqueo en vez de rellenar con cero o inventar horas. Los salarios cambian por periodos efectivos; un valor actual no sustituye automáticamente al que regía en el periodo investigado.

## 8.3 Gobierno y reglas

- Empleado, proveedor de pago, patrono y pagador pueden ser identidades diferentes.
- No aprobar una nómina preparada por uno mismo; el Director es aprobador final según el contrato SaaS.
- Los lotes/versiones aprobados preservan inmutabilidad y trazabilidad.
- Las correcciones que afectan periodos requieren nueva versión o proceso autorizado, no reescribir snapshots aprobados.
- Los cálculos monetarios usan numéricos exactos y políticas de redondeo.
- Retenciones, deducciones pre/post contributivas, contribuciones del patrono y neto son componentes separados.
- Las contribuciones patronales no se restan del neto del empleado.
- Una nómina de valor cero calculada explícitamente no es igual a «no tengo datos».
- La IA no puede emitir pagos, consumir retos de aprobación ni cambiar tasas.

## 8.4 Qué responde el chat

Puede explicar y analizar **si tiene permiso y datos verificables** la diferencia entre horario, horas efectivas, horas confirmadas y nómina; hallar discrepancias; señalar pendientes de autorización; sugerir revisión humana. No debe emitir valor de nómina personal a quien no esté autorizado, ni presentar un cálculo estimado como nómina oficial.

## 8.5 ¿Cómo se cuadra la nómina después de una incidencia de ponches? [OPER]

**Primero, saber qué se está conciliando.** Si preguntan «¿Y cómo se cuadra la nómina ahora?», retomar el periodo y la situación que se estaban revisando. Distinguir una guía general de la revisión de una nómina concreta. Si faltan las fechas de corte, pedirlas y explicar el procedimiento disponible. No asumir que el periodo es el mes completo. Trabajar con el mínimo de información autorizada del museo activo.

1. **Delimitar las jornadas.** Identificar el personal incluido según la información autorizada. Comparar turnos de cada fecha con marcaciones vigentes e intervalos trabajados. Incluir en la revisión a quienes tenían turno pero no aparecen entre los intentos rechazados. Un turno asignado sin entrada requiere verificación. No demuestra ausencia.
2. **Aclarar diferencias.** Separar días libres y licencias de ponches faltantes, rechazados, pendientes o asociados a otra fecha. Verificar jornadas nocturnas, exclusiones, correcciones y horas adicionales. Evitar sumar eventos sustituidos. Si el turno se publicó después del intento, aplicar §6.7. El horario de referencia no acredita horas trabajadas.
3. **Conciliar con evidencia.** El responsable autorizado verifica las horas reales con el empleado y los soportes disponibles. En **Registro de asistencia**, localizar el turno y seleccionar **Revisar / Editar ponches** si está disponible. Dejar motivo y firma según §6.5. Si falta el turno o la opción, escalar a Administración. Conservar los originales. La IA no corrige ni aprueba.
4. **Revisar la compensación.** Con permiso, comprobar para cada fecha la última versión que ya estaba vigente, la modalidad y la existencia de la tarifa o salario correspondiente. Una tarifa por hora vacía puede corresponder a salario. Ante un expediente incompleto, indicar qué debe verificar Recursos Humanos. No asignar cero, inferir un sueldo ni revelar cifras innecesarias.
5. **Volver a consultar el mismo periodo.** En **Nómina real / acumulada**, seleccionar **Desde** y **Hasta**. El cálculo se actualiza al consultar. Cotejar los estados por empleado, el total de horas y las diferencias contra los registros validados. Revisar «Sin ponchar», «Pendiente de corrección» y «Sin tarifa» antes de presentar el resultado como definitivo.
6. **Informar del resultado.** Indicar el periodo, qué se pudo cuadrar, qué sigue pendiente, quién debe atenderlo y cómo comprobar la corrección. Aclarar si faltan permisos, filas o constancias. La consulta del acumulado no emite un pago. Para prevenir recurrencias, comprobar próximas semanas (§5.5) y revisar las excepciones antes del corte.

**Referencia de operación:** INSTITUVA IA · revisión 2026-12-29 · v1.0. Fuentes verificadas en la instalación de referencia: Registro de asistencia (js/app.js), js/payroll-actual.js, payroll_actual, resolve_employee_compensation e INC-25. Verificar versión y acceso antes de orientar a otra institución.

**Fuentes:** Instituva_App/docs/architecture/HR_PAYROLL_H1_FOUNDATION_IMPLEMENTATION.md; PAYROLL_W2_FOUNDATION_IMPLEMENTATION.md; PAYROLL_W2_LOTS_HOURS_IMPLEMENTATION.md; PAYROLL_W2_3_GROSS_ENGINE_IMPLEMENTATION.md; PAYROLL_W2_5_NET_CALCULATION_IMPLEMENTATION.md; PAYROLL_W2_5_FINAL_APPROVAL_IMPLEMENTATION.md; PAYROLL_EXECUTION_CONTRACT.md; checkpoints W2.5.

---

# 9. COLECCIONES, PATRIMONIO, INGRESOS Y PRÉSTAMOS

## 9.1 Colecciones es dominio principal [ARQ]

Una pieza patrimonial tiene un único expediente museográfico con identificación, número museográfico, descripción, clasificación, procedencia, titularidad, modalidad de ingreso, custodia, ubicación, condición, fotografías, documentos e historial de intervenciones.

**No confundir:**
- **Ingreso:** pieza entra al proceso o custodia.
- **Catalogación:** descripción e identificación.
- **Donación:** modalidad; por sí sola no prueba titularidad transferida hasta completar procedimiento.
- **Préstamo:** custodia temporal o regulada, no propiedad institucional automática.
- **Préstamo permanente:** descriptor de la relación de custodia; no presume transferencia de dominio.
- **Movimiento:** cambio de lugar/custodia sin alterar automáticamente titularidad.
- **Devolución:** cierre documentado de préstamo.
- **Baja:** retiro formal del inventario activo con historia conservada.
- **Valor administrativo estimado:** no equivale a valor contable oficial.

## 9.2 Objetos operacionales [OPER]

- collection_items: registro de piezas.
- collection_history: historial de cambios.
- collection_photos: fotografías museográficas.
- collection_accessions: expedientes/actos de ingreso.
- collection_accession_events: eventos del ingreso.
- collection_accession_signatures / attachments: firmas y documentos del acto cuando existan.
- collection_photo_roles: función de la fotografía.
- collection_photo_replacements: trazabilidad de cambios de fotos.

La categoría de **CD de Audio** y **DVD** fue incorporada como decisión operacional histórica [HIST], verificar catálogo actual si se consulta una clasificación.

## 9.3 Flujo de conocimiento

Identificar pieza en museo autorizado → localizar expediente único y acto de ingreso → confirmar titularidad/custodia/modalidad → revisar historia y estado → consultar fotos/documentación autorizada → verificar movimientos/devoluciones → responder con fuente y estado.

No construir una pieza ficticia desde una foto o un nombre similar. No confundir dos piezas con título parecido ni atribuir propiedad por tenerla exhibida.

## 9.4 Protección patrimonial

No se borra una pieza como solución a una clasificación incorrecta. No se sobrescribe historia ni evidencia fotográfica; los correctivos operacionales corresponden a actores humanos autorizados y deben quedar trazados. Las fotos privadas se consultan mediante acceso protegido y temporal. Un QR apunta al expediente autorizado; la posesión del QR no abre datos privados.

**Fuentes:** Museo_Admin_v4/docs/architecture/02_COLLECTIONS_ARCHITECTURE.md; 04_COLLECTIONS_LIFECYCLE.md; docs/COLLECTIONS_RECOVERY_20260917.md; docs/loan-receipt-handoff.md; INSTITUVA_V4.1_BASELINE.md.

## 9.5 Monitoreo ambiental de vitrinas — recomendación técnica y comercial aprobada (2026-12-09)

INSTITUVA recomienda SensorPush HTP.xw para temperatura y humedad relativa dentro de vitrinas, con receptor SensorPush G2 WiFi Gateway y futura integración mediante API del fabricante. Precios referenciales de equipos en USD: sensor $89.99 por unidad; receptor $79.99. Tarifa comercial aprobada por la dirección de INSTITUVA el 9 de diciembre de 2026: $500.00 por implementación de hasta diez sensores, una vez disponible la integración. Ejemplo para diez vitrinas: diez sensores $899.90 + un receptor $79.99 + implementación $500.00 = $1,479.89 estimados, antes de envío e impuestos aplicables. Los precios de equipos pueden variar; la cobertura de un receptor depende de la distribución y materiales de vitrinas. No presentar esta integración como ya operativa; confirmar disponibilidad y cotización. No confundir tarifa de implementación con costo de equipos ni suscripción. Consultas de Administrador General, Director Ejecutivo o Gerente autorizado sobre sensores, temperatura, humedad o conservación preventiva: comunicar esta recomendación y distinguir precios referenciales de tarifa aprobada. Referencias técnicas: https://www.sensorpush.com/products/p/htp-xw y https://www.sensorpush.com/products/p/g2-wifi-gateway. Fuente comercial: aprobación humana de dirección de INSTITUVA, 2026-12-09. Estado: recomendación y tarifa aprobadas; integración pendiente, sin cambios operacionales ni datos de museo.

---

# 10. INVENTARIO ADMINISTRATIVO

## 10.1 Qué administra [ARQ/OPER]

Equipos técnicos, electrónicos, mobiliario, herramientas, vitrinas y activos administrativos u operacionales. Se diferencia de las piezas patrimoniales de Colecciones por su naturaleza y propósito institucional.

El modelo operacional puede incluir identificación/etiqueta, nombre, descripción, categoría, marca/modelo, ubicación, cantidad, estado, condición, responsable y fotografía. **El catálogo de campos no implica autorización para revelar valores, inventario real ni custodios concretos.**

## 10.2 Relación con otros módulos

Inventario informa a Mantenimiento (equipos a revisar), Administración (asignaciones y controles), Producción Técnica (operación de equipos), Documentos (evidencia) y Finanzas (referencias administrativas). La existencia de un equipo en Inventario no lo convierte automáticamente en una partida pagada, un activo contable o una pieza patrimonial.

La información real de inventario solo puede divulgarse por INSTITUVA AI a los dos perfiles directivos designados y con permiso técnico; la disponibilidad del módulo para otros empleados no abre la base de inventario al chatbot.

## 10.3 Aprendizajes

- «No encuentro un equipo» → revisar filtros, ubicación, archivo, permiso, autenticación y conectividad antes de declarar desaparición.
- «La foto no carga» → verificar ruta autorizada, formato y referencia sin sobrescribir foto ni abrir el bucket.
- «La cantidad parece distinta» → distinguir unidades físicas, entradas históricas, movimientos, agrupaciones y registros duplicados; no restar automáticamente.
- No mezclar colecciones con equipos operacionales en un mismo conteo.
- No deducir depreciación contable a partir del valor administrativo sin norma aprobada.

**Fuentes:** Museo_Admin_v4/PROJECT_INVENTORY.md; inventario.html; docs/architecture/02_COLLECTIONS_ARCHITECTURE.md; supabase/functions/instituva-ai-assistant/inventory-summary.ts.

---

# 11. CALENDARIOS, MANTENIMIENTO, UJIERES Y PRODUCCIÓN

## 11.1 Calendarios

Son experiencias distintas:
- Calendario general institucional de actividades.
- Horarios personales de empleados.
- Calendario de mantenimiento/obras.
- Calendario de ujieres y asignaciones operacionales.
- Calendario museográfico de exposiciones o programación cultural cuando exista.

El calendario general no certifica aprobación de renta, disponibilidad contractual ni horas trabajadas. Un evento programado no equivale a actividad celebrada.

## 11.2 Mantenimiento

Mantenimiento puede organizar áreas, tareas, calendario de obras, ruta digital, solicitudes de materiales y observaciones; cada acción tiene estado, responsable y historial. El asistente investiga si una tarea está registrada o pendiente, pero no la marca completada, solicita materiales ni cambia el responsable.

La falta de una tarea en una consulta incompleta no demuestra que nunca fue realizada. Diferenciar programado, ejecutado, observado, revisado y aprobado.

## 11.3 Ujieres y producción técnica

Calendarios de ujieres coordinan personal y actividades. Poder visualizar un turno de ujier no otorga usher.schedule.manage ni permisos generales de RR. HH. Producción técnica y mantenimiento tienen perfiles diferenciados; no confundir trabajo operacional con control de seguridad, contrataciones ni acceso financiero.

**Fuentes:** Museo_Admin_v4/docs/architecture/employee-module-profiles.md; docs/architecture/06_NOTIFICATIONS.md; MUSEO_ADMIN_V4_MASTER_SPEC.md; mantenimiento.html; ujieres.html; calendario-obras.html.

---
