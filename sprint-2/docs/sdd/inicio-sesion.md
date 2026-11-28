# Inicio y cierre de sesión

**Estado** Implementado y verificado con H2 y MySQL.

[Presentación](../../src/main/java/com/constructora/modulos/usuariosyroles/presentacion/) · [Aplicación](../../src/main/java/com/constructora/modulos/usuariosyroles/aplicacion/) · [Dominio](../../src/main/java/com/constructora/modulos/usuariosyroles/dominio/) · [Infraestructura](../../src/main/java/com/constructora/modulos/usuariosyroles/infraestructura/) · [Pruebas](../../pruebas/jest/inicio-sesion.test.js)

## Especificación

Un usuario activo accede con su cuenta individual. El servidor verifica la contraseña, establece una sesión y controla los permisos de la cuenta. El cierre de sesión invalida el acceso. El arranque local permitirá aprovisionar una cuenta inicial de administrador mediante configuración. La administración de cuentas y roles se especificará como parte de RF16.

Al integrar valorización con las sesiones, solo el rol Finanzas podrá calcular, guardar y consultar. Una cuenta de administración no recibe esos permisos por administrar usuarios.

[RF16 y política de acceso](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Permisos de valorización](./permisos-valorizacion.md)

## Criterios de aceptación

| ID | Acción | Resultado esperado |
|---|---|---|
| CA-01 | Usar una cuenta activa y contraseña válida. | El servidor establece la sesión y abre la aplicación. |
| CA-02 | Usar credenciales incorrectas o una cuenta inactiva. | El formulario rechaza el acceso con un mensaje genérico. |
| CA-03 | Acceder sin sesión a una página o API protegida. | La página redirige al formulario y la API responde 401. |
| CA-04 | Invocar una operación autenticada sin el rol requerido. | La API devuelve 403. Solo Finanzas accede a las tres operaciones de valorización. |
| CA-05 | Cerrar sesión y reutilizar la sesión anterior. | El servidor exige autenticarse otra vez. |
| CA-06 | Enviar una operación de escritura con sesión de navegador y sin prueba válida contra CSRF. | El servidor rechaza el cambio. |
| CA-07 | Abrir la pantalla de acceso en escritorio y a 390 px. | En escritorio se ve una composición 60/40 sin desplazamiento en una ventana de 1440 × 900. En móvil el formulario aparece primero. La imagen, la tipografía y los iconos cargan localmente antes de iniciar sesión. |
| CA-08 | Mostrar y ocultar la contraseña, enviar el formulario y volver atrás. | El control alterna la visibilidad sin modificar el valor. El envío indica progreso y evita duplicados. Al volver, el formulario se habilita si cuenta con un token CSRF. |

## Plan por capas

| Capa | Trabajo previsto |
|---|---|
| Presentación | Formulario, cierre de sesión y tratamiento de respuestas 401 y 403. Integración con la pantalla de valorización. |
| Aplicación | Consultar cuentas y roles mediante un puerto y definir los permisos por operación. |
| Dominio | Representar la identidad de la cuenta, estado y roles del Sprint 1. |
| Infraestructura | Persistir cuentas y hashes en H2 y MySQL, configurar sesiones y protección CSRF, y aprovisionar el administrador inicial desde el entorno. |

## Tareas técnicas

- [x] Modelar cuentas y roles y crear esquemas compatibles con H2 y MySQL.
- [x] Implementar el repositorio y aprovisionar la cuenta inicial con una contraseña almacenada como hash.
- [x] Configurar autenticación, cierre de sesión, autorización y CSRF.
- [x] Integrar formulario y valorización. Actualizar OpenAPI, pruebas y comandos de arranque afectados.
- [x] Verificar CA-01 a CA-06 y enlazar el código y las evidencias.
- [ ] Rediseñar el formulario y verificar en navegador la distribución, los estados de carga, la visibilidad de contraseña y el acceso. Infraestructura permite únicamente los recursos públicos concretos del formulario. Aplicación y Dominio conservan la autenticación y el modelo de cuentas.

## Verificación

La suite de sesión comprueba redirección, acceso, rechazo de credenciales, protección CSRF y cierre de sesión. El conjunto también cubre la invalidación por cambio de rol y el acceso exclusivo de Finanzas.
