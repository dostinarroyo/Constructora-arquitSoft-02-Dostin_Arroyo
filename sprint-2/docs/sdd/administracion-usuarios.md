# Administración de usuarios y roles

## Retiro del rol Revisión

**Estado** Implementado y verificado con H2. Gerencia conserva la aprobación y asume la devolución con observaciones.

El catálogo de roles volverá a coincidir con los seis actores operativos del [Sprint 1](../../../sprint-1/docs/01-analisis-de-sistema/01-actores.md). El retiro de Revisión preservará las cuentas históricas y su auditoría. Una cuenta que tenía este rol quedará inactiva hasta que Administración le asigne un rol vigente y la reactive expresamente.

| Criterio | Verificación |
|---|---|
| UR-01 | El catálogo y la interfaz ofrecen seis roles. La API rechaza altas o cambios hacia Revisión. |
| UR-02 | Las cuentas históricas conservan identidad y eventos. Una sesión con el rol retirado deja de autorizar solicitudes. |
| UR-03 | Gerencia puede devolver expedientes pendientes con observaciones. Los demás roles reciben 403 y Finanzas conserva la subsanación. |

- Dominio y aplicación. Distinguir los roles vigentes del valor histórico y validar la asignación de perfiles.
- Infraestructura. Desactivar cuentas del rol retirado de forma idempotente y actualizar las reglas de acceso.
- Presentación. Ajustar la matriz de permisos, la interfaz y OpenAPI.
- Pruebas. Verificar bloqueo de acceso anterior, conservación de datos y reasignación explícita. Actualizar el recorrido de valorización según la decisión aprobada.

Maven aprobó 15 pruebas JUnit. La [prueba de retiro](../../pruebas/junit/com/constructora/modulos/usuariosyroles/infraestructura/RetiroRevisionTest.java) comprobó que la migración se puede repetir y que conserva la cuenta y su auditoría. En H2 en memoria pasaron 36 pruebas Jest y los ocho recorridos de navegador. Pendiente ejecutar esta migración en MySQL.

## Administración de usuarios y accesos

Amplía el requisito de gestión de usuarios del [Sprint 1](../../../sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) y conserva la matriz RF14. Los datos de contacto, el último acceso y la auditoría son exclusivos de Administración.

| Criterio | Verificación |
|---|---|
| UA-01 | Indicadores globales, búsqueda, filtros y paginación reflejan las cuentas persistidas. Los perfiles anteriores conservan campos ausentes hasta ser completados. |
| UA-02 | Alta, edición y restablecimiento se validan en el servidor. El administrador protegido conserva rol y estado. Los cambios de rol, estado o clave invalidan sesiones previas. |
| UA-03 | La matriz describe las reglas vigentes de consulta, registro, edición y autorización. Se conserva el conjunto de roles existente. |
| UA-04 | El historial registra actor, fecha, módulo, acción, referencia y resultado de las operaciones seleccionadas desde la puesta en marcha. Se excluyen cuerpos, credenciales y datos de contacto. |

### Plan y tareas

- Dominio. Usar los roles actuales y modelar el perfil y los eventos.
- Aplicación. Validar perfiles y reutilizar el hash y la revisión de sesión.
- Infraestructura. Agregar persistencia compatible con H2 y MySQL, registrar acceso correcto y auditar operaciones seleccionadas.
- Presentación. Incorporar tres pestañas, formularios, permisos y documentación Swagger.
- Pruebas. Verificar la migración, altas, filtros, suspensión, restablecimiento, auditoría y permisos con cuentas de administración y operación.

### Verificación de la ampliación

