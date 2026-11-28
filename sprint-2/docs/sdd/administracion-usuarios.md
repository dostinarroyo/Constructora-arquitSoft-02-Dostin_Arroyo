# Administración de usuarios y roles

**Estado** Implementado y verificado con H2 y MySQL.

[Presentación](../../src/main/java/com/constructora/modulos/usuariosyroles/presentacion/) · [Aplicación](../../src/main/java/com/constructora/modulos/usuariosyroles/aplicacion/) · [Dominio](../../src/main/java/com/constructora/modulos/usuariosyroles/dominio/) · [Infraestructura](../../src/main/java/com/constructora/modulos/usuariosyroles/infraestructura/) · [Pruebas](../../pruebas/jest/inicio-sesion.test.js)

## Especificación

El administrador consulta cuentas y crea cuentas activas con un rol operativo. Puede cambiar el rol o desactivar una cuenta operativa. La cuenta inicial de administración se configura por entorno y conserva el acceso de recuperación. Los nuevos permisos se comprueban en la sesión siguiente. La desactivación y los cambios de rol invalidan el acceso de las sesiones anteriores en la siguiente petición.

[RF16 y HU01](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Inicio de sesión](./inicio-sesion.md)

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
