# Presupuestos y gastos de obra

## Conciliación de cierre

El resumen financiero expone `contractual` y `presupuesto` como campos separados. El primero sigue la última versión con partidas contractuales y recurre al importe de la ficha si no existe esa versión. El segundo sigue la última revisión presupuestaria. [Criterio CT-01](./cierre-sprint-2.md#candidata-de-cierre-técnico)

**Estado** Implementado y verificado con H2 y MySQL.

[Presentación](../../src/main/java/com/constructora/modulos/finanzas/presentacion/) · [Aplicación](../../src/main/java/com/constructora/modulos/finanzas/aplicacion/) · [Dominio](../../src/main/java/com/constructora/modulos/finanzas/dominio/) · [Infraestructura](../../src/main/java/com/constructora/modulos/finanzas/infraestructura/) · [Pruebas](../../pruebas/jest/modulos-integrados.test.js)

[RF12–RF13](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md)

Finanzas registra el presupuesto y crea una versión inmutable por cada cambio. Cada versión conserva su número consecutivo por obra, importe, fecha, autor y motivo. Una obra tiene como máximo una versión vigente. Finanzas también registra y consulta gastos asociados a una obra. Las valorizaciones mantienen su flujo propio.

El presupuesto inicial y cada revisión registran un importe no negativo y un motivo. Una revisión es una nueva versión aunque su importe coincida con el anterior. La versión vigente es la de mayor número. El gasto registra un importe positivo y un concepto. Los importes se guardan en soles con hasta dos decimales sin redondeo y la fecha corresponde al registro en el servidor.

## Criterios de aceptación

| ID | Resultado esperado |
|---|---|
| CA-01 | Guardar el presupuesto inicial y un cambio produce las versiones 1 y 2. La versión 2 queda vigente y el importe y metadatos de la primera se conservan. |
| CA-02 | Dos cambios concurrentes producen números distintos y dejan una sola versión vigente. |
| CA-03 | Finanzas registra un gasto para una obra existente y lo recupera en la consulta de esa obra. |
| CA-04 | Los roles sin permiso reciben 403 y una solicitud inválida deja los datos intactos. |

## Plan y tareas

| Capa | Tarea |
|---|---|
| Presentación | Mostrar presupuesto vigente, historial y gastos por obra. |
| Aplicación | Coordinar versiones y gastos con la referencia a la obra y el usuario de sesión. |
| Dominio | Representar el importe y las reglas de vigencia y de inmutabilidad. |
| Infraestructura | Usar transacciones y unicidad por obra y versión. Persistir gastos y referencias. |

- [x] Implementar presupuesto, historial y prueba de concurrencia.
- [x] Implementar gastos, acceso y verificación de montos y referencias.
- [x] Enlazar pantallas, contrato, código y pruebas.

## Finanzas contractuales y cobranzas

RF12–RF13 y la adenda de valorización cubren presupuesto, gasto y cálculo. Las partidas contractuales versionadas, el circuito de revisión, las cobranzas y la integración económica amplían ese alcance. Los registros históricos de cálculo y los presupuestos exclusivamente globales siguen consultables. Solo un presupuesto detallado habilita la nueva valorización contractual.

Finanzas registra versiones contractuales identificadas por motivo, gastos, borradores y pagos. Revisión conserva la consulta y adquiere solo la observación de expedientes pendientes. Gerencia recibe exclusivamente la decisión de aprobar o anular y las lecturas necesarias para decidir, con la misma separación de funciones que el archivo de obras. Las observaciones y anulaciones exigen motivo. Los pagos registrados impiden la anulación hasta disponer de un procedimiento de reversión.

| Criterio | Resultado observable |
|---|---|
| CA-05 | Una versión de presupuesto vincula partidas a actividades de la obra y determina metrado, unidad y precio contractual. Las versiones anteriores permanecen consultables. |
| CA-06 | El servidor carga incrementos de avance aceptados por Actividades entre las fechas inclusivas. Conserva sus identificadores y reserva cada ejecución en transacción. Rechaza cantidades netas negativas, partidas sin contrato o excesos sobre la cantidad vigente. |
| CA-07 | El borrador conserva la versión contractual y sus importes calculados con BigDecimal. Se registra la auditoría de envío, observación, subsanación, aprobación y anulación. El contenido aprobado es inmutable. |
| CA-08 | Los pagos parciales y totales se aplican solo a expedientes aprobados y no superan su saldo. El indicador de cobro es independiente del estado de revisión. |
| CA-09 | El resumen agrega entregas valorizadas menos devoluciones, asistencia costeada, utilización de equipos y gastos adicionales de la obra. Los registros sin costo se identifican. Los gastos adicionales requieren referencia única por obra y declararse como independientes de los costos de recursos. |
| CA-10 | Cinco vistas, filtros y paginación muestran datos persistidos y permiten exportar reportes tabulares y documentos imprimibles. |

| Capa | Plan |
|---|---|
| Dominio | Modelar partidas, expedientes, estados, importes, gastos y pagos. |
| Aplicación | Coordinar fuentes de Actividades y costos, límites contractuales, transiciones y saldos. |
| Infraestructura | Extender H2 y MySQL con tablas aditivas, integridad de claves y bloqueo por obra. |
| Presentación | Construir la interfaz y publicar API, roles, auditoría y exportaciones. |

- [x] Implementar presupuesto detallado, valorización contractual, revisión y pagos. [Caso de uso](../../src/main/java/com/constructora/modulos/finanzas/aplicacion/caso/GestionarExpedientes.java) · [OpenAPI](../../src/main/resources/static/openapi.yaml)
- [x] Integrar costos y rediseñar las cinco vistas. [Interfaz](../../src/main/resources/static/finanzas-obra.js) · [H2](../../src/main/resources/schema-h2.sql) · [MySQL](../../src/main/resources/schema-mysql.sql)
- [x] Verificar API, permisos, exportación y persistencia.

El flujo usa el importe contractual bruto como neto para las obras sin ajustes configurados. Impuestos, retenciones y amortizaciones requieren condiciones contractuales explícitas antes de automatizar su cálculo.

### Verificación

- Jest pasó 11 suites y 34 pruebas en H2 y en MySQL 8.0.46. El caso financiero verificó reserva concurrente, recálculo, observación, subsanación, aprobación, pagos, saldo, referencia duplicada, permisos y salida PDF. La ejecución dirigida en H2 también confirmó la suma de los cuatro orígenes de costo por obra. [Prueba de integración](../../pruebas/jest/finanzas-gestion.test.js)
- En Edge pasó el flujo de publicación de presupuesto, carga de metrados, borrador, envío, aprobación, pago parcial, exportación para Excel y vista de 390 px. También pasó el recorrido de Actividades con su consulta histórica. [Prueba funcional](../../pruebas/e2e/finanzas.cjs)
- El reinicio de H2 conservó los contratos, expedientes, auditoría y pagos registrados. La demo del puerto 18083 conservó sus ocho obras, presupuestos, gastos y una valorización del flujo anterior.