- `mvn -o -f sprint-2/pom.xml test` con JDK 22 y H2. 12 pruebas aprobadas.
- `node pruebas/e2e/usuarios.cjs` con Edge y H2 en memoria. Se verificaron alta desde el formulario, búsqueda por usuario y correo, indicadores, rechazo de duplicados, cambio de rol, restablecimiento, suspensión e invalidación de sesiones. Se verificó el acceso de Revisión al listado básico, el rechazo de rutas administrativas desde cuentas restringidas y el registro de altas, cambios y operaciones de Proyectos sin claves.
- `node pruebas/e2e/reportes.cjs` pasó en la misma instancia, como comprobación de regresión.
- El recorrido de la ampliación pasó en la candidata con MySQL 8.0.46 aislado. La auditoría comienza con esta versión y se limita a operaciones procesadas por la aplicación en los módulos instrumentados. [Evidencia de cierre](./cierre-sprint-2.md#evidencia-de-la-candidata-2026-11-29)

[Interfaz](../../interfaz/scripts/usuarios.js) · [OpenAPI](../../interfaz/api/openapi.yaml) · [Prueba de Administración](../../pruebas/e2e/usuarios.cjs)

## Alcance anterior

El acceso de Revisión descrito en el alcance anterior corresponde a la versión previa al retiro del rol.

**Estado** Implementado y verificado con H2 y MySQL.

[Presentación](../../modulos/com/constructora/modulos/usuariosyroles/presentacion/) · [Aplicación](../../modulos/com/constructora/modulos/usuariosyroles/aplicacion/) · [Dominio](../../modulos/com/constructora/modulos/usuariosyroles/dominio/) · [Infraestructura](../../modulos/com/constructora/modulos/usuariosyroles/infraestructura/) · [Pruebas](../../pruebas/jest/inicio-sesion.test.js)

## Especificación

El administrador consulta cuentas y crea cuentas activas con un rol operativo. Puede cambiar el rol o desactivar una cuenta operativa. La cuenta inicial de administración se configura por entorno y conserva el acceso de recuperación. Los nuevos permisos se comprueban en la sesión siguiente. La desactivación y los cambios de rol invalidan el acceso de las sesiones anteriores en la siguiente petición.

[RF16 y HU01](../../../sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Inicio de sesión](./inicio-sesion.md)

## Criterios de aceptación

| ID | Resultado esperado |
|---|---|
| CA-01 | Un administrador puede listar y crear cuentas sin recibir sus contraseñas ni hashes en la respuesta. |
| CA-02 | Una cuenta operativa recibe 403 en las operaciones administrativas. |
| CA-03 | Un nombre duplicado devuelve 409. Una cuenta no puede asignar roles a sí misma mediante la API. |
| CA-04 | Si una cuenta se desactiva o cambia de rol, la sesión anterior pierde acceso. |
| CA-05 | El rol Revisión abre los ocho módulos en una sesión y consulta sus datos. La API conserva los permisos de escritura de los roles operativos y el DNI solo se expone al rol Personal. |

## Plan y tareas por capa

| Capa | Tarea prevista |
|---|---|
| Presentación | Crear pantalla y endpoints administrativos y manejar estados de error. |
| Aplicación | Validar datos, crear la cuenta y actualizar su estado y rol. |
| Dominio | Representar cuentas y los roles acordados. |
| Infraestructura | Persistir con restricción de nombre único y hash de contraseña en H2 y MySQL. |

- [x] Implementar y enlazar los flujos de alta, listado y actualización.
- [x] Verificar con pruebas de API y sesiones por rol.
- [x] Añadir el rol Revisión y verificar el menú, consultas y rechazo de escrituras. Presentación muestra controles de consulta, Aplicación habilita los reportes consolidados, Dominio representa el rol e Infraestructura autoriza las rutas GET de revisión y persiste la cuenta con el esquema existente.

Con H2 local se creó una cuenta Revisión desde Administración. La API confirmó consultas en los ocho módulos, DNI ausente y respuesta 403 en escrituras de prueba. En Edge se abrieron los ocho destinos desde la misma sesión y se comprobó el listado de cuentas sin formulario de alta. Maven empaquetó el JAR y pasaron cuatro pruebas JUnit. La verificación del nuevo rol se realizó en H2.
