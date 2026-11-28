# SDD · Valorización de obra

**Estado:** regla de cálculo confirmada. Permisos y detalles del flujo pendientes.

## Objetivo y alcance

La primera versión debe permitir registrar la ejecución de una obra para un
período, calcular su valorización con la regla acordada y consultar el detalle
que sustenta el resultado. Finanzas coordina el flujo y utiliza contratos
explícitos con Proyectos y Actividades. Reportes consume resultados mediante
consultas autorizadas.

| Historia propuesta | Criterio de aceptación |
|---|---|
| Como usuario autorizado, quiero registrar la ejecución de una obra para un período para sustentar su valorización. | Dada una obra existente y una ejecución que cumple las reglas acordadas, al registrarla se puede identificar la obra y el período al que pertenece. Un rechazo deja los datos intactos. |
| Como usuario autorizado, quiero calcular la valorización de la obra para conocer el importe del período. | Dados los datos de ejecución requeridos para la obra y el período, el resultado coincide con un ejemplo aprobado de la regla de cálculo. Si faltan datos obligatorios, se informa el motivo y no se confirma el cálculo. |
| Como usuario autorizado, quiero consultar el detalle para comprobar el importe obtenido. | La consulta muestra obra, período, importe y el desglose necesario para verificarlo. Una solicitud sin permiso se rechaza en el servidor sin revelar el detalle. |

El flujo amplía Finanzas y se relaciona con RF01–RF04 por la obra y su avance,
RF12–RF13 por el contexto financiero, y RF14 y RF16 por consultas y acceso.
La relación definitiva entre los datos financieros existentes y el cálculo
depende de la regla que se apruebe.

## Regla de cálculo confirmada

Para cada partida, multiplicar el metrado ejecutado del período por su precio
unitario. El importe total de la valorización es la suma de los importes de
las partidas.

| Partida de ejemplo | Metrado ejecutado | Precio unitario | Importe |
|---|---:|---:|---:|
| Partida en m² | 10 m² | S/ 25 por m² | S/ 250 |
| Partida en m³ | 4 m³ | S/ 80 por m³ | S/ 320 |
| **Total** | | | **S/ 570** |

## Definiciones de negocio pendientes

- Definir el origen de las partidas, cantidades y precios, su relación con
  el avance de actividades y la política de redondeo monetario.
- Precisar los límites del período, los datos obligatorios de la ejecución
  y el comportamiento ante correcciones o un nuevo cálculo del mismo período.
- Definir los roles autorizados para registrar ejecución, calcular y consultar.

## Alcance implementado en Sprint 2

El usuario puede registrar una obra y seleccionarla desde el catálogo. El
formulario calcula una valorización de los datos ingresados. Guardarla
crea un registro numerado con obra, período, metrados, precios y desglose.
Al consultar ese número, se recuperan los importes guardados. Esta versión
permite crear registros independientes para obras registradas. La política
de correcciones queda pendiente.

La API expone cálculo, guardado y consulta por número. Las pruebas Jest
verifican el total de S/ 570, los datos persistidos, el registro de la obra,
el rechazo de entradas inválidas y la respuesta para un registro inexistente. La base local de
pruebas es H2 y MySQL cuenta con un perfil de configuración.

## Tareas técnicas

1. **Dominio.** Modelar la ejecución y la valorización con la regla validada y
   probarla con ejemplos aprobados.
2. **Aplicación.** Definir casos de uso, DTO y puertos para registrar ejecución,
   calcular y consultar. Probar permisos, referencias y errores.
3. **Infraestructura.** Implementar persistencia y seguridad para los contratos.
   Probar la consistencia de los datos y su recuperación desde la consulta.
4. **Presentación.** Construir los flujos web y definir en OpenAPI las operaciones
   REST, entradas, respuestas, errores y requisitos de acceso. Publicar el
   contrato con Swagger UI y verificarlo contra los endpoints implementados.

- [Adenda y alcance](./adenda-sprint-1.md)
- [Documento de Diseño de Software de ConstructoraSys](../../sdd-constructora-sys.md)
- [Diseño y vistas C4](./diseno-c4-valorizacion.md)
- [Plan de validación](./plan-validacion.md)
