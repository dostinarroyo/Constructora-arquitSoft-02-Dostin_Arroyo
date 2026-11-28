# Catálogo de obras

**Estado** Implementado. Especificación retrospectiva.

## Especificación

El usuario puede dar de alta una obra por nombre y seleccionarla del catálogo al preparar una valorización. El alta y el listado cubren parte de [RF01](../../../docs/sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md). La modificación y el seguimiento de avance quedan fuera del flujo actual.

## Criterios de aceptación

| ID | Condición y acción | Resultado | Cobertura existente |
|---|---|---|---|
| CA-01 | Enviar un nombre válido a `POST /api/proyectos`. | Devuelve 201 con el identificador y el nombre. La obra aparece en `GET /api/proyectos`. | Prueba de guardado y consulta de valorización. |
| CA-02 | Enviar un nombre nulo, en blanco o que supere 200 caracteres tras quitar espacios de los extremos. | El alta devuelve 400. | Comportamiento del caso de uso y controlador. Pendiente de prueba específica. |

[Suite de integración Jest](../../pruebas/jest/valorizacion.test.js)

## Plan y tareas reconstruidos

| Capa | Tarea realizada | Código |
|---|---|---|
| Presentación | Exponer el alta y el listado y enlazar el catálogo con el formulario. | [ProyectoController](../../src/main/java/com/constructora/modulos/proyectos/presentacion/ProyectoController.java) · [Interfaz](../../src/main/resources/static/valorizacion.js) |
| Aplicación | Validar y normalizar el nombre y delegar el almacenamiento mediante un puerto. | [GestionarProyectos](../../src/main/java/com/constructora/modulos/proyectos/aplicacion/caso/GestionarProyectos.java) · [RepositorioProyectos](../../src/main/java/com/constructora/modulos/proyectos/aplicacion/puerto/salida/RepositorioProyectos.java) |
| Dominio | Representar una obra con identificador y nombre. | [Proyecto](../../src/main/java/com/constructora/modulos/proyectos/dominio/Proyecto.java) |
| Infraestructura | Insertar y listar proyectos mediante JDBC. | [RepositorioProyectosJdbc](../../src/main/java/com/constructora/modulos/proyectos/infraestructura/persistencia/RepositorioProyectosJdbc.java) |
