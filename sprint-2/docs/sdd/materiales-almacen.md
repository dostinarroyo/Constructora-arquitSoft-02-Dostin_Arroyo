# Materiales y almacén

**Estado** Especificación retrospectiva de la versión inicial. La ampliación vigente se documenta abajo.

[Presentación](../../src/main/java/com/constructora/modulos/materialesyalmacen/presentacion/) · [Aplicación](../../src/main/java/com/constructora/modulos/materialesyalmacen/aplicacion/) · [Dominio](../../src/main/java/com/constructora/modulos/materialesyalmacen/dominio/) · [Infraestructura](../../src/main/java/com/constructora/modulos/materialesyalmacen/infraestructura/) · [Pruebas](../../pruebas/jest/almacen.test.js)

## Especificación

Almacén registra materiales con nombre y unidad de medida. Cada entrada aumenta el stock y cada salida lo reduce y queda vinculada a una obra. Una entrada también puede asociarse a una obra. Almacén consulta existencias y movimientos. Proyectos consulta existencias para coordinar recursos. Los movimientos conservan cantidad, fecha, usuario y vínculo con la obra.

El stock inicial es cero y las cantidades usan hasta tres decimales. Una salida superior a la existencia se rechaza incluso cuando llegan dos solicitudes concurrentes. El stock y el movimiento se guardan en una sola transacción.

[RF05–RF07](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Proyectos](./proyectos-actividades.md)

## Criterios de aceptación

| ID | Resultado esperado |
|---|---|
| CA-01 | Material nuevo con stock cero. Entrada de 10 y salida de 4 para una obra dejan stock 6 y dos movimientos consultables. |
| CA-02 | Salida sin obra válida, sin cantidad positiva o superior a la existencia se rechaza sin cambiar stock ni historial. |
| CA-03 | Dos salidas simultáneas de 4 con stock 6 solo permiten un egreso. |
| CA-04 | Almacén registra. Proyectos consulta existencias y recibe 403 en escrituras. |
| CA-05 | El panel muestra un inventario filtrable por nombre y estado de stock. Al seleccionar un material, muestra su saldo y, para roles autorizados, entradas, salidas y movimientos filtrables por obra y fechas. El saldo corresponde al total actual. |
| CA-06 | Almacén dispone de accesos directos a entrada, salida y alta de material. Revisión puede consultar el historial y Proyectos conserva el acceso a existencias. |

## Plan y tareas por capa

| Capa | Trabajo previsto |
|---|---|
| Presentación | Pantalla para alta, existencias y movimientos. Endpoints con permisos por rol. |
| Aplicación | Validar obra, coordinar catálogo y entradas y salidas mediante un puerto. |
| Dominio | Modelar material y movimiento y validar cantidades, precisión y vínculo de las salidas. |
| Infraestructura | Persistir existencias y movimientos con bloqueo por material, comprobación de stock y transacción. |

- [x] Implementar catálogo, movimientos, consulta de stock y acceso por rol.
- [x] Conectar el menú y la pantalla.
- [x] Verificar criterios, concurrencia y reversión de las operaciones rechazadas.
- [x] Implementar y probar el panel sobre el catálogo y el historial existentes. Presentación organiza tablas e indicadores. Aplicación, Dominio e Infraestructura aportan las consultas, saldos y movimientos actuales. La vista distingue agotado mediante el saldo cero. Valor, consumo planificado, proveedores y mínimos requieren datos adicionales.

En Edge con H2 local, Revisión consultó cemento con 300 bolsas de salidas y 200 de saldo. Al filtrar por Los Cedros, las salidas quedaron en 180 y el saldo siguió en 200. La búsqueda por Arena dejó un material. Se confirmó el ancho móvil de 390 px y que con Almacén el botón de salida presenta el formulario con el tipo correcto.

## Ampliación de inventario y Kardex

Origen RF05–RF07 y HU07–HU09, con RF14 para los reportes. Almacén mantiene la operación; Proyectos consulta inventario; Revisión consulta Kardex y entregas. Finanzas puede consultar entregas y costos registrados por obra. [Requisitos](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Historias](../../../docs/sprint-1/docs/01-analisis-de-sistema/02-historias-de-usuario.md) · [Actores](../../../docs/sprint-1/docs/01-analisis-de-sistema/01-actores.md)

| Criterio | Verificación |
|---|---|
| CA-07 | El catálogo asigna el código desde el ID, distingue variantes por especificación y unidad, rechaza duplicados exactos normalizados y calcula alertas respecto al mínimo. |
| CA-08 | Las unidades contables discretas exigen enteros en fichas nuevas. Las unidades originales de registros anteriores se conservan. La unidad queda fija tras el primer movimiento. |
| CA-09 | Una operación persiste saldos, fecha de operación, motivo y actor. Ajustes con referencia y observación. Una devolución es una entrada vinculada a obra y no puede superar la entrega neta del material para la misma actividad o consignación sin actividad. |
| CA-10 | Kardex filtra y exporta CSV. Entregas y devoluciones se agrupan por material y unidad. El costo unitario registrado se utiliza como referencia operativa y queda separado de precios contractuales. Los movimientos antiguos mantienen los campos que realmente registraron. |
| CA-11 | Una desactivación motivada con saldo cero conserva la ficha y movimientos, y bloquea movimientos posteriores. Almacén autoriza y ejecuta esta operación según su rol. |

