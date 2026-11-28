# Documento de diseño de software de ConstructoraSys

ConstructoraSys reúne la gestión de obras, recursos y finanzas de una empresa constructora en una aplicación web. La versión integrada implementa los ocho módulos según los requisitos del Sprint 1 y añade el flujo de valorización de obra. [Alcance y verificación por módulo](../sprint-2/docs/sdd/alcance-proyecto.md)

## Alcance y módulos

| Módulo | Responsabilidad | Requisitos | Funcionalidad implementada |
|---|---|---|---|
| Proyectos | Gestionar obras y consultar su estado y avance. | RF01–RF02 | Alta, listado, detalle, modificación y seguimiento. |
| Actividades | Registrar actividades y su avance por obra. | RF03–RF04 | Registro y consulta por obra, actualización de avance y promedio por obra. |
| Materiales y almacén | Registrar materiales y movimientos y consultar existencias. | RF05–RF07 | Catálogo, stock, historial, entradas y salidas vinculadas a obras. |
| Personal | Gestionar trabajadores y sus asignaciones. | RF08–RF09 | Ficha con DNI y asignación por obra o actividad. |
| Maquinaria | Gestionar equipos, su estado y sus asignaciones. | RF10–RF11 | Catálogo y asignación vigente con cuatro estados. |
| Finanzas | Gestionar presupuestos, gastos y valorizaciones. | RF12–RF13 y adenda | Historial inmutable de presupuestos, gastos y cálculo, guardado y consulta de valorizaciones. |
| Reportes | Consultar y generar reportes con permisos por rol. | RF14–RF15 | Panel de gerencia y cinco reportes con exportación CSV. |
| Usuarios y roles | Administrar usuarios y sus roles de acceso. | RF16 | Inicio y cierre de sesión, registro y desactivación de cuentas y cambio de rol. |

Los actores principales son la gerencia, los responsables de proyectos, almacén, personal y finanzas, y el administrador del sistema. La documentación del Sprint 1 describe sus responsabilidades, las historias de usuario y la matriz de acceso a reportes. [Actores](./sprint-1/docs/01-analisis-de-sistema/01-actores.md) · [Requisitos y matriz de permisos](./sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md)

## Arquitectura y dependencias

El sistema adopta un monolito modular para desplegar la aplicación como una unidad y mantener límites por responsabilidad de negocio. La organización interna sigue Clean Architecture. Presentación recibe solicitudes HTTP y entrega resultados. Aplicación coordina los casos de uso y declara puertos. Dominio aplica las reglas e invariantes. Infraestructura implementa los adaptadores de persistencia y los mecanismos técnicos. Las dependencias de código apuntan hacia los casos de uso y el dominio. Los módulos colaboran mediante identificadores y contratos explícitos. [Decisiones arquitectónicas](./sprint-1/docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md) · [Componentes](./sprint-1/docs/02-arquitectura-software/componentes-arquitectonicos.md) · [Modelo C4](./sprint-1/docs/04-modelo-c4/README.md)

Proyectos proporciona la identidad de la obra. Actividades registra su avance en el diseño general. Almacén, Personal y Maquinaria gestionan sus recursos y asignaciones. Finanzas relaciona la información económica con la obra. Reportes consulta información de los módulos bajo la matriz de permisos. El panel general presenta información resumida.

## Flujos y datos

### Seguimiento de obra y control de recursos

El responsable de proyectos registra la obra y sus actividades. Cada actualización de avance queda asociada a la actividad y, por medio de ella, a la obra. Las asignaciones de trabajadores y maquinaria se vinculan a la obra según la operación. En una salida de almacén, el caso de uso valida el material, la cantidad, la obra y el stock. La persistencia del movimiento y la actualización de existencias forman una transacción. [Diseño interno](./sprint-1/docs/03-diseno-de-software/README.md) · [Componentes](./sprint-1/docs/02-arquitectura-software/componentes-arquitectonicos.md)

### Presupuestos y reportes

Finanzas conserva el historial de presupuestos por obra. Cada cambio crea una versión inmutable con número consecutivo, importe, fecha, usuario y motivo. Cada obra tiene como máximo una versión vigente. Los gastos también se asocian a la obra. El servidor aplica la matriz de acceso al consultar o generar reportes. [Requisitos y matriz de permisos](./sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md)

### Valorización de obra

1. El usuario registra o selecciona una obra del catálogo de Proyectos.
2. Ingresa el período y las partidas con metrado ejecutado y precio unitario. Finanzas calcula el importe de cada partida y suma los resultados. El ejemplo de dos partidas produce S/ 570.00 mediante `10 × 25 + 4 × 80`.
3. Al guardar, el caso de uso comprueba que la obra exista, aplica la regla y persiste el detalle con un número de valorización.
4. La consulta por número recupera la obra asociada por su identificador, el período y el desglose guardados. La caché local conserva hasta 256 consultas exitosas por proceso.

La aplicación usa Spring Boot, Spring Security, adaptadores JDBC y H2 en local. También incluye un perfil MySQL. El registro de valorización guarda su detalle con un identificador. Solo el rol Finanzas puede calcular, guardar y consultar. El origen de las partidas y la política de correcciones quedan para próximas iteraciones. [Permisos de valorización](../sprint-2/docs/sdd/permisos-valorizacion.md) · [Vistas C4 de la primera versión](./sprint-1/valorizacion/diseno-c4-valorizacion.md) · [Contrato OpenAPI](../sprint-2/src/main/resources/static/openapi.yaml)

| Operación del prototipo | API |
|---|---|
| Registrar y listar obras | `POST /api/proyectos` y `GET /api/proyectos` |
| Calcular antes de guardar | `POST /api/valorizaciones/calculo` |
| Guardar el detalle calculado | `POST /api/valorizaciones` |
| Consultar una valorización por número | `GET /api/valorizaciones/{id}` |

## Calidad y validación

La ficha de Proyectos se guarda mediante el adaptador JDBC en tablas anexas enlazadas al identificador de obra. El detalle conserva el avance derivado de las actividades. RF17 registra solicitudes y decisiones de Gerencia en una tabla propia. Una aprobación retira la obra del catálogo operativo. Las mutaciones vinculadas comprueban su vigencia bajo el mismo bloqueo de proyecto que la resolución. [Diseño y alcance de Proyectos](../sprint-2/docs/sdd/gestion-profesional-proyectos.md)

La validación integrada cubre los ocho módulos en H2 y MySQL y comprueba flujos válidos, restricciones de rol, concurrencia y conservación de datos. Los resultados de carga del flujo anterior se conservan como evidencia histórica. El rendimiento del sistema completo en un entorno de entrega y la ejecución remota de GitHub Actions quedan pendientes. [Validación integrada](../sprint-2/docs/sdd/alcance-proyecto.md#verificación) · [Plan y resultados históricos](./sprint-1/valorizacion/plan-validacion.md)
