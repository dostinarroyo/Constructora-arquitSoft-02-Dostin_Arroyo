# Adenda al Sprint 1 · Valorización de obra

**Fecha:** 26 de noviembre de 2026  
**Estado:** alcance prioritario definido. Detalle de negocio pendiente.

ConstructoraSys prioriza la valorización de obra en su primera versión funcional.
El flujo relaciona la ejecución de una obra durante un período con el importe
que corresponde valorizar y permite consultar el detalle que lo sustenta.
El avance físico describe la ejecución, la valorización expresa su importe y
los gastos registran los costos de la obra.

| Módulo existente | Papel en el Sprint 2 |
|---|---|
| Proyectos | Identificar la obra asociada a la valorización. |
| Actividades | Aportar el registro de avance físico. Queda por definir cómo se relaciona con los datos que necesita el cálculo. |
| Finanzas | Coordinar el cálculo y la consulta de valorizaciones por período. Mantener los presupuestos y gastos documentados. |
| Reportes | Presentar el detalle y los totales mediante consultas autorizadas. |
| Usuarios y roles | Aplicar los permisos que se definan para cada operación. |
| Materiales y almacén | Mantener su responsabilidad sobre materiales, movimientos y existencias. |
| Personal | Mantener su responsabilidad sobre trabajadores y asignaciones. |
| Maquinaria | Mantener su responsabilidad sobre equipos, estados y asignaciones. |

El Sprint 1 conserva sus RF01–RF16, sus decisiones de monolito modular y
persistencia centralizada, y sus escenarios de calidad. La valorización amplía
el alcance funcional de Finanzas. RF12 y RF13 aportan contexto presupuestario
y de gastos, y RF14 aporta la política inicial de reportes. Los permisos
específicos del flujo nuevo se acordarán en el SDD.

La prioridad de implementación es **obra → ejecución del período → cálculo →
consulta del detalle**. Los otros módulos permanecen en el diseño y su
implementación se priorizará según las dependencias del flujo y el alcance
funcional del sprint que se acuerde.

- [Requisitos funcionales del Sprint 1](../docs/01-analisis-de-sistema/03-requisitos-funcionales.md)
- [Decisiones arquitectónicas del Sprint 1](../docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md)
- [SDD de valorización](./sdd-valorizacion.md)
