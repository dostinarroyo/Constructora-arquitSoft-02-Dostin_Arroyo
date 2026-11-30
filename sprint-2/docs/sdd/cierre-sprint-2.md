# Cierre del Sprint 2 de ConstructoraSys

## Organización de las carpetas del Sprint 2

El Explorador muestra las carpetas físicas `interfaz/`, `modulos/`, `base-de-datos/` y `pruebas/` en el primer nivel. La reorganización conserva las cuatro capas dentro de cada módulo y los paquetes Java existentes. Maven compila desde `modulos/` y `pruebas/junit/`, empaqueta la interfaz en `static/` y coloca el esquema y la configuración en la raíz de los recursos.

| Criterio | Aceptación |
|---|---|
| ORG-01 | Las carpetas reales se pueden abrir directamente desde `sprint-2/`. Los enlaces de la documentación y las rutas de las pruebas apuntan a la nueva ubicación. |
| ORG-02 | Un empaquetado desde una copia sin artefactos previos compila Java y conserva las rutas HTTP estáticas, los contratos REST y la inicialización de la base. |
| ORG-03 | Las pruebas JUnit, Jest y Playwright se ejecutan sobre los nuevos directorios sin cambios en las reglas de negocio o en la interfaz. |

- Dominio, aplicación e infraestructura. Mover sus archivos Java con los paquetes actuales. Ajustar la ruta de la prueba de arquitectura.
- Presentación. Mover Java y recursos web. Conservar los nombres y rutas HTTP que usa el navegador.
- Pruebas y documentación. Mover JUnit a `pruebas/junit/`. Actualizar Maven, Jest, fixtures Playwright y enlaces SDD.
- Recursos de presentación. Separar páginas, estilos, scripts propios, imágenes, fuentes, librerías y documentación de la API. Maven copia el contenido de cada carpeta a `static/`, de modo que el navegador conserva las rutas HTTP existentes. Verificar el empaquetado, el contrato OpenAPI y la carga de recursos desde el JAR.

**Verificado.** Maven generó el JAR desde una copia limpia con 14 pruebas JUnit aprobadas. El JAR arrancó con H2 en memoria y pasó los ocho recorridos Playwright. Una ejecución aislada de Jest aprobó las 36 pruebas con la búsqueda limitada a `pruebas/jest/`. Se verificaron 131 enlaces actualizados en README y SDD.

Después de separar la interfaz en subcarpetas, un nuevo empaquetado limpio conservó los 32 recursos en sus rutas estáticas. Pasaron 14 pruebas JUnit, 36 Jest y los recorridos de Proyectos y Actividades que cargan imágenes, con H2 en memoria.

## Candidata de cierre técnico

[RF14 y requisitos financieros](../../../sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) · [Finanzas](./presupuestos-gastos.md) · [Reportes](./reportes-panel.md).

| Criterio | Aceptación |
|---|---|
| CT-01 | El importe contractual corresponde a la última versión que contiene partidas y, si falta, al importe registrado en la ficha de obra. El presupuesto vigente conserva su propia versión. Finanzas y Reportes aplican el mismo criterio. |
| CT-02 | Al consultar maquinaria, horas y costo de cada registro se atribuyen a la obra de utilización incluso si el equipo cambia de asignación. Los filtros de obra y período deben reconciliarse con la consulta general. |
| CT-03 | La validación automatizada usa datos sintéticos y bases aisladas. Los resultados distinguen motor, casos ejecutados, cobertura y limitaciones. |

Dominio mantiene los conceptos financieros separados. Aplicación coordina el cálculo y consulta de partidas. Infraestructura resuelve la versión contractual y agrupa la utilización por equipo y obra. Presentación conserva la interfaz y usa los valores correctos en los indicadores existentes. Las pruebas deben cubrir revisión presupuestaria sin partidas, equipo utilizado en dos obras y verificación REST y E2E sobre H2 y MySQL.

