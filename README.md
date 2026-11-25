# ConstructoraSys

Sistema de gestión para una empresa constructora. El repositorio reúne la
documentación del primer sprint de Arquitectura de Software y la primera
implementación del módulo de Proyectos.

## Documentación

- [Análisis del sistema](./docs/01-analisis-de-sistema/README.md)
- [Arquitectura de software](./docs/02-arquitectura-software/README.md)
- [Diseño de software](./docs/03-diseno-de-software/README.md)
- [Modelo C4](./docs/04-modelo-c4/README.md)
- [Diagramas e imágenes](./img/README.md)

## Alcance y estado

La solución documentada es una propuesta de arquitectura para centralizar la
gestión de proyectos, actividades, almacén, personal, maquinaria, finanzas,
reportes y usuarios. Las metas cuantitativas y tecnologías identificadas como
propuestas deben validarse con los responsables antes de considerarse
compromisos.

La primera versión implementa el registro y listado de proyectos de obra.
Los demás módulos se describen en la documentación del Sprint 1.

## Presentación

La exposición y sus diapositivas son un entregable separado; este repositorio
contiene la documentación, no una presentación.


## Ejecutar el módulo de Proyectos

Requisitos: JDK 21, Maven 3.9 y MySQL 8.

1. Crea una base de datos en tu servidor MySQL.

   ```sql
   CREATE DATABASE constructorasys CHARACTER SET utf8mb4;
   ```

2. Configura `DB_USER` y `DB_PASSWORD` con un usuario de MySQL que tenga
   permisos para crear tablas, leer e insertar en esa base. Usa `DB_URL`
   si tu servidor utiliza otro host, puerto o nombre de base de datos.
   Ejemplo en PowerShell:

   ```powershell
   $env:DB_USER = "tu_usuario"
   $env:DB_PASSWORD = "tu_contraseña"
   mvn spring-boot:run
   ```

3. Abre [Proyectos](http://127.0.0.1:8080/proyectos). Registra una obra
   y comprueba que aparece en el listado con estado **Planificado**.
   Spring crea la tabla al iniciar si aún no existe.

Esta versión escucha en la interfaz local y está destinada a pruebas de
desarrollo. El inicio de sesión y los permisos por rol están previstos
para el módulo de Usuarios y roles.

Ejecuta `mvn test` para verificar el registro, la validación y el listado
con una base H2 de pruebas.
