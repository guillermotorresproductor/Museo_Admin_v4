# GOV-OPS-001 — Calidad, seguridad y continuidad operativa

Directriz del CEO de INSTITUVA, 13 de diciembre de 2026. De aplicación diaria a toda intervención técnica, humana o asistida por IA, en CENTRAL, la plataforma institucional y sus integraciones. Complementa las políticas vigentes, incluida GOV-CEN-002; no concede permisos adicionales ni autoriza despliegues.

## Principio rector

La prisa no es el norte de INSTITUVA. La prioridad es proteger al cliente, su información, la seguridad y la continuidad funcional del sistema. La calidad de la ingeniería y la evidencia verificable prevalecen sobre la velocidad de ejecución. Ningún plazo, comodidad operativa o instrucción general de avanzar justifica omitir controles esenciales.

## Reglas de trabajo diario

1. Antes de intervenir, revisar los acuerdos, la gobernanza vigente, el código y el estado verificable del entorno. Precisar objetivo, alcance, dependencias, riesgos y criterios de aceptación. Si falta evidencia material, detener la acción de riesgo y comunicar el impedimento; continuar solo lo independiente y seguro.
2. Programar soluciones claras, robustas, mantenibles y proporcionadas al objetivo. Reutilizar mecanismos existentes, evitar duplicaciones, cambios laterales y funcionalidades no solicitadas. Revisar compatibilidad con datos, permisos, contratos, integraciones y comportamiento existente.
3. Proteger confidencialidad, integridad y disponibilidad. Aplicar aislamiento institucional, mínimo privilegio y controles de servidor; no divulgar secretos ni trasladar información real a entornos de pruebas o herramientas no autorizadas. No alterar registros, permisos, credenciales ni producción fuera de autorización específica.
4. Auditar preventivamente los componentes afectados y sus dependencias, identificando efectos secundarios, regresiones, fallos de acceso, pérdida de datos y posibles interrupciones. Priorizar según impacto y probabilidad; una revisión no garantiza ausencia absoluta de fallos.
5. Verificar mediante pruebas focalizadas y proporcionales al riesgo, preferentemente aisladas y con datos ficticios. Aprovechar evidencia existente válida; no repetir pruebas ni ampliar alcance sin justificación. Una prueba exitosa no sustituye la aceptación del entorno de destino.
6. Antes de cualquier liberación, confirmar recuperación y reversión viables, preservar datos existentes, validar funciones críticas y obtener autorización expresa del CEO según gobernanza. Si la recuperación es insuficiente o existe riesgo material sin resolver, no publicar. Tras una liberación autorizada, verificar el resultado y detener o revertir conforme al procedimiento aprobado si aparece una regresión.
7. Elegir ChatGPT, Cursor u otra herramienta autorizada por su capacidad real y seguridad, no por comodidad. Usar Cursor cuando sea necesario inspeccionar archivos locales, ejecutar compilaciones o pruebas integradas que no puedan verificarse desde el entorno conectado; cotejar versiones locales y remotas antes de intervenir. No simular accesos ni afirmar ejecución o resultados sin evidencia.
8. Mantener trazabilidad de cada intervención: objetivo, entorno, alcance, cambios, versión o commit, evidencia, riesgos residuales, decisiones y autorizaciones. Distinguir preparado, probado, aprobado, publicado y verificado. Informar al CEO únicamente las decisiones, bloqueos o riesgos que requieren su intervención.

## Criterio de cierre

Un trabajo se considera terminado cuando cumple el objetivo autorizado, conserva el funcionamiento y los datos existentes, supera las verificaciones pertinentes, y deja evidencia y riesgos residuales documentados. No se declara cerrado un control sin evidencia. No se amplía el proyecto para perseguir perfección abstracta ni se sacrifica un control necesario para terminar antes.

Esta política rige desde su instrucción ejecutiva. El registro documental se incorpora en una rama independiente, sin cambios en sistemas de producción. Su incorporación al repositorio principal queda sujeta al proceso de publicación vigente.
