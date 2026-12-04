# Sprint 3 · Despliegue y evidencia de ConstructoraSys

## Especificación de integración

El entorno de ensayo publica la interfaz y la API de ConstructoraSys por HTTPS. La aplicación usa MySQL para iniciar sesión, registrar obras y persistir valorizaciones. El flujo se vincula con [RF01 y requisitos financieros](../../../sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md), la [adenda de valorización](../../../sprint-1/valorizacion/adenda-sprint-1.md) y los [escenarios de calidad](../../../sprint-1/docs/01-analisis-de-sistema/08-escenarios-atributos-calidad.md).

| Criterio | Verificación |
|---|---|
| D-01 Acceso | El dominio HTTPS carga el formulario y una cuenta de Proyectos abre el panel. |
| D-02 Persistencia | Una obra ficticia se crea desde Proyectos. Finanzas guarda su valorización y vuelve a consultarla por número con el mismo total. |
| D-03 Permisos | Proyectos recibe HTTP 403 al intentar guardar la valorización. |
| D-04 Reproducción | Un integrante puede configurar los dos servicios desde el repositorio y repetir D-01 a D-03. |
| D-05 Integración continua | La matriz H2/MySQL instala Chromium, ejecuta las verificaciones y publica los informes. |

## Arquitectura implementada

El [modelo C4 del Sprint 1](../../../sprint-1/docs/04-modelo-c4/README.md) documenta contexto y componentes. En el entorno de ensayo, la vista de contenedores se concreta en un navegador, un servicio Spring Boot que entrega HTML, CSS, JavaScript y REST desde el mismo JAR, y un servicio MySQL con volumen persistente en Railway. El navegador usa HTTPS y la aplicación usa JDBC por la red privada de Railway.

```mermaid
flowchart LR
    Usuario["Docente o usuario de demostración"] --> Navegador["Navegador web"]
    subgraph Railway["Railway · entorno de ensayo"]
        App["ConstructoraSys · Spring Boot<br/>Interfaz web y API REST"]
        MySQL[("MySQL · volumen persistente")]
        App -->|JDBC · red privada| MySQL
    end
    Navegador -->|HTTPS| App
```

| Capa | Responsabilidad y evidencia |
|---|---|
| Presentación | [Interfaz](../../interfaz/) y [contrato OpenAPI](../../interfaz/api/openapi.yaml). |
| Aplicación | [Casos de uso de Proyectos](../../modulos/com/constructora/modulos/proyectos/aplicacion/). |
| Dominio | [Reglas de valorización](../../modulos/com/constructora/modulos/finanzas/dominio/) y [pruebas Java](../../pruebas/junit/). |
| Infraestructura | [Configuración, esquema](../../base-de-datos/) y [adaptadores de persistencia](../../modulos/com/constructora/modulos/finanzas/infraestructura/persistencia/). |

## Procedimiento de despliegue

