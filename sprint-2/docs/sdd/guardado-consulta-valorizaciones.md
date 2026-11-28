# Guardado y consulta de valorizaciones

**Estado** Implementado. Especificación retrospectiva.

## Especificación

El guardado recalcula la valorización, comprueba que la obra esté registrada y persiste una copia del desglose con un número nuevo. La API devuelve ese número y la ruta de consulta. La consulta recupera el registro por número. La caché local opcional conserva hasta 256 registros consultados con éxito.

El flujo corresponde a la [adenda de valorización](../../../docs/sprint-1/valorizacion/adenda-sprint-1.md) y usa el catálogo basado en [RF01](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md). El guardado y la consulta requieren la [credencial de Finanzas](./permisos-valorizacion.md). La política de correcciones sigue pendiente de definición.

## Criterios de aceptación

| ID | Condición y acción | Resultado | Cobertura existente |
|---|---|---|---|
| CA-01 | Guardar las partidas del ejemplo para una obra registrada. | Devuelve 201, un número, la cabecera `Location` y el registro con total 570. Consultar esa ruta devuelve el mismo registro. | Jest. |
| CA-02 | Guardar para una obra inexistente. | La solicitud se rechaza con 400. | Jest. |
| CA-03 | Consultar un número inexistente. | Devuelve 404. | Jest. |
| CA-04 | Consultar registros existentes con distintas configuraciones de caché. | La consulta entrega el importe guardado con la caché activada o desactivada. | Escenario k6 configurable. |

[Suite de integración Jest](../../pruebas/jest/valorizacion.test.js) · [Escenario de consultas k6](../../pruebas/k6/consultas-valorizacion.js)

## Plan y tareas reconstruidos

| Capa | Tarea realizada | Código |
|---|---|---|
| Presentación | Exponer guardado y consulta en la API y en el formulario web. | [ValorizacionController](../../src/main/java/com/constructora/modulos/finanzas/presentacion/ValorizacionController.java) · [Interfaz](../../src/main/resources/static/valorizacion.js) · [OpenAPI](../../src/main/resources/static/openapi.yaml) |
| Aplicación | Recalcular, comprobar la obra y consultar el registro mediante el puerto. | [GestionarValorizaciones](../../src/main/java/com/constructora/modulos/finanzas/aplicacion/caso/GestionarValorizaciones.java) · [RepositorioValorizaciones](../../src/main/java/com/constructora/modulos/finanzas/aplicacion/puerto/salida/RepositorioValorizaciones.java) |
| Dominio | Aplicar las invariantes y la regla al recalcular antes del guardado. | [Valorizacion](../../src/main/java/com/constructora/modulos/finanzas/dominio/Valorizacion.java) · [PartidaEjecutada](../../src/main/java/com/constructora/modulos/finanzas/dominio/PartidaEjecutada.java) |
| Infraestructura | Persistir el desglose por número y decorar las lecturas con caché opcional. | [JDBC](../../src/main/java/com/constructora/modulos/finanzas/infraestructura/persistencia/RepositorioValorizacionesJdbc.java) · [Caché](../../src/main/java/com/constructora/modulos/finanzas/infraestructura/persistencia/RepositorioValorizacionesConCache.java) · [H2](../../src/main/resources/schema-h2.sql) · [MySQL](../../src/main/resources/schema-mysql.sql) |
