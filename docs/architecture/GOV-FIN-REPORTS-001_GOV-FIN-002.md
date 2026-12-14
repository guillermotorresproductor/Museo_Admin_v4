# GOV-FIN-REPORTS-001 y GOV-FIN-002 — decisiones autorizadas 2026-12-14

Estado: política aprobada por la Dirección para el candidato de Finanzas. No activa producción, no certifica cálculos y no sustituye RLS ni los permisos vigentes. La reversión del código es volver al frontend `c0dfdf6473c25129fb2f7e133edc4155d78756a3`, sin restaurar la base.

## GOV-FIN-REPORTS-001 — Centro de Reportes Financieros

- El centro es de solo lectura. Reutiliza las funciones y consultas canónicas ya existentes. No crea fórmulas, no recalcula nómina, no cambia la conciliación de cheques y facturas y no escribe movimientos, facturas, cheques, presupuesto ni bitácora.
- Cada reporte se genera cuando el usuario elige el reporte y sus parámetros. La pantalla no descarga cientos de filas al abrirse.
- Presupuesto e ingresos recibidos se presentan por separado. Nómina calculada no es nómina pagada. El balance operacional no es saldo bancario. Facturas y cheques no se suman otra vez si el movimiento ya está conciliado.
- La exportación exige el permiso `finance.export` ya existente. El archivo descargable es CSV. No se presenta como XLSX nativo. La impresión usa los mismos datos que quedaron en pantalla.
- En staging el centro puede cargarse para validar la interfaz. En producción permanece apagado. La activación no consiste en quitar la condición de staging: exige una autorización posterior que nombre únicamente el museo autorizado dentro de `financeReportProductionMuseums`. Esa lista nace vacía. Quitar el identificador devuelve la interfaz anterior sin tocar la base.
- Una vista previa de esta rama solo puede usar el proyecto Supabase `lonpdmxdvbxuagqxztig`. El hostname reconocido es `feat-finance-reports-readonl.instituva-app.pages.dev`, el alias de 28 caracteres que este proyecto de Pages ya usa. `mmdpr.org` y `www.mmdpr.org` siguen en producción. Ningún comodín autoriza otro hostname.

## GOV-FIN-002 — Inicio contable de MMDPR

- El inicio contable del Museo de la Música de Puerto Rico es el 15 de septiembre de 2026, inclusive. El museo es `a1f597f7-44a2-44b2-9214-93364c2a12ff`. Esta fecha no se aplica a ningún otro museo de INSTITUVA.
- El Museo no había abierto al público en la confirmación del 14 de diciembre de 2026. No se habían registrado ingresos por entradas ni aportaciones municipales reales. El 17 de septiembre de 2026 no se recibieron $62,000 del Municipio. Esa modificación presupuestaria permanece archivada como prueba. Los ingresos futuros se leen de los movimientos; no se fijan en cero.
- Mientras no existan ingresos registrados, el balance operacional refleja los gastos y puede ser negativo. Si la nómina del mes en curso incluye el salario mensual completo, el balance que la incorpora se identifica como provisional. Una tarifa ausente, un período parcial o una consulta fallida impide presentar ese balance como definitivo. Lo desconocido no se sustituye por cero.
- Las 687 entradas de auditoría de `finance_records` se conservan. La separación es lógica: archivo histórico de pruebas, reclasificaciones administrativas y pendientes de verificación. No se trasladan, modifican ni eliminan. El archivo histórico solo lo consultan los permisos de auditoría ya existentes.
- Cualquier operación documentada anterior al 15 de septiembre de 2026 se señala para revisión. No se borra ni se descarta sola.
- Las diferencias entre las funciones de staging y producción, incluidas `payroll_actual`, `list_attendance_history`, `resolve_employee_compensation`, `has_permission` y `current_user_museum_id`, se mantienen. Staging no certifica los importes de producción.
