# Evidencia de pruebas en GitHub Actions

## Alcance y origen

La matriz H2/MySQL publica evidencia de las suites automatizadas de ConstructoraSys. La cobertura sigue los [requisitos funcionales del Sprint 1](../../../sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) y la [adenda de valorización](../../../sprint-1/valorizacion/adenda-sprint-1.md).

## Criterios de aceptación

| ID | Comprobación |
|---|---|
| CI-01 | All jobs muestra JUnit como un trabajo propio y muestra Jest, Playwright, Postman y k6 como trabajos separados para cada motor. Playwright ejecuta sus nueve recorridos por motor. |
| CI-02 | Cada motor ejecuta los tres escenarios k6 con datos de prueba en una instancia local al runner y exporta sus resultados. |
| CI-03 | Summary muestra el resultado y las cantidades disponibles en los informes de JUnit, Jest y Postman, el resultado por recorrido de Playwright y los usuarios virtuales configurados por escenario k6. Si falla una prueba, el job falla y conserva la evidencia disponible. |

## Plan por capas y tareas

- Dominio y aplicación. Ejecutar [JUnit](../../pruebas/junit/) en un trabajo de empaquetado Maven para comprobar reglas y casos de uso.
- Infraestructura. Arrancar el JAR en el [workflow](../../../.github/workflows/sprint-2.yml) contra H2 en memoria y un servicio MySQL de prueba por job.
- Interfaz. Ejecutar [Jest](../../pruebas/jest/), [Playwright](../../pruebas/e2e/), [Postman](../../pruebas/postman/) y [k6](../../pruebas/k6/) contra el JAR.
- Entrega. Publicar resultados por suite en All jobs, conservar los artefactos por trabajo e indicar en el resumen los usuarios virtuales configurados para cada escenario k6.

## Verificación

En Windows, `mvn -o -B package` con la caché Maven local generó el JAR y aprobó 15 pruebas JUnit. Con el JAR y H2 en memoria, `npm run test:e2e:menu` aprobó el recorrido en Edge. k6 1.0.0 aprobó 15 comprobaciones de cálculo, 6 de consulta de valorizaciones y 100 del centro integrado con los parámetros breves del workflow. Se validó el YAML con js-yaml y cada bloque de ejecución con `bash -n`.

En la [ejecución con trabajos por motor](https://github.com/dostinarroyo/Constructora-arquitSoft-02-Dostin_Arroyo/actions/runs/47439685515) se verificaron 15 pruebas JUnit, 36 pruebas Jest, nueve recorridos Playwright, ocho comprobaciones Newman y tres escenarios k6 por motor. La distribución por suite se verifica en una ejecución nueva.
