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
