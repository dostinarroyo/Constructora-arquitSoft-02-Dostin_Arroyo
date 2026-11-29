# Maquinaria y equipos

**Estado** Implementado y verificado con H2 y MySQL.

[Presentación](../../src/main/java/com/constructora/modulos/maquinaria/presentacion/) · [Aplicación](../../src/main/java/com/constructora/modulos/maquinaria/aplicacion/) · [Dominio](../../src/main/java/com/constructora/modulos/maquinaria/dominio/) · [Infraestructura](../../src/main/java/com/constructora/modulos/maquinaria/infraestructura/) · [Pruebas](../../pruebas/jest/modulos-integrados.test.js)

[RF10–RF11](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md)

Proyectos registra, consulta y modifica los equipos por nombre, estado y asignación vigente. Los estados confirmados son Disponible, Asignada, En mantenimiento y Fuera de servicio. El estado Asignada requiere una obra registrada. Los otros estados dejan el equipo sin asignación vigente. La consulta muestra estado y obra, cuando corresponda.

## Criterios de aceptación

| ID | Resultado esperado |
|---|---|
| CA-01 | Proyectos registra un equipo, consulta su detalle y cambia sus datos descriptivos. |
| CA-02 | Proyectos cambia el estado y asigna un equipo a una obra existente. La consulta devuelve ese estado y asignación. |
| CA-03 | Una obra inexistente impide el cambio y deja los datos intactos. Un rol sin permiso recibe 403. |

## Plan y tareas

| Capa | Tarea |
|---|---|
| Presentación | Catálogo y formulario de estado y asignación. |
| Aplicación | Coordinar el catálogo y comprobar la referencia a Proyectos. |
| Dominio | Modelar equipo, estado y asignación vigente. |
| Infraestructura | Persistir los equipos y su referencia a la obra. |

- [x] Definir estados operativos y condiciones de asignación.
- [x] Implementar API y pantalla y comprobar CA-01 a CA-03.

## Ampliación de inventario y operación

RF10 cubre el catálogo y RF11 la asignación por obra. La utilización y el mantenimiento amplían ese alcance. Proyectos conserva la gestión y Revisión conserva la consulta. La baja es lógica y requiere confirmación y motivo. La API conserva el estado `ASIGNADA` y la pantalla lo muestra como «En operación».

| Criterio | Resultado esperado |
|---|---|
| CA-04 | El panel muestra cuatro indicadores del inventario activo, ficha ampliada, búsqueda, filtros y paginación con datos persistidos. |
| CA-05 | Un equipo disponible puede asignarse a una obra operable. Otra asignación o un mantenimiento incompatible se rechazan incluso con solicitudes concurrentes. El cierre libera el equipo y conserva el historial. |
| CA-06 | Durante una asignación se pueden registrar horas positivas y costo en soles. Se valida la jornada y se conserva su vínculo con el equipo y la obra. |
| CA-07 | El mantenimiento preventivo o correctivo bloquea asignaciones hasta su cierre. La baja lógica conserva los registros y bloquea nuevas operaciones. |
| CA-08 | Revisión consulta sin botones de escritura y recibe 403 en mutaciones. Los equipos preexistentes conservan estado y obra; las fechas desconocidas de operaciones heredadas quedan vacías. |

| Capa | Plan |
|---|---|
| Dominio | Validar ficha, capacidad, estados, horas, costos y motivos. |
| Aplicación | Validar obra y coordinar asignaciones, utilización, mantenimiento y bajas. |
| Infraestructura | Agregar tablas de extensión para fichas y bitácora en H2 y MySQL. Bloquear la fila del equipo durante cada transición. |
| Presentación | Implementar inventario, formularios, historial y permisos y actualizar OpenAPI. |

- [x] Implementar y documentar las operaciones y la persistencia. [H2](../../src/main/resources/schema-h2.sql) · [MySQL](../../src/main/resources/schema-mysql.sql) · [OpenAPI](../../src/main/resources/static/openapi.yaml)
- [x] Construir y conectar las cinco vistas de Maquinaria. [HTML](../../src/main/resources/static/index.html) · [CSS](../../src/main/resources/static/estilos.css) · [JavaScript](../../src/main/resources/static/maquinaria.js)
- [x] Verificar operaciones, permisos, concurrencia y conservación de datos.

La ficha ampliada se guarda en `ficha_equipo` y la bitácora en `bitacora_equipo`. La ampliación de esquemas conserva las filas previas de `equipos`. Una apertura heredada representa la asignación o el mantenimiento que estaba vigente, con fecha y responsable desconocidos. Los costos se registran en soles por utilización y el máximo acumulado por equipo y jornada es 24 horas. Los indicadores cuentan equipos vigentes. El filtro «Desactivado» permite recuperar las bajas.

### Verificación

- Jest pasó 10 suites y 33 pruebas en H2 y en MySQL 8.0.46. El caso de Maquinaria incluye edición, conflicto entre asignaciones simultáneas, límites de utilización, mantenimiento preventivo y correctivo, baja y permisos de Revisión. [Integración](../../pruebas/jest/maquinaria.test.js)
- `node pruebas/e2e/maquinaria.cjs` pasó en Edge con H2. Probó alta, asignación, utilización, mantenimiento, historial y baja desde los formularios, además del ancho móvil de 390 px. [Prueba funcional](../../pruebas/e2e/maquinaria.cjs)
- El reinicio de H2 conservó exactamente catálogo, fichas y bitácora. La demo del puerto 18083 conservó sus cuatro equipos y mostró tres operaciones heredadas. En Edge se verificaron las filas de inventario, asignaciones y mantenimientos de esa base.
