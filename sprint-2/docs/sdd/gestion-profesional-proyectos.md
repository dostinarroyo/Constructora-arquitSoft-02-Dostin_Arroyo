# Gestión profesional de proyectos

## Objetivo y actores

Proyectos consulta y actualiza obras sin perder su relación con Actividades, Almacén, Personal, Maquinaria, Finanzas ni Reportes. La línea base corresponde a RF01–RF04, RF14 y HU03–HU06, HU16 del [Sprint 1](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md). La [especificación actual](./proyectos-actividades.md) define el cálculo y los roles. Proyectos registra y edita. Gerencia y Revisión consultan.

## Primera etapa

La sesión debe estar activa y el rol debe autorizar Proyectos. Al abrir el módulo, se consulta el catálogo y el seguimiento. Las tarjetas cuentan el total de obras y sus estados. El listado admite búsqueda por nombre o código mostrado, filtro por estado y páginas. Las filas usan el identificador persistido como código y el avance devuelto por el servidor. Cuando no existen coincidencias o falla una consulta, la interfaz muestra el estado.

El responsable registra desde un diálogo. El servidor asigna el identificador y aplica Planificado por defecto. El botón Ver abre el seguimiento y permite continuar a Actividades con la obra seleccionada. Editar abre un diálogo con el nombre y estado vigentes y actualiza el listado tras guardar. La ampliación del catálogo define cómo se interpreta el promedio de las actividades.

| Criterio | Caso de verificación |
|---|---|
| CA-01 | Una obra finalizada aparece en su tarjeta, con el avance del servidor y al filtrar Finalizadas. |
| CA-02 | Buscar por nombre o identificador y recorrer las páginas ofrece resultados coherentes y un mensaje cuando no hay coincidencias. |
| CA-03 | Proyectos registra y edita mediante diálogos. Gerencia y Revisión solo abren el detalle. |
| CA-04 | Ver una obra y abrir Actividades conserva su selección y el avance calculado. |
| CA-07 | La cabecera muestra la fotografía decorativa en una diagonal y la acción de alta al extremo derecho cuando corresponde. Las cuatro tarjetas y el listado mantienen la jerarquía de la referencia. Cada fila muestra la fotografía de su ficha o un icono de obra. |

## Segunda etapa. Ficha, trazabilidad y archivado

Proyectos registra o actualiza tipo, cliente, ubicación, fecha de inicio, fin estimado, responsable, descripción y foto opcional. El servidor rechaza fichas incompletas o fechas invertidas. Los contratos antiguos pueden omitir la ficha y una edición antigua conserva su valor. Solo se admiten fotografías JPEG o WebP con un tamaño acotado. Los registros anteriores se leen con sus datos disponibles. La edición guarda actor, fecha y los campos modificados.

Presentación añade la ficha opcional al JSON existente y muestra su información en la tabla y el detalle. Aplicación coordina el cálculo vigente y el guardado. Dominio valida texto, fechas y formato de la fotografía. Infraestructura crea tablas aditivas de ficha y auditoría con FK, guarda los cambios en una transacción y conserva las obras anteriores.

| Criterio | Caso de verificación |
|---|---|
| CA-05 | Crear una obra con ficha y consultar sus campos; repetir con fechas invertidas y obtener 400. |
| CA-06 | Editar ficha y nombre, consultar resultado y verificar el registro de auditoría. Una edición antigua conserva la ficha. |

### RF17. Archivado con autorización

Este requisito amplía la línea base del Sprint 1. HU17 describe al responsable de Proyectos que solicita archivar una obra para retirarla de la operación con autorización. HU18 describe a Gerencia revisando la solicitud y dejando constancia de su decisión.

| Operación propuesta | Proyectos | Gerencia | Revisión y otros roles |
|---|---|---|---|
| Solicitar el archivado de una obra vigente | Sí | No | No |
| Consultar solicitudes | Sus propias solicitudes | Sí | No |
| Aprobar o rechazar solicitudes | No | Sí, excepto las propias | No |

