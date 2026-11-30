# Plan de validación · Sprint 2

**Estado:** plan con resultados parciales de la implementación del Sprint 2.

## Funcionalidad y calidad

| Escenario | Verificación y evidencia |
|---|---|
| EQ-01 · Seguridad | Probar accesos permitidos y denegados para registro, cálculo y consulta con la matriz aprobada. Comprobar las respuestas y el estado de los datos. |
| EQ-02 · Rendimiento | Ejecutar las consultas habituales y reportes incluidos en la versión con hasta 50 usuarios concurrentes. Medir si al menos el 95 % de las consultas habituales responde en 3 s o menos y los reportes consolidados en 5 s o menos. Identificar por separado las consultas de valorización añadidas en el Sprint 2. |
| EQ-03 · Disponibilidad | Monitorear el horario acordado y documentar la restauración de un respaldo. Aplicar la meta mensual propuesta del 99 % al período de observación correspondiente. |
| EQ-04 · Integridad | Verificar la salida de almacén si se incorpora a la versión. Para valorización, contrastar importe y detalle con un ejemplo aprobado y comprobar que una ejecución inválida se rechaza sin cambios parciales. |
| EQ-05 · Usabilidad | Observar la tarea de avance documentada cuando esté disponible y añadir la consulta de valorización. Registrar porcentaje de éxito sin ayuda y errores que alteren datos. La referencia inicial del Sprint 1 es 90 %. |
| EQ-06 · Mantenibilidad | Revisar dependencias entre capas y ejecutar las pruebas de regresión al cambiar una regla. |
| EQ-07 · Escalabilidad | Comparar 50 y 100 usuarios concurrentes con datos representativos y las metas exploratorias de p95 de hasta 3 s y menos del 1 % de errores técnicos. Registrar latencia, errores y recursos. |

Para el Sprint 2, ejecutar con k6 una prueba adicional que aumente
progresivamente hasta **2 000 usuarios virtuales concurrentes**. Registrar por
tramo los usuarios alcanzados, duración, volumen de datos, p95, errores y
métricas de aplicación y MySQL disponibles. Documentar las condiciones del
entorno y los primeros signos de saturación. Aplicar los umbrales del Sprint 1
a las cargas de sus respectivos escenarios y registrar cualquier escenario
pendiente con su causa.

## Base de datos y caché

Seleccionar una consulta de lectura del flujo y medir latencia y carga de MySQL
con datos representativos. Diseñar e implementar la estrategia de caché requerida
por la rúbrica, documentando qué se guarda y cómo se actualiza ante cambios de
origen. Repetir la medición en condiciones comparables y verificar la vigencia
de los resultados. La tecnología y la política concreta se decidirán con base
en la consulta y el entorno elegidos.

## Entregables y evidencias

- **Código y base de datos.** Publicar en GitHub la versión funcional organizada
  por módulos y capas, con esquema o migraciones y datos de prueba reproducibles.
- **API.** Publicar OpenAPI y Swagger UI y verificar las respuestas de los
  endpoints incluidos.
- **Pruebas y cobertura.** Usar JUnit para las reglas y casos Java, y Jest para
  JavaScript y pruebas de API de extremo a extremo. Generar el reporte de
  cobertura de Jest e indicar el código instrumentado. Verificar los adaptadores
  con pruebas de integración contra la base de datos prevista.
- **CI/CD y despliegue.** Configurar GitHub Actions para ejecutar pruebas y
  publicar resultados y cobertura. Documentar y verificar dominio o subdominio,
  DNS y CDN en el entorno elegido.
- **Informe y presentación.** Reunir requisitos y criterios del SDD, vistas C4,
  demostración del flujo, resultados de pruebas, mediciones de carga y caché,
  y limitaciones observadas.

- [Atributos de calidad del Sprint 1](../docs/01-analisis-de-sistema/04-atributos-de-calidad.md)
- [Escenarios del Sprint 1](../docs/01-analisis-de-sistema/08-escenarios-atributos-calidad.md)
- [SDD](./sdd-valorizacion.md)

