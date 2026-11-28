# Gestión de proyectos y actividades

**Estado** Especificación retrospectiva de la entrega inicial, verificada con H2 y MySQL. La ampliación vigente se describe al final.

[Presentación](../../src/main/java/com/constructora/modulos/proyectos/presentacion/) · [Aplicación](../../src/main/java/com/constructora/modulos/proyectos/aplicacion/) · [Dominio](../../src/main/java/com/constructora/modulos/proyectos/dominio/) · [Infraestructura](../../src/main/java/com/constructora/modulos/proyectos/infraestructura/) · [Pruebas](../../pruebas/jest/proyectos-actividades.test.js)

## Especificación

El responsable de Proyectos registra obras, consulta su detalle y modifica nombre y estado. Puede registrar actividades por obra y actualizar su porcentaje de avance. Gerencia consulta el estado y el avance. Finanzas conserva acceso al catálogo para seleccionar obras.

El estado inicial es Planificado. El responsable puede indicar En ejecución o Finalizado. El avance de cada actividad se registra como un entero entre 0 y 100. Para esta implementación cada actividad tiene el mismo peso. La obra muestra el promedio redondeado al entero más cercano y 0 % mientras carezca de actividades.

[RF01–RF04 del Sprint 1](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Catálogo existente](./catalogo-obras.md)

[Código de Actividades](../../src/main/java/com/constructora/modulos/actividades/) · [Interfaz de seguimiento](../../src/main/resources/static/proyectos.js)

## Criterios de aceptación

| ID | Acción y resultado esperado |
|---|---|
| CA-01 | El responsable crea, consulta y modifica una obra. Las obras existentes conservan su identificador y muestran el estado inicial hasta que se modifique. |
| CA-02 | Solo el responsable registra actividades para una obra existente y puede actualizar su avance. Los valores fuera de 0–100 se rechazan. |
| CA-03 | Una obra con actividades al 20 % y al 80 % muestra 50 %. Una obra sin actividades muestra 0 %. |
| CA-04 | Gerencia consulta obra y actividades. Las escrituras requieren el rol Proyectos. |
| CA-05 | Al seleccionar una obra, su dashboard muestra el avance calculado por el servidor, el total y el número de actividades completadas. |
| CA-06 | La hoja de seguimiento lista cada actividad con su estado derivado y una barra de avance de 0 a 100. La vista se actualiza después de guardar una actividad y muestra un mensaje cuando la obra está vacía. |
| CA-07 | Proyectos muestra el dashboard antes de los formularios. El selector se encuentra en el dashboard, se abre la primera obra disponible y se indica cómo empezar cuando el catálogo está vacío. |
| CA-08 | La cabecera del dashboard muestra el total de obras y, para la obra seleccionada, avance, actividades y completadas. La hoja conserva el estado de cada actividad. |

## Plan y tareas por capa

| Capa | Trabajo previsto |
|---|---|
| Presentación | Añadir detalle y edición de obra, formulario de actividades y vistas de avance. Documentar la API. |
| Aplicación | Coordinar el estado de la obra y el avance mediante puertos y una consulta entre módulos. |
| Dominio | Representar estados de obra y validar el avance de cada actividad. |
| Infraestructura | Guardar el estado y las actividades en H2 y MySQL con relación a la obra. Preservar las obras existentes. |

- [x] Implementar los casos y su persistencia.
- [x] Conectar la interfaz con las operaciones y sus permisos.
- [x] Probar CA-01 a CA-04 y registrar los resultados observados.
- [x] Implementar y verificar el dashboard de seguimiento inspirado en el resumen y la hoja de tareas de Microsoft Project. Presentación reutiliza las consultas de Aplicación y el cálculo de Dominio sobre la persistencia de Infraestructura. Las barras representan porcentajes. El cronograma requiere fechas de inicio y fin, que quedan fuera de esta entrega.
- [x] Integrar los indicadores superiores y el tema oscuro de Proyectos. El avance mensual requiere un historial fechado.

En Windows, Maven empaquetó el JAR con cuatro pruebas JUnit aprobadas. En Edge con H2 se comprobó el estado vacío y se registraron dos actividades al 100 % y al 20 %. El dashboard mostró ambas barras, 60 % de avance general y una actividad completada. La página conservó el ancho de 390 px en la comprobación móvil.

Tras mover el dashboard, Edge confirmó que al entrar con Proyectos se selecciona una obra existente y que el resumen aparece antes del formulario de alta. Se repitió la comprobación del avance de 60 % y el ancho móvil de 390 px.

En Edge con H2 se verificó el contador de obras y el avance del 46 % para Los Cedros con la cuenta Revisión.

## Ampliación de Gestión de actividades

