# Arquitectura y C4 · Valorización de obra

El flujo se incorpora al monolito modular con Clean Architecture. Los
paquetes siguen la estructura del diseño interno y Finanzas coordina el
cálculo. Las vistas describen el diseño previsto para el Sprint 2.

## C4 de alto nivel

| Nivel | Vista del Sprint 2 |
|---|---|
| 1 · Contexto | Los usuarios internos autorizados registran ejecución, calculan valorizaciones y consultan resultados en ConstructoraSys. La asignación de estas operaciones a roles queda pendiente. |
| 2 · Contenedores | El navegador usa la aplicación de gestión mediante la interfaz web y la API REST previstas. La aplicación persiste mediante adaptadores en la base relacional central. Java, Spring Boot, Spring Security, MySQL y las tecnologías web documentadas siguen siendo las opciones previstas. |
| 3 · Componentes | Finanzas consulta Proyectos y Actividades por contratos explícitos. Reportes obtiene el detalle y los totales mediante consultas autorizadas. Seguridad aplica las políticas de Usuarios y roles en el servidor. |

## C4 nivel 4 · Colaboración del cálculo

```mermaid
sequenceDiagram
    actor Usuario as Usuario autorizado
    participant Web as Presentación
    participant Caso as Aplicación de Finanzas
    participant Datos as Puertos de Aplicación
    participant Dominio as Dominio de Finanzas
    participant Adaptador as Infraestructura
    Usuario->>Web: Enviar obra, período y partidas
    Web->>Caso: Delegar cálculo o guardado
    Caso->>Dominio: Calcular metrados por precios unitarios
    Dominio-->>Caso: Entregar importe y detalle o rechazo
    opt Guardar el resultado
        Caso->>Datos: Verificar que la obra exista
        Datos->>Adaptador: Consultar catálogo de proyectos
        Adaptador-->>Caso: Confirmar existencia o rechazar
        Caso->>Datos: Guardar la valorización
        Datos->>Adaptador: Insertar el desglose
        Adaptador-->>Caso: Devolver número de registro
    end
    Caso-->>Web: Devolver resultado o error explícito
    Web-->>Usuario: Mostrar el resultado
```

El diagrama muestra el flujo implementado en la primera versión local. El
guardado conserva cada cálculo como un registro numerado. La consulta por
número atraviesa el puerto de persistencia. El adaptador usa una caché local
acotada para las lecturas exitosas y consulta la base cuando el registro
no está en caché. La política de correcciones y la autorización por rol
siguen pendientes.

| Orden | Capa | Responsabilidad |
|---|---|---|
| 1 | Dominio | Representar los conceptos y aplicar las reglas de valorización. |
| 2 | Aplicación | Coordinar casos de uso y declarar los puertos de consulta y persistencia. |
| 3 | Infraestructura | Implementar los puertos, la seguridad técnica y el ensamblado. |
| 4 | Presentación | Traducir solicitudes y resultados web, y delegar en Aplicación. |

Aplicación depende de Dominio. Presentación depende de Aplicación.
Infraestructura implementa los puertos declarados en Aplicación. Los
adaptadores traducen operaciones técnicas y el Dominio conserva las reglas.

- [Modelo C4 del Sprint 1](../docs/04-modelo-c4/README.md)
- [Diseño interno y paquetes Java](../docs/03-diseno-de-software/diseño-interno/diseño-interno-de-modulos.md)
- [SDD](./sdd-valorizacion.md)
