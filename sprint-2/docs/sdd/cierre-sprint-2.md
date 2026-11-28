# Cierre del Sprint 2 de ConstructoraSys

Esta página conserva el guion y las mediciones de la entrega inicial de valorización. Para iniciar sesión y recorrer los ocho módulos de la versión integrada, consultar el [alcance actual](./alcance-proyecto.md).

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
| Permisos y reglas de negocio | Finanzas calcula, guarda y consulta. Quedan por definir el origen de las partidas y la política de correcciones. [Permisos](./permisos-valorizacion.md) · [Reglas pendientes](../../../docs/sprint-1/valorizacion/sdd-valorizacion.md) |
| Rendimiento con MySQL | Medición local con k6 y la API protegida. Se cumplieron los umbrales exploratorios en ambas configuraciones. |
| GitHub Actions | Flujo configurado. Obtener una ejecución remota y comprobar sus artefactos. |
| Entorno de entrega | Demostración local confirmada. El dominio y el despliegue público quedan fuera de esta demostración. |
| Demostración y documentación final | JAR compilado y recorrido de la API verificado en la PC. Guion para presentar el flujo en el navegador y especificaciones enlazadas a la versión probada. |

[Plan de validación y resultados](../../../docs/sprint-1/valorizacion/plan-validacion.md)

## Consultas con MySQL y caché

Se ejecutó `k6 run pruebas/k6/consultas-valorizacion.js` con k6 1.0.0 y MySQL 8.0 en la PC, sobre el JAR con autorización de Finanzas. Cada configuración generó 128 valorizaciones sintéticas y se probó en una instancia de aplicación distinta. Cada nivel duró 10 segundos. El p95 es el tiempo por debajo del cual terminó el 95 % de las solicitudes.

| Usuarios virtuales | Consultas correctas por configuración | p95 sin caché | p95 con caché |
|---:|---:|---:|---:|
| 10 | 100 | 14,72 ms | 85,72 ms |
| 50 | 500 | 50,04 ms | 44,42 ms |
| 100 | 1 000 | 102,12 ms | 69,03 ms |

Las dos corridas registraron cero errores HTTP y cumplieron el umbral de p95 de 3 s. El contador global `Com_select` aumentó en 1 729 sin caché y en 238 con caché, incluida la preparación de los datos. El p95 mejoró a 50 y 100 usuarios y aumentó a 10. Las cifras corresponden a una corrida por configuración en la PC con datos sintéticos.

[Script de consulta](../../pruebas/k6/consultas-valorizacion.js) · [Resumen sin caché](./evidencias/mysql-consultas-sin-cache.json) · [Resumen con caché](./evidencias/mysql-consultas-con-cache.json)