| Capa | Tareas |
|---|---|
| Dominio | Validar ficha, unidad, cantidad, fecha, movimiento y reglas de devolución. |
| Aplicación | Validar referencias de Proyectos y Actividades y coordinar el catálogo, ajustes, desactivación y consultas. |
| Infraestructura | Agregar tablas de ficha, detalle de movimiento y archivo. Conservar el bloqueo de material y la transacción. |
| Presentación | Implementar Inventario, Entradas, Salidas, Kardex y entregas por obra. Documentar REST y verificar permisos. |

- [x] Verificar persistencia, filtros, concurrencia y permisos en pruebas automatizadas.

### Evidencia de la ampliación

- `mvn package` pasó 6 pruebas JUnit. Jest pasó 31 pruebas con H2 y 31 con MySQL 8.0.46, en bases aisladas. Las pruebas REST incluyen variantes, unidades discretas y decimales, saldos, concurrencia, devoluciones, Kardex, archivo, actividad y consulta financiera. [Pruebas REST](../../pruebas/jest/almacen.test.js)
- Playwright en Edge verificó alta, entrada, entrega por actividad, los tres estados de stock, Kardex, descarga de CSV, neto por obra, el ancho móvil de 390 px y acceso de Revisión. [Recorrido de navegador](../../pruebas/e2e/almacen.cjs)
- Los esquemas de [H2](../../src/main/resources/schema-h2.sql) y [MySQL](../../src/main/resources/schema-mysql.sql) incorporan `ficha_material`, `detalle_movimiento_almacen`, `archivo_material` y `control_catalogo_material`. [Interfaz](../../src/main/resources/static/almacen.js) · [OpenAPI](../../src/main/resources/static/openapi.yaml)
- Cuando la salida no especifica un costo, puede heredar el último costo de compra registrado como referencia. Una entrega neta representa salidas menos devoluciones. La confirmación de consumo efectivo queda fuera del flujo de almacén.

## Rediseño del panel y consulta por período

Esta ampliación desarrolla RF05–RF07 y RF14 con los enlaces de origen indicados arriba. La base inicial ya contiene inventario, fichas, movimientos y permisos. Los códigos visibles MAT y MOV se derivan de sus identificadores persistentes. La consulta por obra mide entregas menos devoluciones; el sistema carece de una cantidad planificada por material y período para calcular porcentajes.

| Criterio | Resultado observable |
|---|---|
| CA-12 | La cabecera ofrece alta, entrada y salida al rol Almacén. El inventario presenta cuatro indicadores reales, filtros, paginación, iconos y panel lateral con alertas accionables y movimientos recientes. |
| CA-13 | Las altas muestran que el código se asigna al guardar. Las operaciones muestran el usuario de sesión, unidad y saldo previsto. Una salida requiere confirmación explícita y el servidor sigue validando stock, obra y actividad. |
| CA-14 | El consumo por obra filtra por fechas inclusivas y devuelve entregas, devoluciones y neto exacto por material y unidad. El resumen lateral utiliza los últimos 30 días de Lima. Los períodos inválidos se rechazan y la interfaz omite porcentajes sin planificación. |
| CA-15 | Almacén y Revisión consultan el consumo. Proyectos conserva inventario y Finanzas conserva la consulta de entregas autorizada. El historial y las cantidades anteriores sobreviven al reinicio. |

| Capa | Plan |
|---|---|
| Dominio | Reutilizar cantidad decimal, unidad y clasificación de los movimientos. |
| Aplicación | Centralizar la selección de entregas y devoluciones, validar fechas y agrupar por material. |
| Infraestructura | Reutilizar el filtro JDBC por obra y el bloqueo transaccional. Los esquemas de H2 y MySQL ya contienen los campos necesarios. |
| Presentación | Actualizar el panel y sus modales, publicar el endpoint de consumo, mantener los permisos y actualizar OpenAPI. |

- [x] Implementar cabecera, tabla, alertas, modales y confirmación de salida en [HTML](../../src/main/resources/static/index.html), [CSS](../../src/main/resources/static/estilos.css) y [JavaScript](../../src/main/resources/static/almacen.js).
- [x] Implementar y documentar la consulta de consumo por período en [Aplicación](../../src/main/java/com/constructora/modulos/materialesyalmacen/aplicacion/GestionarAlmacen.java), [REST](../../src/main/java/com/constructora/modulos/materialesyalmacen/presentacion/AlmacenController.java) y [OpenAPI](../../src/main/resources/static/openapi.yaml).
- [x] Verificar API, navegador, permisos y persistencia después de reiniciar.

### Verificación del rediseño

- `node node_modules/jest/bin/jest.js --runInBand --coverage` pasó 8 suites y 31 pruebas REST y JavaScript con H2 en una instancia aislada. Incluye permisos del nuevo endpoint, fechas inclusivas, período invertido, devoluciones y salidas concurrentes. [Pruebas](../../pruebas/jest/almacen.test.js)
- `node pruebas/e2e/almacen.cjs` pasó en Edge con H2. Verificó alta, entrada, cancelación y confirmación de salida, saldo disponible, bajo y agotado, Kardex, CSV, consumo, acceso de Revisión y ancho de 390 px. [Recorrido](../../pruebas/e2e/almacen.cjs)
- El reinicio en el puerto 18083 mantuvo exactamente los datos de 3 materiales, 11 movimientos y 8 obras. El nuevo endpoint devolvió consumo para 3 materiales en Los Cedros. En Edge se verificaron el inventario, el filtro de alertas, las tablas de movimientos y el resumen lateral con esos datos.
- Se reutilizaron los esquemas existentes sin migraciones. La verificación de esta ampliación se realizó sobre H2.
