# Reportes y panel de gerencia

**Estado** Implementado y verificado con H2 y MySQL.

[Presentación](../../src/main/java/com/constructora/modulos/reportes/presentacion/) · [Aplicación](../../src/main/java/com/constructora/modulos/reportes/aplicacion/) · [Dominio](../../src/main/java/com/constructora/modulos/reportes/dominio/) · [Infraestructura](../../src/main/java/com/constructora/modulos/reportes/infraestructura/) · [Pruebas](../../pruebas/jest/modulos-integrados.test.js)

[RF14, RF15 y matriz de permisos](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md#permisos-de-consulta-de-reportes-rf14)

Gerencia dispone de un panel con datos gestionados por los módulos. Los reportes de proyectos, materiales, personal, maquinaria y finanzas aplican en el servidor el alcance de la matriz del Sprint 1. El reporte de personal para Gerencia usa datos agregados. La administración de usuarios conserva sus permisos de administración.

Cada reporte muestra una tabla consultable y permite descargar los mismos datos como CSV. La vista financiera de almacén muestra las cantidades que salieron para cada obra. Los importes de gastos provienen del módulo de Finanzas. La capa de infraestructura mantiene proyecciones SQL de solo lectura. El caso de uso elige la proyección según el rol de la sesión.

## Criterios de aceptación

| ID | Resultado esperado |
|---|---|
| CA-01 | Los datos del panel y de los reportes se pueden contrastar con registros de los módulos correspondientes. |
| CA-02 | Un conjunto vacío presenta resultados vacíos o cero, según corresponda a cada indicador. |
| CA-03 | Cada perfil autorizado obtiene el alcance de su fila en la matriz. Una consulta fuera del alcance se rechaza y el resumen de trabajadores para Gerencia carece de datos personales individuales. |

## Plan y tareas

| Capa | Tarea |
|---|---|
| Presentación | Preparar panel y reportes navegables, con estado vacío y retroalimentación de acceso. |
| Aplicación | Coordinar consultas y aplicar alcance por perfil y reporte. |
| Dominio | Definir las agregaciones y qué datos proyecta cada reporte. |
| Infraestructura | Conectar las consultas a datos persistidos y verificar rendimiento con datos representativos. |

- [x] Implementar después de contar con los datos de los módulos de origen.
- [x] Verificar valores y permisos de cada combinación de rol y reporte.
