# Demostración del flujo de valorización

## Especificación

Preparar dos obras ficticias con partida contractual, avance y expediente. La primera queda pendiente de revisión para resolverla en vivo. La segunda queda aprobada para mostrar el resultado de Gerencia. La demostración usa las seis cuentas operativas existentes o aprovisionadas para la exposición. Se vincula con [RF01 y requisitos financieros](../../../sprint-1/docs/01-analisis-de-sistema/03-requisitos-funcionales.md) y [presupuestos y gastos](./presupuestos-gastos.md).

| Criterio | Resultado esperado |
|---|---|
| DEMO-01 | Biblioteca Vecinal tiene un expediente pendiente por S/ 720. |
| DEMO-02 | Centro Comunitario tiene un expediente aprobado por S/ 1 260. |
| DEMO-03 | Administración crea las cuentas faltantes de Almacén, Personal y Gerencia. Proyectos y Finanzas usan sus cuentas existentes. Las claves quedan fuera de Git. |
| DEMO-04 | Las pruebas distinguen el flujo de revisión de los registros históricos y pueden consultarse en GitHub Actions. |

## Plan y tareas

- Presentación. Preparar la demo con las rutas REST que usa la interfaz de Proyectos, Finanzas y Usuarios. Mostrar el expediente en la pantalla de Finanzas como Gerencia.
- Aplicación. Registrar la obra y la actividad con Proyectos, registrar el presupuesto y enviar el expediente con Finanzas, y aprobar el segundo expediente con Gerencia.
- Dominio. Comprobar que el importe equivale al metrado ejecutado multiplicado por el precio contractual y que el expediente sigue las transiciones de estado autorizadas.
- Infraestructura. Usar la base del entorno indicado de manera explícita, sin reemplazar cuentas existentes ni importar la base local. Conservar credenciales fuera de Git. Reutilizar la [prueba de integración financiera](../../pruebas/jest/finanzas-gestion.test.js) como referencia.

## Guion breve

Abre Biblioteca Vecinal como Finanzas y muestra la partida, el avance y los S/ 720 calculados. Entra como Gerencia y abre el expediente pendiente para mostrar las opciones de revisión. Abre después Centro Comunitario para ver el estado aprobado y los S/ 1 260. Muestra la matriz de permisos desde Administración.

## Reproducción en un entorno de demostración

Desde `sprint-2`, asigna a `CONSTRUCTORA_URL` la URL del entorno de demostración y ejecuta `node pruebas/demo/cargar-valorizaciones.cjs URL_DE_DEMOSTRACION` con Node.js 22 o superior. El script lee una línea por entrada estándar con las tres claves de Administración, Proyectos y Finanzas, en ese orden, separadas por espacios. Pasa esa línea mediante una entrada privada y evita escribir claves en comandos guardados en el historial.

Los accesos generados para `demo-almacen`, `demo-personal` y `demo-gerencia` quedan en `datos/accesos-demo-<host>.json`, excluido de Git. Después de resolver el expediente pendiente durante la exposición, el script conserva esa decisión y reporta que el estado ya no coincide con la preparación inicial.

## Verificación

Verificado en Railway el 3 de diciembre de 2026.

| Obra | Expediente | Metrado y precio | Total | Estado observado |
|---|---:|---|---:|---|
| Biblioteca Vecinal, obra 2 | 1 | 12 m³ × S/ 60 | S/ 720 | Pendiente de revisión |
| Centro Comunitario, obra 3 | 2 | 28 m² × S/ 45 | S/ 1 260 | Aprobada por Gerencia |

Se verificó el inicio de sesión de `admin`, `proyectos`, `finanzas`, `demo-almacen`, `demo-personal` y `demo-gerencia`. El expediente 1 de esta tabla pertenece al flujo de revisión. El registro histórico 1 de S/ 570 pertenece al flujo manual.
