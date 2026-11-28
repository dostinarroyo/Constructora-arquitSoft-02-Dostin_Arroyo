# Cálculo de valorización

**Estado** Implementado. Especificación retrospectiva.

## Especificación

El cálculo recibe el identificador positivo de una obra, las fechas del período y sus partidas. Multiplica el metrado ejecutado por el precio unitario de cada partida y suma los importes. Devuelve el desglose y el total como cadenas decimales. El cálculo previo al guardado opera en memoria y acepta el identificador sin consultar el catálogo. La existencia de la obra se comprueba [al guardar](./guardado-consulta-valorizaciones.md).

La regla proviene de la [adenda de valorización](../../../docs/sprint-1/valorizacion/adenda-sprint-1.md). [RF12 y RF13](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) aportan el contexto financiero del proyecto.

El endpoint requiere la [credencial de Finanzas](./permisos-valorizacion.md).

## Criterios de aceptación

| ID | Condición y acción | Resultado | Cobertura existente |
|---|---|---|---|
| CA-01 | Calcular dos partidas de 10 × 25 y 4 × 80. | Devuelve los importes 250 y 320 y el total 570. | JUnit y Jest. |
| CA-02 | Calcular una partida de 1,25 × 10,50. | Conserva el importe exacto 13,125 en el dominio. | JUnit. |
| CA-03 | Enviar un período invertido, una lista vacía, un identificador cero o un metrado negativo a la API. | Devuelve 400 con un mensaje. | Jest. JUnit cubre período invertido, lista vacía, metrado y precio negativos en el dominio. |

[Pruebas de dominio](../../src/test/java/com/constructora/modulos/finanzas/dominio/ValorizacionTest.java) · [Suite de integración Jest](../../pruebas/jest/valorizacion.test.js)

## Plan y tareas reconstruidos

| Capa | Tarea realizada | Código |
|---|---|---|
| Presentación | Exponer `POST /api/valorizaciones/calculo` y mostrar el resultado en el formulario. | [ValorizacionController](../../src/main/java/com/constructora/modulos/finanzas/presentacion/ValorizacionController.java) · [Interfaz](../../src/main/resources/static/valorizacion.js) |
| Aplicación | Transformar la solicitud en partidas y construir la respuesta decimal. | [CalcularValorizacion](../../src/main/java/com/constructora/modulos/finanzas/aplicacion/caso/CalcularValorizacion.java) |
| Dominio | Validar partidas y período, calcular importes y sumar el total. | [PartidaEjecutada](../../src/main/java/com/constructora/modulos/finanzas/dominio/PartidaEjecutada.java) · [Valorizacion](../../src/main/java/com/constructora/modulos/finanzas/dominio/Valorizacion.java) |
| Infraestructura | Configurar el caso de uso en el arranque. El cálculo se ejecuta sin acceso a la base de datos. | [ConstructoraSys](../../src/main/java/com/constructora/ConstructoraSys.java) |