- Repositorio y adaptador. Los casos de uso declaran puertos. JDBC implementa persistencia, bloqueos y proyecciones. La edición de perfil bloquea la cuenta y actualiza sus permisos y ficha dentro de una transacción.
- Decorador. La caché LRU se limita a la lectura de valorizaciones históricas inmutables por ID. El alta genera un ID nuevo. Los expedientes editables no pasan por este decorador.
- Interceptor. La auditoría MVC identifica la operación y el resultado HTTP sin copiar cuerpos de solicitudes.
- Verificación de capas. La prueba de arquitectura examina los imports de dominio y aplicación. El dominio carece de dependencias hacia las demás capas. Los controladores financieros aún definen algunos límites transaccionales.

### Línea base local

El respaldo Git `respaldo/sprint-2-previo-cierre` apunta a `ac137f8d9ef379302e9646e0262bbc4f0fb07224` e incluye los 73 archivos de trabajo. El índice habitual conserva su estado. `target/`, `datos/`, `coverage/` y `node_modules/` se excluyen. La búsqueda local de patrones de claves privadas, tokens GitHub, claves AWS y credenciales MySQL en URL no devolvió coincidencias entre los archivos candidatos.

### Evidencia de la candidata 2026-11-29

| Verificación | Resultado observado | Evidencia local |
|---|---|---|
| Construcción reproducible | Dos empaquetados con Maven y JDK 22 produjeron el mismo SHA-256 `78AE560F37D54B9B9AB0E6BA2CD552EF9BB67A5ACBE245C8D71B23C8B347C397`. | `target/constructorasys-sprint2-cierre.jar` |
| JUnit y capas | 14 pruebas aprobadas. Incluye atribución de maquinaria y comprobación de imports de dominio y aplicación. | `target/surefire-reports/` |
| Jest | 34 pruebas aprobadas por motor, incluidas reserva concurrente, conciliación financiera tras revisión presupuestaria, límites de saldo y permisos. Dos pruebas adicionales de contrato pasaron por separado. | `target/jest-candidata-h2.log` y `target/jest-candidata-mysql.log` |
| E2E | 8 recorridos aprobados con Edge por motor. | `target/e2e-candidata-h2.log` y `target/e2e-candidata-mysql.log` |
| Postman/Newman | 8 comprobaciones aprobadas por motor. Cubren anonimato, CSRF, sesión, consulta y rechazo por rol. | `target/newman-candidata-h2.xml` y `target/newman-candidata-mysql.xml` |
| JaCoCo | 353 de 2321 líneas y 254 de 1635 ramas. Las peticiones E2E se ejecutaron fuera del agente de cobertura Java. | `target/site/jacoco/` |
| Jest y frontend | 0,14 % de líneas, 0,14 % de ramas. La medición incluye el JavaScript propio de todos los módulos y evidencia la falta de pruebas unitarias del DOM. | `target/coverage-candidata-h2/` y `target/coverage-candidata-mysql/` |
| Migración y recuperación | MySQL 8.0.46 aislado rechazó una referencia sin ficha. El esquema se aplicó dos veces y preservó S/ 1500,00. La restauración sintética conservó 40 obras, 2 expedientes, 3 pagos y 35 cuentas. Una obra creada desde la API siguió disponible tras reiniciar la aplicación. | `target/respaldo-mysql-cierre.sql` y `target/mysql-reinicio-*.log` |
| OpenAPI | Coincidencia de método y ruta para 84 operaciones y referencias locales resueltas. Edge renderizó las 84 operaciones en Swagger UI. | [Prueba contractual](../../pruebas/jest/openapi.test.js) |
| Frontend | Una navegación local nueva hasta Administración registró 338 ms hasta DOMContentLoaded y 14 scripts con 752897 bytes transferidos. Es una muestra de escritorio en loopback. | Medición de Navigation Timing y Resource Timing con Playwright. |

### Capacidad local

