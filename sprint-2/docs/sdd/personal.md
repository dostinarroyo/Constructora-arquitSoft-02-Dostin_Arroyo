# Personal y asignaciones

**Estado** Implementado y verificado con H2 y MySQL.

[Presentación](../../src/main/java/com/constructora/modulos/personal/presentacion/) · [Aplicación](../../src/main/java/com/constructora/modulos/personal/aplicacion/) · [Dominio](../../src/main/java/com/constructora/modulos/personal/dominio/) · [Infraestructura](../../src/main/java/com/constructora/modulos/personal/infraestructura/) · [Pruebas](../../pruebas/jest/modulos-integrados.test.js)

[RF08–RF09 y política de reportes](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md)

Personal registra, modifica y consulta trabajadores con nombres, apellidos, DNI, cargo y estado activo o inactivo. El DNI peruano se conserva como texto de ocho dígitos y es único. Personal y Proyectos consultan y gestionan asignaciones. Proyectos trabaja con nombres y cargo de la ficha y carece de acceso al DNI. Una actividad asignada debe pertenecer a la obra elegida. Se conservan las asignaciones de trabajadores inactivos y se rechaza crearles una asignación nueva. El reporte agregado de Gerencia omite los datos personales individuales.

## Criterios de aceptación

| ID | Resultado esperado |
|---|---|
| CA-01 | Personal registra un trabajador, lo consulta y actualiza su ficha. |
| CA-02 | Se asigna un trabajador existente a una obra existente y, opcionalmente, a una actividad de esa obra. La consulta recupera la asignación. |
| CA-03 | Se rechaza una referencia inexistente o una actividad de otra obra. |
| CA-04 | Proyectos consulta las asignaciones que necesita para coordinar y carece de permisos para modificar la ficha de trabajadores. El resumen de Gerencia contiene agregados. |

## Plan y tareas

| Capa | Tarea |
|---|---|
| Presentación | Formularios de ficha y asignación y pantallas de consulta por rol. |
| Aplicación | Coordinar alta, modificación, asignación y consulta de relaciones. |
| Dominio | Modelar trabajador y asignación con identidad y pertenencia a obra. |
| Infraestructura | Persistir trabajadores y asignaciones y hacer valer las referencias. |

- [x] Confirmar los campos de la ficha.
- [x] Desarrollar RF08.
- [x] Implementar RF09 con las referencias y permisos.
- [x] Probar CA-01 a CA-04 en la API y en los flujos de interfaz.

## Ampliación del directorio y control de personal

RF08 y RF09 cubren ficha y asignación. Las vigencias, asistencia y costos son ampliaciones, vinculadas a RF13 y RF14 para consulta de costos operativos por obra. La ficha anterior permanece válida con los campos nuevos opcionales. El código visible se deriva del ID. Personal gestiona fichas, catálogos, asistencia y tarifas. Proyectos conserva la facultad de asignar y finalizar. Revisión consulta directorio y asignaciones con datos limitados. Finanzas consulta únicamente totales por obra, sin datos individuales ni tarifas.

| Criterio | Resultado observable |
|---|---|
| CA-05 | El directorio muestra nombres de obras y actividades, cuatro indicadores, filtros y paginación. Personal gestiona fichas y catálogos. DNI único y desactivación con motivo y confirmación. |
| CA-06 | Una asignación valida obra operable, actividad, trabajador activo e intervalos. La reasignación cierra y crea en una transacción. El cierre conserva fechas y motivo. |
| CA-07 | Se registra una asistencia por trabajador y día con asignación aplicable a la obra. La asistencia registra estado y horas, y conserva el costo calculado al registrarse. |
| CA-08 | Costo por jornada para asistencia presente, por hora según horas presentes y mensual prorrateado como tarifa mensual dividida entre días calendario del mes por jornada presente. Se redondea cada registro a dos decimales. Las jornadas sin tarifa se identifican como pendientes de costeo. |
| CA-09 | H2 y MySQL reciben tablas aditivas. Los datos anteriores se conservan. Para cada trabajador, la última asignación antigua sin fechas se considera vigente hasta que exista un cierre o una asignación posterior. Las anteriores se muestran como historial sin fechas inventadas. |

| Capa | Tareas |
|---|---|
| Dominio | Validar fichas, fechas, vigencias, asistencia y cálculo de costo. |
| Aplicación | Coordinar referencias, evolución de asignaciones y consultas autorizadas por obra. |
| Infraestructura | Agregar tablas de extensión para ficha, catálogo, vigencia, baja, asistencia y costo. Bloquear trabajador en las operaciones que comparten su historial. |
| Presentación | Construir las cinco vistas, modales, API y contrato OpenAPI. Aplicar permisos existentes y exponer solo agregados a Finanzas. |

- [x] Implementar extensiones, validaciones y endpoints. [H2](../../src/main/resources/schema-h2.sql) · [MySQL](../../src/main/resources/schema-mysql.sql) · [OpenAPI](../../src/main/resources/static/openapi.yaml)
- [x] Rediseñar la pantalla y conectar sus vistas. [Interfaz](../../src/main/resources/static/personal.js) · [Resumen financiero](../../src/main/resources/static/finanzas-obra.js)
- [x] Verificar API, navegador y persistencia después del reinicio.

### Verificación

- JUnit Platform ejecutó 8 pruebas con éxito. Las pruebas de Personal cubren las tres modalidades de remuneración, las horas requeridas según asistencia y las reglas de vigencia. [Pruebas de dominio](../../src/test/java/com/constructora/modulos/personal/dominio/TrabajadorTest.java)
- Jest pasó 9 suites y 32 pruebas en H2 y repitió el resultado en MySQL 8.0.46. Se verificaron DNI duplicado, permisos, edición, rechazo de actividad ajena, asignaciones concurrentes, reasignación, cierre, asistencia duplicada y costo agregado. [Pruebas de integración](../../pruebas/jest/personal.test.js)
- El recorrido en Edge verificó alta, edición, asignación, asistencia, cierre, baja, indicadores e historial. Se comprobó la vista de 390 px con el directorio visible. [Prueba funcional](../../pruebas/e2e/personal.cjs)
- El reinicio de la base H2 aislada conservó ficha, catálogo, historial, asistencia y costo. La demo en el puerto 18083 mantuvo 4 fichas, 4 asignaciones y 8 obras al aplicar el nuevo esquema.
