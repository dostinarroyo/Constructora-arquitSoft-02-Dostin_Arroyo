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

## Centro de reportes

La proyección financiera y el resumen de Finanzas leen la misma vista `contrato_vigente_obra`. En Maquinaria, la utilización se agrupa por equipo y obra registrada en la bitácora. Se conserva también la asignación actual aunque carezca de uso en el período. [Criterios CT-01 y CT-02](./cierre-sprint-2.md#candidata-de-cierre-técnico)

La ampliación de RF14 presenta siete categorías. RF15 conserva el panel gerencial como consulta complementaria. Las fuentes son registros operativos de Proyectos, Actividades, Almacén, Personal, Maquinaria y Finanzas. Las valorizaciones contractuales siguen la [matriz de expedientes](./presupuestos-gastos.md#finanzas-contractuales-y-cobranzas).

| Criterio | Resultado observable |
|---|---|
| CA-04 | El catálogo muestra solo categorías autorizadas. Gerencia y Revisión conservan datos de personal agregados. Proyectos consulta el presupuesto y los gastos registrados por obra. Finanzas consulta entregas y costos de materiales sin acceso al inventario general. |
| CA-05 | Los filtros se validan en el servidor. Proyectos y Actividades filtran por intersección con fechas de ficha. Los movimientos y jornadas usan fechas operativas. Las valorizaciones filtran por intersección de su período. Los indicadores se calculan sobre el conjunto filtrado. |
| CA-06 | La API pagina y ordena de forma estable. Los materiales se agrupan por material y unidad y el avance sin metrado o precio registrado se muestra como dato ausente. |
| CA-07 | Las exportaciones reproducen columnas, filas y totales del filtro. Incluyen obra, período, fecha y usuario. PDF incluye numeración. El límite de exportación es explícito y una exportación demasiado grande solicita filtros adicionales. |
| CA-08 | El detalle de valorización se obtiene del expediente guardado y conserva partidas, precios y cantidades contractuales. El acceso directo comprueba la misma matriz que el catálogo. |

| Capa | Plan |
|---|---|
| Dominio | Modelar categorías, filtros, columnas, paginación e indicadores. |
| Aplicación | Aplicar el alcance de cada perfil y coordinar tabla, detalle y exportaciones. |
| Infraestructura | Consultar proyecciones SQL de solo lectura, aplicar filtros y límites y reutilizar los datos contractuales. |
| Presentación | Crear el centro, gráficos, documentos PDF/Excel/CSV y contrato OpenAPI. |

- [x] Implementar las consultas y su autorización.
- [x] Conectar la interfaz, gráficos y exportaciones.
- [x] Verificar filtros, totales y permisos con datos de prueba en H2.
- [x] Verificar en H2 la paginación y el límite de exportación con 5001 obras.
- [x] Repetir la verificación del centro en MySQL aislado y contrastar Finanzas con Reportes después de una revisión presupuestaria.
- [ ] Medir el rendimiento con volumen representativo de movimientos y concurrencia de escritura.

### Cierre funcional del centro

| Criterio | Resultado observable |
|---|---|
| CA-09 | Dos obras homónimas conservan avances separados en el gráfico. El consumo de almacén indica la obra de procedencia y se mantiene por material y unidad. |
| CA-10 | El importe contractual sigue la versión elegida para el contrato aunque exista un presupuesto posterior. El costo, la valorización aprobada y el cobro se muestran por separado. El cobro en el reporte financiero se obtiene por fecha de pago y el saldo por los pagos aplicados a los expedientes del período. |
| CA-11 | La impresión abre un documento paginado con la opción de imprimir. Los gráficos y la tabla corresponden a la misma consulta; si se cambian filtros durante la carga, solo se presenta la última respuesta. |
| CA-12 | Swagger documenta el catálogo, la consulta, los documentos y el detalle. Las pruebas verifican las rutas con sesiones autorizadas y sin acceso al reporte solicitado. |

- [x] Dominio y aplicación. Conservar la matriz de RF14 y usar la ficha contractual de la última versión con partidas. Los costos se consultan por fecha operativa, las valorizaciones por solapamiento de período y los pagos recibidos por fecha de cobro. El saldo usa los pagos registrados que corresponden a los expedientes seleccionados.
- [x] Infraestructura. Corregir el cruce de versiones, los agrupamientos y los totales. El stock mostrado corresponde al inventario general y el consumo a cada material y obra. El reporte no suma cantidades entre materiales.
- [x] Presentación. Completar los estados de carga, la portada, los documentos y el [contrato OpenAPI](../../src/main/resources/static/openapi.yaml). Excel descarga SpreadsheetML y la impresión abre el PDF en el visor.
- [x] Verificar consultas, filtros, paginación y documentos con H2 y navegador.

### Trazabilidad y verificación

| Capa | Código |
|---|---|
| Dominio | [Tipos, filtros y resultado](../../src/main/java/com/constructora/modulos/reportes/dominio/CentroReportes.java) |
| Aplicación | [Autorización de categorías y alcances](../../src/main/java/com/constructora/modulos/reportes/aplicacion/ConsultarCentroReportes.java) |
| Infraestructura | [Proyecciones JDBC](../../src/main/java/com/constructora/modulos/reportes/infraestructura/CentroReportesJdbc.java) |
| Presentación | [API REST](../../src/main/java/com/constructora/modulos/reportes/presentacion/CentroReportesController.java), [generador de documentos](../../src/main/java/com/constructora/modulos/reportes/presentacion/DocumentoCentroReporte.java) e [interfaz](../../src/main/resources/static/reportes.js) |

- `mvn -o -f sprint-2/pom.xml package`, con JDK 22, caché local de Maven y H2 en memoria. 12 pruebas aprobadas. Las [pruebas JDBC del centro](../../src/test/java/com/constructora/modulos/reportes/infraestructura/CentroReportesJdbcTest.java) cubren las siete categorías, obras homónimas, consumo, filtros, separación de presupuesto, valorización, cobro y saldo, y la paginación y el límite de exportación en un catálogo de 5001 obras.
- `node sprint-2/pruebas/e2e/reportes.cjs`, con Edge y una instancia separada de H2 en memoria. El [flujo de reportes](../../pruebas/e2e/reportes.cjs) verificó el catálogo, las restricciones HTTP de Administrador y Proyectos, los filtros válidos e inválidos, el resultado vacío, la descarga CSV desde la interfaz, la correspondencia de la fila con CSV y la respuesta PDF y Excel desde la API.
- La candidata pasó el E2E y la conciliación financiera con MySQL 8.0.46 aislado. [Evidencia de cierre](./cierre-sprint-2.md#evidencia-de-la-candidata-2026-11-29)
- Pendiente verificar la impresión física y el rendimiento con datos representativos. Los expedientes vigentes registran partidas e importes del período. Los conceptos contractuales adicionales requieren que se incorporen al modelo de expedientes antes de mostrarlos en el centro.