k6 1.0.0, MySQL 8.0.46 aislado, 500 obras y presupuestos sintéticos, seis sesiones de lectura y 20 s por nivel completado. Los umbrales fueron p95 menor a 3000 ms, errores por debajo de 1 % y más de 99 % de comprobaciones correctas. CPU indica segundos de proceso acumulados durante cada nivel, incluida la preparación. Memoria y conexiones son máximos observados en muestras periódicas. La tasa de solicitudes incluye las peticiones de preparación.

| VU | Media / p95 ms | Errores | Solicitudes/s | CPU Java / MySQL s | RAM Java / MySQL MiB | Conexiones MySQL |
|---:|---:|---:|---:|---:|---:|---:|
| 10 | 35,76 / 63,11 | 0 % | 18,8 | 13,11 / 6,38 | 309,7 / 506,5 | 11 |
| 50 | 36,82 / 98,55 | 0 % | 90,6 | 19,89 / 29,16 | 313,4 / 510,9 | 11 |
| 100 | 50,94 / 153,38 | 0 % | 175,5 | 22,05 / 60,73 | 335,1 / 511,3 | 11 |
| 250 | Corrida detenida | — | — | 13,98 / 41,83 | 364,3 / 511,4 | 11 |

En 250 VU el host registró tres muestras consecutivas con al menos 90 % de uso de CPU. La ejecución se detuvo a los 9,79 s sin un resumen completo. Los niveles 500, 1000 y 2000 quedaron pendientes. El consumo de CPU de MySQL creció con los niveles completados. Conviene contrastar consultas de agregación y planes de ejecución con un volumen mayor antes de extrapolar. [Escenario](../../pruebas/k6/centro-integrado.js). Datos crudos en `target/k6-candidata-*.json` y telemetría en `target/k6-candidata-metricas.jsonl`.

### Pendientes de cierre

- Ejecutar y consultar la corrida remota de GitHub Actions de la candidata cuando se autorice publicarla.
- Ampliar la cobertura automática de reglas financieras, seguridad y frontend. Mover los demás límites transaccionales desde los controladores financieros hacia la ejecución de los casos de uso cuando se completen las pruebas de concurrencia.
- Confirmar el tratamiento contractual de correcciones posteriores a aprobación y de gastos generales, utilidad, impuestos, retenciones y amortizaciones cuando la obra los requiera.
- Repetir capacidad en un entorno de ensayo dedicado con mezcla de lecturas y escrituras y un volumen de movimientos representativo.

### Preparación del Sprint 3

| Decisión | Preparación |
|---|---|
| Entorno | Promover el mismo JAR identificado por SHA-256 a un entorno de ensayo. MySQL queda en una red privada. Separar usuarios de ejecución, migración y copia. Definir salud y métricas sin exponer datos de la aplicación. |
| DNS y HTTPS | Asignar un subdominio de pruebas cuando se confirme el dominio de la institución. Terminar TLS en el proxy, redirigir HTTP a HTTPS y activar cookies seguras en dicho perfil. Validar resolución, certificado y cabeceras antes de autorizar acceso externo. |
| CDN | Evaluar el CDN solo para archivos públicos versionados. Mantener fuera de caché las sesiones, los documentos y las respuestas autenticadas. Swagger actualmente carga sus recursos desde jsDelivr. |
| Reversión | Guardar el artefacto previo y verificar restauración de un respaldo de predespliegue. Probar actualización y reversión en ensayo antes de habilitar el entorno siguiente. |
| Sesiones | Empezar con una instancia. Si la carga justifica réplica, definir sesiones compartidas antes de repartir tráfico y comprobar invalidación de permisos entre nodos. |

## Evidencia histórica de la entrega inicial

Las secciones siguientes conservan el guion y las mediciones de la entrega inicial de valorización. Para iniciar sesión y recorrer los ocho módulos de la versión integrada, consultar el [alcance actual](./alcance-proyecto.md).

La entrega se demuestra en la PC. El flujo usa partidas ingresadas manualmente y guarda cada valorización como un registro independiente. El origen de las partidas y la política de correcciones quedan para próximas iteraciones.

