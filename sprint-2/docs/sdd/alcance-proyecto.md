# Alcance funcional de ConstructoraSys

La versión integrada reúne los ocho módulos y el acceso mediante cuentas. La demostración anterior de valorización corresponde a una versión parcial.

| Módulo | Requisitos | Estado y trabajo pendiente |
|---|---|---|
| Proyectos | RF01–RF02 | Alta, listado, detalle, modificación y seguimiento. [Especificación](./proyectos-actividades.md) |
| Actividades | RF03–RF04 | Alta, consulta por obra y actualización de avance. [Especificación](./proyectos-actividades.md) |
| Materiales y almacén | RF05–RF07 | Catálogo, entradas, salidas vinculadas a obra y existencias. [Especificación](./materiales-almacen.md) |
| Personal | RF08–RF09 | Fichas con DNI y asignaciones por obra o actividad. [Especificación](./personal.md) |
| Maquinaria | RF10–RF11 | Catálogo, cuatro estados y asignación vigente. [Especificación](./maquinaria.md) |
| Finanzas | RF12–RF13 y adenda | Presupuesto versionado, historial, gastos y valorización. El origen de partidas y las correcciones quedan para próximos commits. [Especificación](./presupuestos-gastos.md) |
| Reportes e información general | RF14–RF15 | Panel de Gerencia y cinco reportes con descarga CSV y alcance por rol. [Especificación](./reportes-panel.md) |
| Usuarios y roles | RF16 | Inicio y cierre de sesión, listado, alta, cambio de rol y desactivación. [Especificación](./administracion-usuarios.md) |

[Requisitos del Sprint 1](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Diseño general](../../../docs/sdd-constructora-sys.md) · [Código](../../src/main/java/com/constructora/modulos/)

## Recorrido por roles

1. Como Administración, consultar las cuentas en Usuarios y roles.
2. Con Proyectos, registrar una obra y dos actividades. Guardar avances de 20 % y 80 % para obtener 50 %. Registrar y asignar un equipo.
3. Con Almacén, registrar un material, una entrada de 10 unidades y una salida de 4 asociada a la obra. Consultar el saldo de 6.
4. Con Personal, registrar una ficha sintética y hacer una asignación por obra o actividad.
5. Con Finanzas, guardar dos versiones de presupuesto y un gasto. Calcular el ejemplo de valorización por S/ 570, guardarlo y consultarlo.
6. Con Gerencia, consultar el panel y descargar un reporte. El reporte de Personal muestra agregados.

[Instrucciones de arranque](../../../README.md#sprint-2--software)

## Verificación

El JAR compiló con Maven y pasaron cuatro pruebas JUnit. Las 25 pruebas Jest pasaron tanto con H2 en memoria como con una instancia aislada de MySQL 8.0. Cubren sesiones, permisos, stock concurrente, presupuesto concurrente, privacidad del DNI, estados de equipos, la matriz de reportes y los flujos de obra y valorización.

En Edge se comprobó el acceso con Proyectos y Finanzas, las ocho entradas del menú, la rejilla en una pantalla de 390 px, el alta de una obra y el cálculo de S/ 570. Las corridas cortas de k6 con H2 verificaron el cálculo y 160 consultas protegidas sin errores HTTP. Esas corridas comprueban la compatibilidad de los scripts con la sesión.

[Suite de integración](../../pruebas/jest/) · [Prueba Java](../../src/test/java/com/constructora/modulos/finanzas/dominio/ValorizacionTest.java) · [Flujo de CI](../../../.github/workflows/sprint-2.yml)