Una obra vigente y una sesión autorizada son precondiciones. El responsable consulta dependencias, escribe el motivo y confirma el nombre exacto. El servidor registra una solicitud pendiente. Gerencia consulta sus vínculos y resuelve con observaciones. Una aprobación cambia únicamente la condición de archivado. Una negativa registra la decisión y conserva el proyecto. La consulta histórica mantiene vínculos con actividades, movimientos, asignaciones, gastos, presupuestos y valorizaciones.

Bloquean la aprobación una actividad con avance inferior al 100 %, un equipo aún asignado o un cambio del nombre confirmado. Las asignaciones de personal carecen de fecha de cierre y se conservan como historial. Los movimientos, presupuestos, gastos y valorizaciones registrados también se conservan. El catálogo habitual solo ofrece obras vigentes. El detalle por ID y las consultas históricas autorizadas siguen disponibles. Las escrituras verifican que la obra siga vigente bajo el mismo bloqueo de fila que usa la resolución.

| Criterio | Caso de verificación |
|---|---|
| CA-08 | Proyectos confirma nombre exacto y motivo. Una segunda solicitud pendiente devuelve 409 y Revisión no puede consultar ni solicitar. |
| CA-09 | Gerencia resuelve con observaciones. El solicitante queda impedido incluso si después cambia a Gerencia. Un rechazo conserva la obra vigente. |
| CA-10 | La aprobación bloqueada conserva la solicitud pendiente. Tras completar la actividad y liberar el equipo, la aprobación retira la obra del catálogo, mantiene el detalle e impide nuevas escrituras. |
| CA-11 | El historial registra solicitante, nombre confirmado, motivo, fechas, decisión, autorizador y observaciones. La ficha de dependencias muestra los registros asociados antes de resolver. |

Presentación incorpora el candado, los diálogos y el historial en Proyectos. Aplicación valida intención y decisión mediante un puerto de archivado. Dominio representa solicitudes pendientes y resueltas. Infraestructura persiste el flujo de forma aditiva y serializa solicitudes, resoluciones y escrituras relacionadas.

Los casos de prueba de archivado deben cubrir la ausencia de eliminación directa, la negativa de autosolicitud, la concurrencia, el rechazo sin modificación, la aprobación sin pérdida de relaciones y los bloqueos por dependencias. El adaptador actual usa JDBC. La incorporación de JPA requiere una decisión arquitectónica independiente.

## Tareas

- [x] Inspeccionar el catálogo, detalle, avance, matriz de roles y dependencias.
- [x] Implementar y verificar las tarjetas, listado y diálogos con las operaciones existentes.
- [x] Especificar y probar migraciones, ficha y auditoría.
- [x] Implementar el flujo RF17, documentar OpenAPI y verificar las transiciones y permisos en H2 y MySQL.

### Ampliación del catálogo y ficha

Origen: RF01–RF04, RF05, RF09, RF11, RF17 y HU03–HU07, HU11, HU13 y HU17. Proyectos registra, edita y solicita archivado. Gerencia consulta y resuelve. Revisión consulta y puede abrir Finanzas según la matriz vigente. [Requisitos](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Historias](../../../docs/sprint-1/docs/01-analisis-de-sistema/02-historias-de-usuario.md) · [Actores](../../../docs/sprint-1/docs/01-analisis-de-sistema/01-actores.md)

| Criterio | Caso de verificación |
|---|---|
| CA-12 | El catálogo vigente carga en una consulta REST, muestra ubicación y fin estimado, busca por código o nombre, filtra, pagina y cuenta resultados. Los cuatro indicadores usan el catálogo completo. |
| CA-13 | El alta ofrece Planificado o En ejecución, genera el código a partir del ID y persiste el importe contractual en soles. La edición anterior conserva el importe. Un nombre vigente igual sin distinguir mayúsculas ni espacios exteriores devuelve conflicto, incluso con altas concurrentes. Los duplicados históricos se conservan. |
| CA-14 | A 0 % se admite indicar inicio de ejecución; con actividades iniciadas la obra está en ejecución y con todas completas finaliza. El promedio pondera por igual las actividades y solo muestra 100 % cuando todas están completas. Los estados históricos incompatibles se interpretan con la misma regla. |
| CA-15 | La ficha muestra el presupuesto contractual y los conteos de recursos vinculados desde sus fuentes. Revisión puede abrir Valorizaciones con la obra seleccionada si está vigente. El presupuesto contractual es un dato de ficha independiente del presupuesto operativo. |

