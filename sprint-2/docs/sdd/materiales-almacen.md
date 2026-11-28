# Materiales y almacén

**Estado** Implementado y verificado con H2 y MySQL.

[Presentación](../../src/main/java/com/constructora/modulos/materialesyalmacen/presentacion/) · [Aplicación](../../src/main/java/com/constructora/modulos/materialesyalmacen/aplicacion/) · [Dominio](../../src/main/java/com/constructora/modulos/materialesyalmacen/dominio/) · [Infraestructura](../../src/main/java/com/constructora/modulos/materialesyalmacen/infraestructura/) · [Pruebas](../../pruebas/jest/almacen.test.js)

## Especificación

Almacén registra materiales con nombre y unidad de medida. Cada entrada aumenta el stock y cada salida lo reduce y queda vinculada a una obra. Una entrada también puede asociarse a una obra. Almacén consulta existencias y movimientos. Proyectos consulta existencias para coordinar recursos. Los movimientos conservan cantidad, fecha, usuario y vínculo con la obra.

El stock inicial es cero y las cantidades usan hasta tres decimales. Una salida superior a la existencia se rechaza incluso cuando llegan dos solicitudes concurrentes. El stock y el movimiento se guardan en una sola transacción.

[RF05–RF07](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Proyectos](./proyectos-actividades.md)

## Criterios de aceptación

| ID | Resultado esperado |
|---|---|
| CA-01 | Material nuevo con stock cero. Entrada de 10 y salida de 4 para una obra dejan stock 6 y dos movimientos consultables. |
| CA-02 | Salida sin obra válida, sin cantidad positiva o superior a la existencia se rechaza sin cambiar stock ni historial. |
| CA-03 | Dos salidas simultáneas de 4 con stock 6 solo permiten un egreso. |
| CA-04 | Almacén registra. Proyectos consulta existencias y recibe 403 en escrituras. |
| CA-05 | El panel muestra un inventario filtrable por nombre y estado de stock. Al seleccionar un material, muestra su saldo y, para roles autorizados, entradas, salidas y movimientos filtrables por obra y fechas. El saldo corresponde al total actual. |
| CA-06 | Almacén dispone de accesos directos a entrada, salida y alta de material. Revisión puede consultar el historial y Proyectos conserva el acceso a existencias. |

## Plan y tareas por capa

| Capa | Trabajo previsto |
|---|---|
| Presentación | Pantalla para alta, existencias y movimientos. Endpoints con permisos por rol. |
| Aplicación | Validar obra, coordinar catálogo y entradas y salidas mediante un puerto. |
| Dominio | Modelar material y movimiento y validar cantidades, precisión y vínculo de las salidas. |
| Infraestructura | Persistir existencias y movimientos con bloqueo por material, comprobación de stock y transacción. |

- [x] Implementar catálogo, movimientos, consulta de stock y acceso por rol.
- [x] Conectar el menú y la pantalla.
- [x] Verificar criterios, concurrencia y reversión de las operaciones rechazadas.
- [x] Implementar y probar el panel sobre el catálogo y el historial existentes. Presentación organiza tablas e indicadores. Aplicación, Dominio e Infraestructura aportan las consultas, saldos y movimientos actuales. La vista distingue agotado mediante el saldo cero. Valor, consumo planificado, proveedores y mínimos requieren datos adicionales.

En Edge con H2 local, Revisión consultó cemento con 300 bolsas de salidas y 200 de saldo. Al filtrar por Los Cedros, las salidas quedaron en 180 y el saldo siguió en 200. La búsqueda por Arena dejó un material. Se confirmó el ancho móvil de 390 px y que con Almacén el botón de salida presenta el formulario con el tipo correcto.
