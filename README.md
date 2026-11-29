# ConstructoraSys

ConstructoraSys es una propuesta de sistema web de gestión para una empresa
constructora. El Sprint 2 prioriza la **valorización de obra** para relacionar
el importe de un período con la ejecución registrada del proyecto.

## Sprint 1 · Análisis y arquitectura

- [Documento de Diseño de Software de ConstructoraSys](./docs/sdd-constructora-sys.md)
- [Análisis del sistema](./docs/sprint-1/docs/01-analisis-de-sistema/README.md)
- [Arquitectura de software](./docs/sprint-1/docs/02-arquitectura-software/README.md)
- [Diseño de software](./docs/sprint-1/docs/03-diseno-de-software/README.md)
- [Modelo C4](./docs/sprint-1/docs/04-modelo-c4/README.md)
- [Diagramas e imágenes](./docs/sprint-1/img/README.md)

### Documentación de valorización de obra

- [Adenda al Sprint 1 y alcance prioritario](./docs/sprint-1/valorizacion/adenda-sprint-1.md)
- [SDD de valorización de obra](./docs/sprint-1/valorizacion/sdd-valorizacion.md)
- [Diseño de arquitectura y vistas C4](./docs/sprint-1/valorizacion/diseno-c4-valorizacion.md)
- [Plan de validación y entregables](./docs/sprint-1/valorizacion/plan-validacion.md)

## Sprint 2 · Software

- [Especificaciones y flujo de desarrollo SDD](./sprint-2/docs/sdd/README.md)

Si vas a revisar el código, empieza por estas carpetas:

```text
sprint-2/
├── docs/sdd/            Especificaciones y evidencias
├── src/main/
│   ├── java/            Backend Java, organizado por módulo
│   └── resources/       Interfaz web, configuración y esquemas de base de datos
├── src/test/            Pruebas unitarias Java
├── pruebas/
│   ├── jest/            Pruebas de integración
│   └── k6/              Pruebas de carga
├── pom.xml              Configuración de Maven
├── package.json         Configuración de las pruebas JavaScript
└── package-lock.json    Versiones de las dependencias de JavaScript
```

Puedes plegar `node_modules/`, `target/` y `coverage/` en tu editor.
Contienen dependencias instaladas, el JAR y otros archivos de compilación,
y los informes de cobertura, respectivamente. Git ignora esas carpetas.

La aplicación integrada está en [sprint-2/](./sprint-2/). El
[recorrido por roles](./sprint-2/docs/sdd/alcance-proyecto.md) cubre los ocho módulos.
Con Java 17 y Maven disponibles, ejecutar desde esa carpeta en PowerShell:

```powershell
$env:CONSTRUCTORA_CLAVE_ADMIN = Read-Host 'Contraseña inicial de admin'
$env:CONSTRUCTORA_CLAVE_PROYECTOS = Read-Host 'Contraseña inicial de proyectos'
$env:CONSTRUCTORA_CLAVE_FINANZAS = Read-Host 'Contraseña inicial de finanzas'
mvn spring-boot:run
```

Si el JAR ya está compilado, se puede arrancar con
`java -jar target/constructorasys-0.1.0-SNAPSHOT.jar` en la misma terminal.

Las variables aprovisionan las cuentas `admin`, `proyectos` y `finanzas` cuando aún
no existen. Usar contraseñas distintas de entre 12 y 72 bytes. Las cuentas existentes
conservan su contraseña. Abrir `http://127.0.0.1:8080/` e iniciar sesión.
Registrar una obra como `proyectos`, cerrar sesión, entrar como `finanzas`
y cargar el ejemplo. El total es S/ 570.00. La cuenta `admin` administra usuarios.

Con una sesión activa, el contrato OpenAPI está en `/openapi.yaml` y Swagger UI
en `/swagger.html` (requiere acceso a su CDN). Jest y k6 usan las mismas
variables de contraseña en la terminal de pruebas. Ejecutarlos contra una
base dedicada de prueba.

**Guardar valorización** genera un número para volver a cargar el detalle
mediante **Consultar valorización**. En local, la base H2 en disco queda en
`sprint-2/datos/`. Cada guardado crea un registro con los datos e importes
del cálculo.

La consulta por número usa una caché local de hasta 256 registros. Solo se
guardan en caché lecturas exitosas de registros que la aplicación conserva
sin cambios. Desactivar con `CONSTRUCTORA_CACHE_VALORIZACIONES=false` para
comparar con consultas directas a la base.

Para usar MySQL, preparar una base dedicada y configurar las variables
`SPRING_PROFILES_ACTIVE=mysql`, `CONSTRUCTORA_DB_URL` (URL JDBC de esa base),
`CONSTRUCTORA_DB_USUARIO` y `CONSTRUCTORA_DB_CLAVE` antes de arrancar. El perfil
inicializa las tablas con `schema-mysql.sql`. La cuenta de base de datos debe
poder inicializar el esquema y ejecutar las operaciones de la aplicación.

En una instancia aislada, ejecutar `npm ci`, `npm test` y `npm run test:e2e`
desde `sprint-2/` con las tres cuentas iniciales configuradas y
`CONSTRUCTORA_URL` apuntando a esa instancia. Jest mide JavaScript propio en
`coverage/`. Los recorridos Playwright usan Edge en Windows o Chromium en Linux.
`mvn test` ejecuta JUnit y genera el informe JaCoCo en `target/site/jacoco/`.
GitHub Actions configura una matriz H2/MySQL y conserva informes, artefactos
y el resultado de la [colección Postman](sprint-2/pruebas/postman/constructorasys.postman_collection.json).

Con k6 instalado y una instancia de prueba local activa, ejecutar desde
`sprint-2/` en PowerShell:

```powershell
$env:CONSTRUCTORA_URL = 'http://127.0.0.1:18579'
$env:CONSTRUCTORA_CARGA_AISLADA = '1'
$env:CONSTRUCTORA_VUS = '10'
k6 run --summary-export target/k6-centro-10.json pruebas/k6/centro-integrado.js
```

El escenario integrado requiere al menos una obra sintética y cuentas de Proyectos
y Finanzas. Mide consultas de Proyectos, Actividades y Finanzas. Avanzar por los
niveles 50, 100, 250, 500, 1000 y 2000 solo mientras se cumplan los umbrales y
la máquina tenga capacidad. Los escenarios históricos se conservan para medir
el cálculo manual y su caché.

Para medir consultas persistentes, ejecutar
`k6 run pruebas/k6/consultas-valorizacion.js` contra una instancia con una
base dedicada de prueba. El escenario genera una obra y 128 valorizaciones
sintéticas y mide la consulta con 10, 50 y 100 usuarios virtuales.

## Alcance y estado

ConstructoraSys integra los ocho módulos del Sprint 1 en un monolito modular
con Clean Architecture. El expediente de valorización usa partidas
contractuales y metrados registrados en Actividades. La consulta histórica
conserva el flujo manual original. La [evidencia de cierre](sprint-2/docs/sdd/cierre-sprint-2.md)
describe las pruebas y las decisiones pendientes.

## Presentación

La exposición y sus diapositivas son un entregable separado; este repositorio
contiene la documentación, no una presentación.
