# Suscripciones por museo y devolución de obras

Estado: ADR-011 aprobada técnicamente el 8 de diciembre de 2026, sobre `origin/main` `5117ccfd61ddcfa069616f6f2724eb79110cb472`. La recuperación anterior a la migración es el respaldo lógico de ese día. El script de `202612080003` se niega a deshacer las correcciones de gobernanza.

La programación recuperada está en `68970cf` y `83633c4`, rama `feat/subscriptions-and-work-returns`, con punto de recuperación `recovery/subscriptions-83633c4-20261208`. Esos commits se construyeron sobre `f8e12ba`. Esta entrega no los mueve. Los archivos compartidos se integraron sobre la versión vigente de main. No se sustituyó `js/app.js` ni ningún otro archivo compartido por su versión antigua.

## Suscripciones

Cada museo tiene una fila en `museum_subscriptions`. El catálogo autorizado es:

| Plan | Mensualidad | Empleados |
| --- | --- | --- |
| Esencial | $1,000 | 10 |
| Profesional | $1,600 | 25 |
| Empresarial | desde $2,500 | el número contratado |

Empresarial sin número contratado no significa cupo ilimitado. El servidor responde `EMPLOYEE_LIMIT_UNSET` y no admite altas. Los precios publicados en otros sitios no se aplican aquí. Esta programación no modifica precios, suscripciones ni cobros de Stripe, ni la nómina o la contabilidad de un museo. La facturación comercial de INSTITUVA queda fuera de Finanzas.

Los museos que ya existen cuando se aplica `202612080001` reciben `legacy_access` y conservan a su personal. Un museo creado después recibe `unsubscribed`: el cupo se exige y las altas quedan bloqueadas hasta registrar un plan. `enforcement = false` no es una excepción. La única excepción es `legacy_access`. Si falta la fila, la alta se rechaza.

`subscription_assert_employee_seat` bloquea la fila de suscripción antes de contar empleados activos. El trigger cubre inserciones y cambios de estado, incluidos reactivaciones, importaciones y escrituras directas de cliente. Un cambio de plan no borra empleados, expedientes ni documentos. Los cambios quedan en `subscription_events`.

El webhook de Stripe comprueba la firma, acepta una sola vez cada evento y localiza el museo por `stripe_subscription_id` ya vinculado. Si el museo del metadato no coincide, el evento se ignora. Un evento anterior al último aplicado no cambia el estado. No cambia el plan ni trata `trialing` como activo. No usa una clave de cobro.

## Devolución de obras

El expediente de ingreso no se reconstruye. Las modalidades siguen siendo préstamo temporal, donación permanente y catalogación directa. El préstamo por tiempo indefinido continúa en el recibo de préstamo. Depósito no es una modalidad de este expediente.

`202612080003` es la regla vigente y debe aplicarse junto con `202612080001` y `202612080002`. Sustituye las funciones de cupo y de devolución de las dos primeras. La devolución completa de un préstamo temporal recibido, con titularidad pendiente o externa, llama a `collection_return_accession` y actualiza el texto de custodia de la pieza. No cambia el número de inventario ni transfiere la titularidad.

Una donación o catalogación directa cuya titularidad todavía no es del museo puede documentarse como devolución de custodia. No pasa el estado del ingreso a devuelto. Una obra cuya titularidad ya es del museo responde `RETURN_DISPOSITION_FORBIDDEN`. La baja museográfica no está implementada. `system.configure` no autoriza una entrega. La autorización corresponde a `collections.sign.director`.

Una entrega parcial exige el nombre del componente, no puede repetirlo y no puede cerrar el expediente ni cambiar la custodia. Una devolución completa ya formalizada impide otra devolución del mismo expediente. El documento formalizado no se reescribe. Una corrección se agrega en `collection_return_corrections` y en el historial. El documento imprimible conserva el original y muestra las correcciones. La impresión usa el diálogo del navegador.

`collection_return_knowledge` es una consulta de solo lectura del módulo de devolución. No registra herramientas de INSTITUVA AI ni modifica su banco de conocimiento.

## Lo que esta entrega no hace

Las migraciones `202612080001`, `202612080002` y `202612080003` se aplicaron juntas en producción el 8 de diciembre de 2026, después del respaldo lógico verificado. El museo existente quedó en `legacy_access`, sin plan ni eventos comerciales, y sin expedientes de devolución. Los scripts de reversa de `202612080001` y `202612080002` no deben ejecutarse mientras `202612080003` esté aplicada. El script de `202612080003` se niega a restaurar el acceso heredado para museos nuevos o una facultad técnica de disposición. La recuperación anterior a esta aplicación es el respaldo de ese día.
