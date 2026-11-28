# Presupuestos y gastos de obra

**Estado** Implementado y verificado con H2 y MySQL.

[Presentación](../../src/main/java/com/constructora/modulos/finanzas/presentacion/) · [Aplicación](../../src/main/java/com/constructora/modulos/finanzas/aplicacion/) · [Dominio](../../src/main/java/com/constructora/modulos/finanzas/dominio/) · [Infraestructura](../../src/main/java/com/constructora/modulos/finanzas/infraestructura/) · [Pruebas](../../pruebas/jest/modulos-integrados.test.js)

[RF12–RF13](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md)

Finanzas registra el presupuesto y crea una versión inmutable por cada cambio. Cada versión conserva su número consecutivo por obra, importe, fecha, autor y motivo. Una obra tiene como máximo una versión vigente. Finanzas también registra y consulta gastos asociados a una obra. Las valorizaciones mantienen su flujo propio.

El presupuesto inicial y cada revisión registran un importe no negativo y un motivo. Una revisión es una nueva versión aunque su importe coincida con el anterior. La versión vigente es la de mayor número. El gasto registra un importe positivo y un concepto. Los importes se guardan en soles con hasta dos decimales sin redondeo y la fecha corresponde al registro en el servidor.

## Criterios de aceptación

| ID | Resultado esperado |
|---|---|
| CA-01 | Guardar el presupuesto inicial y un cambio produce las versiones 1 y 2. La versión 2 queda vigente y el importe y metadatos de la primera se conservan. |
| CA-02 | Dos cambios concurrentes producen números distintos y dejan una sola versión vigente. |
| CA-03 | Finanzas registra un gasto para una obra existente y lo recupera en la consulta de esa obra. |
| CA-04 | Los roles sin permiso reciben 403 y una solicitud inválida deja los datos intactos. |

## Plan y tareas

| Capa | Tarea |
|---|---|
| Presentación | Mostrar presupuesto vigente, historial y gastos por obra. |
| Aplicación | Coordinar versiones y gastos con la referencia a la obra y el usuario de sesión. |
| Dominio | Representar el importe y las reglas de vigencia y de inmutabilidad. |
| Infraestructura | Usar transacciones y unicidad por obra y versión. Persistir gastos y referencias. |

- [x] Implementar presupuesto, historial y prueba de concurrencia.
- [x] Implementar gastos, acceso y verificación de montos y referencias.
- [x] Enlazar pantallas, contrato, código y pruebas.
