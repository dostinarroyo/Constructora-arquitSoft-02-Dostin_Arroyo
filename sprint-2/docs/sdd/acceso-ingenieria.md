# Acceso de Ingeniería

**Estado** Especificado.

## Especificación

La cuenta individual `ingenieria` permite consultar y operar los ocho módulos. Tiene acceso a los datos detallados de Personal, Finanzas y Reportes y puede administrar cuentas operativas. El servidor aprovisiona la cuenta desde `CONSTRUCTORA_CLAVE_INGENIERIA` en el primer arranque en que se configura. La administración web gestiona roles operativos y reserva las cuentas de Ingeniería y Administración.

[RF16 y matriz original](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Administración](./administracion-usuarios.md) · [Inicio de sesión](./inicio-sesion.md)

## Criterios de aceptación

| ID | Resultado esperado |
|---|---|
| CA-01 | Ingeniería inicia sesión una vez y puede abrir los ocho módulos y el panel. |
| CA-02 | La API acepta operaciones de lectura y escritura de Ingeniería en todos los módulos implementados. |
| CA-03 | Los roles actuales conservan sus permisos. La API de usuarios no permite asignar Ingeniería ni modificar su cuenta reservada. |

## Plan por capas y tareas

| Capa | Tarea |
|---|---|
| Presentación | Mostrar todos los enlaces y habilitar los formularios a Ingeniería. |
| Aplicación | Autorizar sus reportes y proteger el rol en la gestión de cuentas. |
| Dominio | Añadir Ingeniería al conjunto de roles. |
| Infraestructura | Aprovisionar desde el entorno, proteger la cuenta reservada y permitir las operaciones en el servidor. |

- [ ] Implementar el rol y la navegación.
- [ ] Verificar permisos y publicar una demo local con la cuenta configurada.