RF03 y RF04, HU05 y HU06. Se mantiene la relación con RF02, RF05, RF09, RF11 y RF14. Proyectos gestiona. Gerencia consulta y resuelve solicitudes de archivo. Revisión consulta. Personal mantiene la lectura del catálogo básico de actividades. Finanzas recibe metrados para preparar una valorización. [Requisitos](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Historias](../../../docs/sprint-1/docs/01-analisis-de-sistema/02-historias-de-usuario.md) · [Actores](../../../docs/sprint-1/docs/01-analisis-de-sistema/01-actores.md)

| ID | Criterio verificable |
|---|---|
| CA-09 | Seleccionar una obra cambia su resumen, actividades, indicadores, cronograma e historial. La tabla busca por código o nombre, filtra por estado y pagina. |
| CA-10 | Alta y edición validan nombre, descripción, responsable, fechas y los tres campos opcionales de partida como conjunto. Las actividades antiguas siguen visibles. |
| CA-11 | El cronograma usa las fechas guardadas, muestra duración inclusiva y avance, marca hoy en horario de Lima y alterna semanas y meses. Atrasada significa fin vencido y avance menor a 100 %. |
| CA-12 | Cada registro persiste fecha, valores anterior y nuevo, actor, descripción, observaciones, metrado acumulado opcional y evidencia opcional. Reducir porcentaje o metrado exige justificación. Las correcciones se agregan al historial. |
| CA-13 | Proyectos solicita archivo motivado. Gerencia resuelve con observaciones. El archivo lógico conserva datos y se bloquea si hay avances o personal asignado. El archivo retira la actividad de los indicadores, del promedio de la obra y de los catálogos para asignación. |
| CA-14 | Finanzas puede cargar al borrador de valorización los incrementos de metrado del período, identificados por partida y unidad. El precio contractual se ingresa en Finanzas. Los costos y relaciones por obra se consultan desde sus módulos. |
| CA-15 | Los permisos se aplican en API e interfaz. Las operaciones verifican obra, actividad y su vínculo. Las escrituras y sus eventos se guardan en una transacción. |

Una actividad nueva comienza al 0 %. Puede marcarse En ejecución a 0 % para indicar el inicio. Los porcentajes mayores a 0 determinan su avance y 100 % determina su cierre. Atrasada tiene prioridad visual sobre los estados incompletos y cuenta en su grupo operativo para los indicadores. Revisión ve el historial autorizado. Las actividades sin programación se muestran en la tabla y se señalan en el cronograma. Un metrado representa el acumulado por actividad y conserva el vínculo de partida una vez que se registra. Al valorizar se agregan los incrementos por partida y unidad dentro del período.

Personal conserva la relación directa con la actividad. Los movimientos de materiales, la maquinaria y los costos operativos conservan su relación por obra y se consultan desde el detalle de Proyectos y sus módulos. Los ajustes netos negativos aparecen en la respuesta de partidas y requieren revisión antes de incorporarse a una valorización, cuyo contrato vigente admite metrados no negativos.

| Capa | Tarea |
|---|---|
| Dominio | Validar ficha, evidencia, metrado y reglas de corrección. |
| Aplicación | Coordinar alta, edición, avance, historial, archivo y consulta de partidas por obra. |
| Infraestructura | Agregar ficha, eventos y archivo en H2/MySQL. Usar el bloqueo de obra y preservar relaciones previas. |
| Presentación | Incorporar selector, tabla, formularios, cronograma e historial, y documentar los contratos REST. |

- [x] Verificar los criterios en pruebas de integración y navegador.

### Código y verificación

- [Interfaz](../../src/main/resources/static/actividades.js) · [REST](../../src/main/java/com/constructora/modulos/actividades/presentacion/ActividadController.java) · [OpenAPI](../../src/main/resources/static/openapi.yaml) · [Aplicación](../../src/main/java/com/constructora/modulos/actividades/aplicacion/GestionarActividades.java) · [Dominio](../../src/main/java/com/constructora/modulos/actividades/dominio/Actividad.java) · [JDBC](../../src/main/java/com/constructora/modulos/actividades/infraestructura/RepositorioActividadesJdbc.java)
- [H2](../../src/main/resources/schema-h2.sql) y [MySQL](../../src/main/resources/schema-mysql.sql) agregan `ficha_actividad`, `evento_actividad`, `archivo_actividad` y la vista `actividades_vigentes`. La vista de seguimiento de obra usa las actividades vigentes.
- `mvn package` pasó 6 pruebas JUnit. Jest pasó 30 pruebas en H2 y 30 en MySQL 8.0.46, sobre instancias separadas. [Prueba REST](../../pruebas/jest/gestion-actividades.test.js)
- Edge con H2 verificó selección de dos obras, alta, edición, foto, avance, Gantt semanal y mensual, historial, filtros, ancho de 390 px, permiso de lectura y carga de metrados en Finanzas. El recorrido de Proyectos también pasó. [E2E Actividades](../../pruebas/e2e/actividades.cjs) · [E2E Proyectos](../../pruebas/e2e/proyectos.cjs)