## Resultados de la primera versión

La compilación con Maven ejecutó cuatro pruebas JUnit sobre el cálculo,
la precisión decimal y el rechazo de entradas inválidas. Las 12 pruebas
Jest también pasaron contra la API con una instancia local aislada de
MySQL 8.0. Esa ejecución comprobó la inicialización del esquema, el alta
de una obra y el guardado y recuperación de una valorización de S/ 570.
El flujo de GitHub Actions está configurado para repetir las pruebas con
H2 y MySQL 8.4. Su ejecución remota queda pendiente.

Pasaron 12 pruebas Jest en la API local, incluidas el alta de una obra,
el guardado y la consulta de una valorización de S/ 570 y el rechazo de un
guardado sin obra registrada. Jest midió 100 % de cobertura de líneas y
66,66 % de ramas del formateador de importes JavaScript instrumentado.

### Medición exploratoria de la caché

Se consultó la misma valorización por número mediante HTTP en localhost con
Spring Boot y H2 en disco, usando un cliente secuencial y la misma base.
Cada configuración tuvo 50 solicitudes de calentamiento y 300 muestras.

| Caché | Mediana | p95 | Errores |
|---|---:|---:|---:|
| Desactivada | 4,51 ms | 16,77 ms | 0 |
| Activada | 3,94 ms | 16,86 ms | 0 |

La mediana disminuyó en esta muestra y el p95 fue similar. Se dejó acotada
la caché a 256 registros por proceso. Solo almacena lecturas exitosas y su
vigencia se apoya en que el flujo actual crea registros independientes
sin editar los ya guardados. Falta medir con MySQL, más datos y concurrencia.

### Carga local del cálculo con k6

Se ejecutó k6 1.0.0 contra `POST /api/valorizaciones/calculo` en localhost
con Spring Boot y Java 24. El cliente y el servidor compartieron la misma
máquina. Se usaron tramos de 12 segundos, con objetivos de 10, 50, 100,
500, 1 000 y 2 000 usuarios virtuales, una meseta en 2 000 y una rampa
de descenso. Cada usuario esperó un segundo entre solicitudes.

| Métrica agregada de la ejecución | Resultado |
|---|---:|
| Máximo de usuarios virtuales activos | 2 000 |
| Solicitudes con cálculo correcto | 68 860 de 68 860 |
| Errores HTTP | 0 |
| p95 de la duración HTTP reportada por k6 | 0,52 ms |

La operación medida calcula dos partidas a partir del cuerpo de la
solicitud. El cálculo queda en memoria y la prueba mide ese flujo aislado.
Las consultas persistentes se midieron por separado. Para completar
EQ-02 y EQ-07 quedan los reportes, datos representativos y la observación
de recursos en el entorno objetivo.

[Resumen exportado por k6](./resultado-k6-valorizacion.json)

### Consultas persistentes con y sin caché

Se usó `GET /api/valorizaciones/{id}` en localhost, con H2 en disco y
128 valorizaciones sintéticas por configuración. Cada nivel duró 10 segundos.
El script rotó los registros consultados y verificó el importe de cada
respuesta.

| Usuarios virtuales | Consultas por configuración | p95 sin caché | p95 con caché |
|---:|---:|---:|---:|
| 10 | 100 | 14,73 ms | 17,56 ms |
| 50 | 500 | 5,09 ms | 4,53 ms |
| 100 | 1 000 | 7,02 ms | 5,00 ms |

Ambas configuraciones devolvieron las 1 600 consultas correctas con 0
errores HTTP. Cumplieron los umbrales exploratorios de latencia y errores
en este escenario. El p95 fue menor con caché a 50 y 100 usuarios, y mayor
a 10. Una corrida por configuración con datos sintéticos deja pendiente
evaluar la variabilidad y comprobar el efecto en MySQL.

[Resumen sin caché](./resultado-k6-consultas-sin-cache.json) ·
[Resumen con caché](./resultado-k6-consultas-con-cache.json)
