# Specification Driven Development de ConstructoraSys

Cada cambio funcional parte de una especificación verificable. El [Documento de Diseño de Software](../../../sprint-1/sdd-constructora-sys.md) describe la arquitectura general. El [Sprint 1](../../../sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) aporta los requisitos de origen y la [adenda](../../../sprint-1/valorizacion/adenda-sprint-1.md) vincula la valorización con ese alcance.

## Flujo de trabajo

1. Antes de implementar, crea una especificación con la [plantilla](./plantilla.md). Vincula los requisitos de origen y registra las decisiones de negocio que falten.
2. Define criterios de aceptación observables, el plan por capas y las tareas técnicas. Si una decisión pendiente afecta a un criterio, registra qué definición se necesita para cerrar ese criterio.
3. Durante el desarrollo, actualiza las tareas y enlaza las rutas reales del código y las pruebas. Si cambia el comportamiento acordado, actualiza sus criterios antes de implementar el cambio.
4. Registra la verificación con el comando, el entorno y el resultado observado. Identifica qué quedó por verificar. Una prueba existente aporta trazabilidad aunque todavía no se haya ejecutado para el cambio.
5. Al cerrar el proyecto, revisa este índice y compara las especificaciones con la API, la interfaz, la persistencia, el código y las pruebas finales. Consolida duplicados, corrige enlaces, marca los pendientes y conserva la referencia a la documentación del Sprint 1.

## Especificaciones retrospectivas del Sprint 2

| Especificación | Requisitos de origen | Cobertura |
|---|---|---|
| [Catálogo de obras](./catalogo-obras.md) | RF01 parcial | Alta y listado para seleccionar una obra. |
| [Cálculo de valorización](./calculo-valorizacion.md) | Adenda de valorización. Relación con RF12 y RF13 por contexto financiero. | Desglose y total del período. |
| [Guardado y consulta de valorizaciones](./guardado-consulta-valorizaciones.md) | Adenda de valorización y RF01 por la referencia a obra. | Persistencia, consulta por número y caché de lectura. |

Cada retrospectiva describe el comportamiento observado en el código y señala qué criterios cubren las pruebas existentes. Los resultados históricos están en el [plan de validación](../../../sprint-1/valorizacion/plan-validacion.md).

## Especificaciones de nuevas funcionalidades

- [Alcance completo y orden de implementación](./alcance-proyecto.md).
- [Evolución ERP, diagnóstico y entregas](./evolucion-erp.md).
- [Inicio y cierre de sesión](./inicio-sesion.md).
- [Administración de usuarios y roles](./administracion-usuarios.md).
- [Acceso de Ingeniería](./acceso-ingenieria.md).
- [Gestión de proyectos y actividades](./proyectos-actividades.md).
- [Gestión profesional de proyectos](./gestion-profesional-proyectos.md).
- [Materiales y almacén](./materiales-almacen.md).
- [Personal y asignaciones](./personal.md).
- [Maquinaria y equipos](./maquinaria.md).
- [Presupuestos y gastos](./presupuestos-gastos.md).
- [Reportes y panel](./reportes-panel.md).
- [Menú de módulos](./menu-modulos.md).

- [Permisos de valorización](./permisos-valorizacion.md). Solo Finanzas gestiona el flujo de valorización.

## Entrega del Sprint 2

- [Evidencia de pruebas en GitHub Actions](./pruebas-github-actions.md).

- [Guion de demostración y estado de cierre](./cierre-sprint-2.md).

## Entrega del Sprint 3

- [Despliegue en Railway y evidencia para la defensa](./despliegue-sprint-3.md).
- [Obras y cuentas de demostración de valorizaciones](./demo-valorizacion.md).
