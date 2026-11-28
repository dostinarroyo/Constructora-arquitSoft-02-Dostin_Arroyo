# Evolución de ConstructoraSys como ERP de obras privadas

## Estado y alcance

El [alcance integrado](./alcance-proyecto.md) y los [RF01–RF16 del Sprint 1](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) son la línea de base. Revisión dispone de acceso de lectura. Los formularios de registro o modificación aparecen con el rol operativo correspondiente.

| Módulo | Capacidad existente | Ampliación solicitada o decisión pendiente |
|---|---|---|
| Proyectos | Catálogo, estado y avance por actividades. | Ficha contractual, cliente, ubicación, calendario, responsable y avance económico. |
| Actividades | Alta por obra y avance porcentual. | Programación, metrados, responsables, partida, historial y Gantt. |
| Almacén | Stock, historial, entradas y salidas por obra y filtros. | Código, mínimo, costo, proveedores y vínculo con actividad. |
| Personal | Fichas, estado y asignaciones por obra o actividad. | Especialidad, asistencia, horas y costo laboral. |
| Maquinaria | Estados operativos y asignación vigente. | Identidad técnica, operador, historial, horas, costos y mantenimiento. |
| Finanzas | Versiones de presupuesto, gastos y valorizaciones manuales consultables por número. | Partidas contractuales, metrados por período, acumulados, aprobación, pagos y correcciones. |
| Reportes | Cinco informes CSV y resumen restringido. | Inicio gerencial y gráficos. Los costos separados por recurso y series temporales dependen de sus datos de origen. |
| Usuarios y roles | Alta, cambio de rol, desactivación y Revisión. | Vista de matriz, modificación de datos de usuario y auditoría según alcance. |

## Primera entrega

Los criterios de Inicio y navegación de esta primera entrega son históricos. La [especificación vigente de bienvenida](./menu-modulos.md) ubica el resumen gerencial dentro de Reportes y usa el logotipo como acceso a la portada.

| ID | Criterio verificable |
|---|---|
| CA-01 | Gerencia y Revisión abren Inicio con indicadores consultados por API, obras en ejecución y gráfico de avance físico. Los demás roles conservan su navegación y la protección del resumen. |
| CA-02 | La búsqueda de módulos muestra destinos habilitados para la sesión. La barra identifica usuario, rol y vista activa. El diseño usa una cabecera compacta y resulta navegable a 390 px. |
| CA-03 | Finanzas y Revisión alternan entre Valorizaciones y Presupuestos y gastos. Los permisos de escritura y las operaciones existentes se conservan. |

## Plan por capas

- Presentación. Introducir Inicio, navegación compacta, gráfico de avance y pestañas de Finanzas. El gráfico conserva una representación textual de los datos.
- Aplicación. Reutilizar el caso de uso de reportes consolidados y mantener el alcance por rol.
- Dominio. Mantener la definición de avance físico. El importe valorizado, el gasto real y los pagos son conceptos separados.
- Infraestructura. Reutilizar las consultas agregadas del adaptador JDBC. El panel agrega actividades por avance y materiales agotados sin migrar el esquema.

## Orden de trabajo

- [x] Revisar módulos, permisos y contratos existentes.
- [x] Implementar y verificar Inicio, navegación y pestañas.
- [ ] Definir y especificar el modelo contractual antes de incorporar partidas, acumulados y aprobaciones. Vincular versiones de presupuesto, metrados por período y valorizaciones históricas.
- [ ] Especificar extensiones de programación y capturas operativas antes de construir Gantt, costos por recurso y reportes temporales.
- [ ] Revisar las vistas restantes y consolidar las evidencias.

Los catálogos contractuales, las aprobaciones, los pagos, la programación detallada, la asistencia, el mantenimiento y la auditoría amplían el alcance original. Requieren especificaciones propias y decisiones de negocio sobre fuentes de datos e historial.

## Implementación y verificación

- [Interfaz](../../src/main/resources/static/index.html), [navegación](../../src/main/resources/static/valorizacion.js), [Inicio](../../src/main/resources/static/reportes.js) y [pestañas](../../src/main/resources/static/finanzas-obra.js).
- [Adaptador JDBC](../../src/main/java/com/constructora/modulos/reportes/infraestructura/FuenteReportesJdbc.java) y [pruebas de integración](../../pruebas/jest/modulos-integrados.test.js).
- Se sirven localmente Inter, Lucide y Chart.js con sus licencias. El panel conserva las cifras del gráfico en una lista accesible.
- Maven ejecutó cuatro pruebas JUnit en Windows. Jest ejecutó 25 pruebas con H2 aislado. En Edge, la cuenta Revisión abrió Inicio con seis indicadores y Los Cedros en la tabla. Se comprobaron los iconos, el gráfico, la búsqueda, las pestañas de Finanzas y el ancho de 390 px. Queda pendiente ejecutar esta revisión contra MySQL.
- `k6 run --quiet pruebas/k6/valorizacion.js` pasó 15 de 15 verificaciones de cálculo y registró cero errores HTTP con dos usuarios virtuales y tramos de un segundo sobre la demo H2.
