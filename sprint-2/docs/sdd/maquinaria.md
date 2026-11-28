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
