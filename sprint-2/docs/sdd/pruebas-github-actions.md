# Evidencia de pruebas en GitHub Actions

## Alcance y origen

La matriz H2/MySQL publica evidencia de las suites automatizadas de ConstructoraSys. La cobertura sigue los [requisitos funcionales del Sprint 1](../../../sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) y la [adenda de valorización](../../../sprint-1/valorizacion/adenda-sprint-1.md).

## Criterios de aceptación

| ID | Comprobación |
|---|---|
| CI-01 | Cada motor ejecuta JUnit, Jest, los nueve recorridos Playwright y Postman/Newman. |
| CI-02 | Cada motor ejecuta los tres escenarios k6 con datos de prueba en una instancia local al runner y exporta sus resultados. |
| CI-03 | Summary muestra el resultado de cada suite y escenario por motor. Si falla una prueba, el job falla y conserva la evidencia disponible. |

## Plan por capas y tareas

- Dominio y aplicación. Ejecutar [JUnit](../../pruebas/junit/) durante el empaquetado Maven para comprobar reglas y casos de uso.
- Infraestructura. Arrancar el JAR en el [workflow](../../../.github/workflows/sprint-2.yml) contra H2 en memoria y un servicio MySQL de prueba por job.
- Interfaz. Ejecutar [Jest](../../pruebas/jest/), [Playwright](../../pruebas/e2e/), [Postman](../../pruebas/postman/) y [k6](../../pruebas/k6/) contra el JAR.
- Entrega. Añadir el menú al comando E2E, acortar las corridas k6 para CI y publicar el resumen y los artefactos por motor.

## Verificación

En Windows, `mvn -o -B package` con la caché Maven local generó el JAR y aprobó 15 pruebas JUnit. Con el JAR y H2 en memoria, `npm run test:e2e:menu` aprobó el recorrido en Edge. k6 1.0.0 aprobó 15 comprobaciones de cálculo, 6 de consulta de valorizaciones y 100 del centro integrado con los parámetros breves del workflow. Se validó el YAML con js-yaml y cada bloque de ejecución con `bash -n`.

La ejecución completa de la matriz se verifica en GitHub Actions.