1. En Railway, agregar un servicio MySQL con volumen y un servicio conectado a la rama `main` de GitHub. En el servicio Java, fijar `/sprint-2` como directorio raíz. El despliegue observado usó Java 21. Maven empaqueta el JAR con Spring Boot.
2. En el servicio Java, fijar `SERVER_ADDRESS=0.0.0.0`, `SERVER_PORT=8080`, `PORT=8080` y `SPRING_PROFILES_ACTIVE=mysql`. Usar referencias al host privado, puerto, base, usuario y contraseña de MySQL, según se muestra abajo. Configurar claves distintas, privadas y de entre 12 y 72 bytes en `CONSTRUCTORA_CLAVE_PROYECTOS` y `CONSTRUCTORA_CLAVE_FINANZAS` para aprovisionar las cuentas iniciales en una base nueva. Una cuenta existente conserva su clave.
3. En el servicio MySQL reutilizado se redujo el búfer InnoDB de 1 GB a 128 MB. Conservar el volumen al actualizar el servicio. Desplegar ambos servicios y generar un dominio HTTPS en el servicio Java con destino al puerto 8080.
4. Abrir [ConstructoraSys](https://constructora-arquitsoft-02-dostinarroyo-production.up.railway.app/) y ejecutar D-01 a D-03 con datos ficticios. Revisar los registros del despliegue si falla el arranque. Para recuperar una versión del código, redeplegar una revisión conocida y verificar la compatibilidad del esquema antes de usar el mismo volumen.

```dotenv
CONSTRUCTORA_DB_URL=jdbc:mysql://${{MySQL.MYSQLHOST}}:${{MySQL.MYSQLPORT}}/${{MySQL.MYSQLDATABASE}}
CONSTRUCTORA_DB_USUARIO=${{MySQL.MYSQLUSER}}
CONSTRUCTORA_DB_CLAVE=${{MySQL.MYSQLPASSWORD}}
```

## Evidencias para la defensa

- **Railway, 3 de diciembre de 2026.** El dominio respondió HTTP 200 en `/login.html`; el usuario `proyectos` abrió el módulo de Proyectos desde ese dominio. El panel de Railway mostró ambos servicios en línea.
- **Prueba funcional por HTTPS, 3 de diciembre de 2026.** Se verificaron las sesiones de Proyectos y Finanzas. La API devolvió HTTP 401 sin sesión. Proyectos creó la obra sintética n.º 1 con HTTP 201 y recibió HTTP 403 al intentar guardar su valorización. Finanzas guardó la valorización n.º 1 con HTTP 201 y la recuperó con HTTP 200. El contenido recuperado coincidió con el guardado y el total fue S/ 570,00.
- **JUnit local, 3 de diciembre de 2026, revisión `546d204`.** `mvn test` ejecutó 15 pruebas, con 0 fallos, errores u omisiones. Incluye pruebas de dominio, aplicación, arquitectura y persistencia. Los reportes de esta copia quedan en `sprint-2/target/surefire-reports/` y JaCoCo en `sprint-2/target/site/jacoco/index.html`.
- **Jest, Playwright y Newman.** La candidata del Sprint 2 registró 34 Jest, 8 recorridos Playwright y 8 comprobaciones Newman aprobados por motor, con dos pruebas de contrato verificadas aparte. La cobertura histórica de JavaScript fue 0,14 % de líneas. Las pruebas HTTP comprueban el comportamiento de la API y esa cobertura mide el JavaScript instrumentado. [Detalle y entornos](./cierre-sprint-2.md#evidencia-de-la-candidata-2026-11-29).
- **GitHub Actions.** En la [ejecución n.º 6](https://github.com/dostinarroyo/Constructora-arquitSoft-02-Dostin_Arroyo/actions/runs/46360017846), Maven terminó correctamente en H2 y MySQL. Ambos trabajos fallaron al instalar Chromium porque Playwright 1.56.1 no admite Ubuntu 26.04. El paso de Jest, Playwright y Newman se omitió. La tarea técnica para D-05 es fijar Ubuntu 24.04 en el [workflow](../../../.github/workflows/sprint-2.yml) y verificar la matriz en la siguiente ejecución remota.

| Escenario del Sprint 1 | Evidencia y alcance |
|---|---|
| EQ-01 Seguridad | Jest y Newman comprobaron sesión, roles y CSRF en ensayo local. |
| EQ-02 Rendimiento | k6 midió p95 y errores en la carga local con MySQL. |
| EQ-03 Disponibilidad | Se verificaron restauración sintética y persistencia tras reiniciar localmente. Queda por medir recuperación del entorno Railway. |
| EQ-04 Integridad | Jest cubrió límites de saldo y reserva concurrente; Almacén tiene un recorrido E2E. |
| EQ-05 Usabilidad | Playwright recorrió Actividades. Queda por medir el tiempo de registro con usuarios. |
| EQ-06 Mantenibilidad | JUnit verifica dependencias de dominio y aplicación. Queda por medir el esfuerzo de un cambio real. |
| EQ-07 Escalabilidad | La carga integrada local completó 100 VU con 0 % de errores. La corrida a 250 se detuvo por CPU. Los 2 000 VU corresponden al cálculo aislado en memoria; la capacidad del sistema integrado y de Railway a esa carga sigue pendiente. |

### Memoria caché

La [caché LRU](../../modulos/com/constructora/modulos/finanzas/infraestructura/persistencia/RepositorioValorizacionesConCache.java) guarda hasta 256 valorizaciones históricas consultadas por ID y vive en la memoria del proceso Java. Aciertos evitan volver a leer MySQL; al reiniciar se vuelve a llenar con nuevas consultas. Las lecturas de expedientes editables siguen sus propios casos de uso.

En dos corridas locales con MySQL, el contador global `Com_select` subió **1 729 sin caché** y **238 con caché**, incluida la preparación. A 100 VU, el p95 pasó de **102,12 ms a 69,03 ms**. A 10 VU subió de 14,72 a 85,72 ms. Los dos ensayos tuvieron cero errores HTTP. [Resultados y JSON originales](./cierre-sprint-2.md#consultas-con-mysql-y-caché).

## Guion de cinco minutos

- **0:00–0:45.** Abre la URL e indica que Railway aloja Spring Boot y MySQL.
- **0:45–2:45.** Muestra una obra ficticia y guarda o consulta su valorización con Finanzas. Explica el viaje de la solicitud desde la interfaz hasta MySQL.
- **2:45–4:15.** Abre este documento y muestra JUnit, el escenario de caché y los límites medidos con k6.
- **4:15–5:00.** Muestra el código, el workflow en GitHub y la prueba de acceso. Si el repositorio es privado, verifica con antelación que la docente tenga acceso.
