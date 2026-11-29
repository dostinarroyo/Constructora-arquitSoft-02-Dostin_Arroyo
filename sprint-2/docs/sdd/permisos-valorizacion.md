# Permisos de valorización

**Estado** Integrado con las cuentas de ConstructoraSys.

Esta especificación describe el cálculo y registro histórico. El nuevo expediente contractual aplica la matriz documentada en [Finanzas contractuales y cobranzas](./presupuestos-gastos.md#finanzas-contractuales-y-cobranzas).

## Especificación

Solo el rol Finanzas puede calcular, guardar y consultar valorizaciones. El servidor identifica al usuario mediante su sesión y exige un token CSRF en cálculo y guardado. Finanzas consulta el catálogo para elegir la obra y el responsable de Proyectos registra las obras.

[RF16 y matriz de reportes](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Diseño de valorización](../../../docs/sprint-1/valorizacion/sdd-valorizacion.md)

## Criterios de aceptación

| ID | Condición y acción | Resultado esperado | Verificación prevista |
|---|---|---|---|
| CA-01 | Una solicitud sin sesión invoca cualquiera de las tres operaciones. | La API devuelve 401 antes de procesar la solicitud. | Prueba de API por operación. |
| CA-02 | Un rol distinto a Finanzas invoca una operación protegida. | La API devuelve 403. | Prueba por operación con la cuenta de Proyectos. |
| CA-03 | Una persona con permiso calcula, guarda y consulta el ejemplo. | Conserva el comportamiento y el total de S/ 570 del flujo actual. | Adaptación de la prueba de integración existente. |

## Plan por capas y trazabilidad

| Capa | Trabajo previsto | Punto de partida |
|---|---|---|
| Presentación | Mostrar el flujo a Finanzas y enviar la protección CSRF con las escrituras. | [Formulario](../../src/main/resources/static/valorizacion.js) · [OpenAPI](../../src/main/resources/static/openapi.yaml) |
| Aplicación | Mantener los casos de uso detrás del control de acceso de la API. | [Cálculo](../../src/main/java/com/constructora/modulos/finanzas/aplicacion/caso/CalcularValorizacion.java) · [Guardado y consulta](../../src/main/java/com/constructora/modulos/finanzas/aplicacion/caso/GestionarValorizaciones.java) |
| Dominio | Conservar la regla de cálculo y verificar el resultado del ejemplo. | [Valorización](../../src/main/java/com/constructora/modulos/finanzas/dominio/Valorizacion.java) |
| Infraestructura | Autorizar la sesión por rol y proteger la escritura. | [SeguridadWeb](../../src/main/java/com/constructora/modulos/usuariosyroles/infraestructura/SeguridadWeb.java) |

## Tareas técnicas

- [x] Integrar la matriz de roles con la sesión.
- [x] Actualizar la interfaz, el contrato y las pruebas.

## Verificación

La [suite Jest del flujo](../../pruebas/jest/valorizacion.test.js) incluye pruebas para las tres operaciones y el caso autorizado de S/ 570. Los resultados de la entrega anterior con credencial Bearer están en el [plan histórico](../../../docs/sprint-1/valorizacion/plan-validacion.md).