Plan y tareas por capa:

- [x] Dominio: validar importe decimal y representar ficha, seguimiento y recursos.
- [x] Aplicación: ampliar el catálogo, el alta y la consulta de recursos, conservando el contrato de alta y catálogo básico consumido por otros módulos.
- [x] Infraestructura: persistir el importe mediante una tabla aditiva, serializar nombres vigentes y compartir la proyección de avance con Reportes.
- [x] Presentación: completar tabla, ficha, estados iniciales, solicitudes, OpenAPI y validaciones.
- [x] Verificar alta, edición, consulta, permisos, archivado y avance con pruebas REST.
- [x] Verificar en el navegador la interfaz y la navegación por rol.

## Código y evidencia

- [Presentación web](../../src/main/resources/static/proyectos.js), [API REST](../../src/main/java/com/constructora/modulos/proyectos/presentacion/ProyectoController.java) y [OpenAPI](../../src/main/resources/static/openapi.yaml).
- [Caso de uso](../../src/main/java/com/constructora/modulos/proyectos/aplicacion/caso/GestionarProyectos.java), [ficha de dominio](../../src/main/java/com/constructora/modulos/proyectos/dominio/Proyecto.java) y [adaptador JDBC](../../src/main/java/com/constructora/modulos/proyectos/infraestructura/persistencia/RepositorioProyectosJdbc.java).
- El arranque agrega `ficha_proyecto` y `auditoria_proyecto` mediante los scripts idempotentes de [H2](../../src/main/resources/schema-h2.sql) y [MySQL](../../src/main/resources/schema-mysql.sql). Se abrió la base local existente con sus obras anteriores.
- Maven pasó seis pruebas JUnit con Mockito en Windows. Jest pasó 26 pruebas con H2 y 26 con MySQL 8.0, incluida la lectura de una ficha tras editar con un cliente anterior. Se verificó directamente un evento de edición en la auditoría de MySQL.
- Playwright en Edge verificó alta con fotografía WebP, rechazo de fechas invertidas, contador, búsqueda, filtro, edición, detalle, salto a Actividades y gráfico con dos actividades. El recorrido comprobó un ancho móvil de 390 px. [Prueba E2E](../../pruebas/e2e/proyectos.cjs).
- Tras el ajuste visual se revisó la captura de escritorio y se comprobó a 390 px que la tabla no desborda la página, que las filas sin foto muestran un icono y que el alta se abre con Proyectos y permanece oculta en Revisión.

### Verificación de la ampliación

- `mvn package` en Windows pasó seis pruebas JUnit y generó el JAR. Jest pasó 29 pruebas con H2 y 29 con MySQL 8.0.46 en instancias aisladas. [Pruebas de ficha y avance](../../pruebas/jest/proyectos-actividades.test.js) · [Pruebas de archivado](../../pruebas/jest/archivo-proyectos.test.js)
- En H2 se aplicó el esquema actualizado dos veces sobre un esquema anterior con dos obras del mismo nombre y una actividad al 60 %. Se conservaron las dos obras, el importe histórico permaneció sin registrar y el estado efectivo pasó a En ejecución. Las dos tablas de la ampliación y la vista de seguimiento se declaran en los scripts H2 y MySQL enlazados arriba.
- `node pruebas/e2e/proyectos.cjs`, el comando de `npm run test:e2e:proyectos`, verificó en Edge con H2 el alta con fotografía y presupuesto, fechas, ubicación, contador, edición, filtro, paginación, detalle, recursos, gráfico y ancho de 390 px. Verificó la solicitud de Proyectos, la aprobación de Gerencia, el detalle archivado y el acceso de Revisión a Valorizaciones. [Recorrido automatizado](../../pruebas/e2e/proyectos.cjs)
