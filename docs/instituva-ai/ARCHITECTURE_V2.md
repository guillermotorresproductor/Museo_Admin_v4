# INSTITUVA AI v2 — arquitectura de investigación

Fecha: 2026-12-03. Estado: DESARROLLO AISLADO. No desplegado.

## Objetivo
El modelo de razonamiento interpreta la pregunta, selecciona herramientas de lectura,
consulta Supabase y GitHub, relaciona resultados y responde breve en español.
No se programa cada pregunta como una ruta específica.

La consulta de otras personas en asistencia no es visible con el JWT delegado
porque la RLS existente de attendance_events limita SELECT al propio empleado.
El backend utiliza un adaptador de lectura separado sobre el cliente confidencial
SUPABASE_SERVICE_ROLE_KEY, restringido a SELECT, catálogo fijo y museum_id. El modelo
nunca recibe las credenciales. Autorizaciones vigentes se verifican siempre con JWT del usuario.
**Riesgo residual:** la credencial técnica tiene más privilegios que SELECT. Bloquear
producción hasta revisar y, si es factible, reemplazarla por RPC/rol exclusivamente lector.

## Componentes
- index.ts: autenticación JWT, cuenta y personal activo, museo y rol.
- catalog.mjs: columnas y recursos autorizados, clasificación de información sensible.
- gateway.mjs: consultas generales y agregaciones con controles de permisos/RLS y scope de museo.
- agent.mjs: ciclo del Responses API, máximo 4 llamadas de modelo y 9 herramientas.
- memory.mjs: historial corto cifrado, asociado a usuario/museo/perfil, con 24 h de vigencia.
- docs/instituva-ai/knowledge: experiencia institucional despersonalizada y aprobada.

## Política
Solo lectura. Sin service_role expuesto al modelo, SQL arbitrario, acceso SSH, escritura GitHub, ejecución
de código, migraciones o modificaciones operacionales. Datos personales, asistencia
individual, finanzas e inventario solamente Administrador General o Director Ejecutivo.
GitHub solo archivos permitidos del repositorio operativo Museo_Admin_v4, en main.
El modelo y las fuentes no tienen capacidad para ampliar sus propios permisos.

## Aprendizaje
El modelo razona de forma natural; NO actualiza sus pesos ni puede autoeditar su código.
Memoria inmediata: token cifrado sin persistir datos operacionales. Mejora permanente:
documentación aprobada con pull requests y conjuntos de evaluación revisados.
No copiar conversaciones ni datos reales a una carpeta de conocimiento compartida.

## Bloqueos de despliegue
1. La fuente main histórica del backend no coincide con la versión actualmente publicada:
   reconciliar antes de reemplazar el endpoint operacional.
2. Ejecutar los tests del prototipo y E2E con JWT en staging, incluyendo usuarios sin permisos,
   dos museos, inyección de instrucciones, filtración de PII, fallos y preguntas cruzadas.
3. Revisar en staging la autorización JWT, los SELECT filtrados del adaptador confidencial
   y la posibilidad de sustituir esa credencial por un rol/RPC de solo lectura.
4. Añadir límites de coste/cuota por usuario y museo (sin escritura desde el chatbot).
5. Validar una clave de memoria AES-256 y fijar versión de dependencias npm.
6. Reconciliar la semántica de correcciones/exclusiones de marcaciones para no afirmar
   horas trabajadas a partir de eventos brutos.
7. Medir la calidad en casos no programados antes de cualquier despliegue.
8. Obtener aprobación de publicación; mantener producción inalterada hasta entonces.

Ni desinstalar ni reemplazar la API activa durante esta fase.