## Demostración del flujo local

1. Configurar `CONSTRUCTORA_TOKEN_FINANZAS` siguiendo las instrucciones de arranque. Desde `sprint-2/`, ejecutar `mvn spring-boot:run`, abrir `http://127.0.0.1:8080/` e introducir la credencial de Finanzas.
2. Registrar una obra de demostración y seleccionarla. Cargar el ejemplo de valorización y calcular.
3. Verificar que el desglose muestra S/ 250.00 y S/ 320.00, y que el total es S/ 570.00.
4. Guardar la valorización, anotar el número y usarlo en **Consultar valorización**. Comprobar que se recuperan la obra, el período y el desglose.
5. Mostrar el contrato en `/openapi.yaml`. Con acceso al CDN, abrir `/swagger.html` para explorar las operaciones.

[Instrucciones de arranque](../../../README.md) · [Especificaciones y trazabilidad](./README.md)

## Estado de entrega

| Hito | Evidencia o condición de cierre |
|---|---|
| Catálogo de obras | Alta y listado cubiertos por la prueba de integración. [Especificación](./catalogo-obras.md) |
| Cálculo | Regla, precisión decimal y entradas inválidas cubiertas por JUnit y Jest. [Especificación](./calculo-valorizacion.md) |
| Guardado y consulta | Validación local sobre H2 y MySQL. [Especificación](./guardado-consulta-valorizaciones.md) |
| Pruebas locales | Cuatro pruebas JUnit y quince Jest en cada base para la versión con permisos. [Evidencia de verificación](./permisos-valorizacion.md) |
| Carga y caché | Mediciones locales de cálculo y consulta en el plan de validación. |
| Permisos y reglas de negocio | Finanzas calcula, guarda y consulta. Quedan por definir el origen de las partidas y la política de correcciones. [Permisos](./permisos-valorizacion.md) · [Reglas pendientes](../../../sprint-1/valorizacion/sdd-valorizacion.md) |
| Rendimiento con MySQL | Medición local con k6 y la API protegida. Se cumplieron los umbrales exploratorios en ambas configuraciones. |
| GitHub Actions | Flujo configurado. Obtener una ejecución remota y comprobar sus artefactos. |
| Entorno de entrega | Demostración local confirmada. El dominio y el despliegue público quedan fuera de esta demostración. |
| Demostración y documentación final | JAR compilado y recorrido de la API verificado en la PC. Guion para presentar el flujo en el navegador y especificaciones enlazadas a la versión probada. |

[Plan de validación y resultados](../../../sprint-1/valorizacion/plan-validacion.md)

## Consultas con MySQL y caché

Se ejecutó `k6 run pruebas/k6/consultas-valorizacion.js` con k6 1.0.0 y MySQL 8.0 en la PC, sobre el JAR con autorización de Finanzas. Cada configuración generó 128 valorizaciones sintéticas y se probó en una instancia de aplicación distinta. Cada nivel duró 10 segundos. El p95 es el tiempo por debajo del cual terminó el 95 % de las solicitudes.

| Usuarios virtuales | Consultas correctas por configuración | p95 sin caché | p95 con caché |
|---:|---:|---:|---:|
| 10 | 100 | 14,72 ms | 85,72 ms |
| 50 | 500 | 50,04 ms | 44,42 ms |
| 100 | 1 000 | 102,12 ms | 69,03 ms |

Las dos corridas registraron cero errores HTTP y cumplieron el umbral de p95 de 3 s. El contador global `Com_select` aumentó en 1 729 sin caché y en 238 con caché, incluida la preparación de los datos. El p95 mejoró a 50 y 100 usuarios y aumentó a 10. Las cifras corresponden a una corrida por configuración en la PC con datos sintéticos.

[Script de consulta](../../pruebas/k6/consultas-valorizacion.js) · [Resumen sin caché](./evidencias/mysql-consultas-sin-cache.json) · [Resumen con caché](./evidencias/mysql-consultas-con-cache.json)
