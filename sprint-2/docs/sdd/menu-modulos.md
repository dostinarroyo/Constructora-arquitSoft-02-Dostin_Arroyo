# Menú de módulos

**Estado** Vistas individuales implementadas y verificadas localmente con Proyectos y Finanzas.

## Especificación

La interfaz local muestra los ocho módulos del diseño. Después de iniciar sesión, el menú habilita los destinos correspondientes al rol. Las demás entradas se muestran como texto. El menú se adapta al ancho de pantalla y los enlaces disponibles se pueden usar con teclado.

Todos los roles comienzan en la portada institucional y pueden volver desde el logotipo. La sesión expone el identificador de cuenta y el rol. La barra usa ese identificador como nombre visible y calcula las iniciales sin añadir datos al contrato de sesión. Los indicadores operativos están en [Reportes](./reportes-panel.md).

[Alcance y requisitos por módulo](./alcance-proyecto.md) · [Catálogo de obras](./catalogo-obras.md) · [Cálculo de valorización](./calculo-valorizacion.md)

## Criterios de aceptación

| ID | Resultado esperado |
|---|---|
| CA-01 | El menú muestra los ocho nombres del diseño. |
| CA-02 | Cada enlace habilitado muestra únicamente su módulo y marca la opción activa. Finanzas reúne valorizaciones, presupuestos y gastos. El panel de Gerencia se muestra dentro de Reportes. |
| CA-03 | Las secciones ajenas al rol carecen de enlaces interactivos. |
| CA-04 | En una pantalla estrecha el menú pasa del lateral a la parte superior. |
| CA-05 | El fragmento de URL permite abrir una vista autorizada y recorrer el historial del navegador. Un fragmento desconocido o restringido muestra el primer módulo disponible. |
| CA-06 | Al pasar de Proyectos a Actividades se conserva la obra seleccionada durante la sesión de página. |
| CA-07 | La cabecera muestra el nombre del módulo activo y la identidad de la sesión. Los iconos distinguen las entradas del menú y la selección es visible. |
| CA-08 | Proyectos presenta el registro y el seguimiento en tarjetas con títulos propios. En pantallas estrechas las tarjetas se apilan. |
| CA-09 | La cabecera incorpora una imagen de obra servida desde la aplicación. El menú muestra iconos decorativos relacionados con cada módulo y conserva sus etiquetas. |
| CA-10 | Después de iniciar sesión, todos los roles ven la misma portada institucional. El logotipo vuelve a esa portada. Las tarjetas son decorativas y las rutas restringidas siguen protegidas. |
| CA-11 | La barra superior muestra la fecha en Lima, la identidad disponible en la sesión y el rol. El control de cuenta contiene el cierre de sesión. |
| CA-12 | El resumen operativo y su gráfico se consultan desde Reportes con los permisos ya establecidos. La portada no solicita datos de reportes. |

## Plan y tareas por capa

| Capa | Tarea |
|---|---|
| Presentación | Resolver la vista activa desde el fragmento y los enlaces habilitados. Mantener los formularios en el DOM y comprobar la navegación, los permisos y la selección de obra. |
| Aplicación | Reutilizar los flujos de registro de obra y valorización. |
| Dominio | Mantener las reglas actuales de obras y valorización. |
| Infraestructura | Servir los recursos estáticos mediante Spring Boot. |

- [x] Implementar el menú y enlazar las dos secciones.
- [x] Comprobar los enlaces, destinos, estados y la regla CSS adaptable en los recursos servidos.
- [x] Implementar las vistas individuales y comprobar su navegación.
- [x] Rediseñar el panel, las tarjetas y el acceso. Comprobar el resultado en escritorio y a 390 px.
- [x] Integrar la imagen y los iconos. Verificar la carga de la imagen, contraste y distribución adaptable.
- [x] Implementar y verificar la portada universal, retorno por marca, navegación y cierre de sesión. Presentación organiza las vistas y sus recursos. Aplicación, Dominio e Infraestructura conservan casos de uso, roles, permisos, endpoints y persistencia.

## Código y verificación

Los destinos están en [index.html](../../interfaz/paginas/index.html). La navegación por fragmentos está en [valorizacion.js](../../interfaz/scripts/valorizacion.js). La rejilla adaptable, el foco visible y la opción activa se estilizan en [estilos.css](../../interfaz/estilos/estilos.css).

La verificación previa a la integración de sesión confirmó las ocho entradas y el CSS adaptable. La visibilidad por rol se aplica al consultar la sesión. Las operaciones protegidas verifican la autorización en el servidor.

En Windows, Maven empaquetó el JAR y pasaron las cuatro pruebas JUnit. Con Edge en modo sin interfaz y H2 local, se verificaron las seis vistas de Proyectos, la conservación de la obra al abrir Actividades, el botón Atrás, el acceso por fragmento, el retorno a Proyectos ante un fragmento restringido y la rejilla a 390 px. Con Finanzas se comprobó que valorizaciones y presupuestos comparten vista y que el cálculo de ejemplo devuelve S/ 570. Queda por verificar en navegador la vista de Reportes con Gerencia y la navegación de Administración.

Tras el rediseño, Maven volvió a empaquetar el JAR con cuatro pruebas JUnit aprobadas. En Edge se repitió el recorrido con Proyectos y Finanzas. Se comprobó la cabecera del módulo activo y se revisaron capturas de Proyectos con tarjetas en dos columnas a 1440 px y apiladas a 390 px, sin desplazamiento horizontal.

Maven empaquetó la [imagen de cabecera](../../interfaz/imagenes/obra-cabecera.jpg) como recurso estático. En Edge se comprobó su carga y se revisó la legibilidad del título sobre la imagen a 1440 y 390 px, los iconos del menú y el avance de 46 % de la obra de demostración Los Cedros.

La panorámica de Ayacucho es de [Eduardo Zambrano, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Aerial_view_from_Ayacucho_(37038105980).jpg), bajo [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Se convirtió a WebP y se muestra con recorte adaptable y tratamiento de color CSS. Las imágenes de obra, recursos y valorización fueron generadas para el proyecto.

En Windows pasaron cuatro pruebas JUnit y 25 Jest con H2 aislado, incluidas la portada autenticada y la negativa de acceso al resumen para Finanzas. En Edge se comprobó la portada y el cierre de sesión con los siete roles, el regreso mediante el logotipo, la restauración del gráfico dentro de Reportes, el bloqueo de Usuarios para Finanzas y la ausencia de desbordamiento a 390 px. Se revisaron capturas a 1440 y 390 px.

## Presentación con profundidad visual

El alcance se limita al acceso, la bienvenida, la barra superior y el menú lateral. [Actores y responsabilidades](../../../sprint-1/docs/01-analisis-de-sistema/01-actores.md).

| Criterio | Verificación |
|---|---|
| UI-01 | En escritorio el menú pasa de 260 a 72 px, conserva la selección y recuerda la preferencia por cuenta. Los iconos ofrecen etiquetas al pasar el cursor o recibir foco. |
| UI-02 | En móvil el menú se abre desde la barra superior y se cierra al navegar, pulsar Escape o tocar el fondo. |
| UI-03 | El inicio de sesión y la bienvenida conservan su diseño anterior. La preferencia de movimiento reducido desactiva las transiciones del menú lateral. |
| UI-04 | Swagger continúa en `/swagger.html`. Los recorridos existentes conservan los permisos, formularios y operaciones. |

Plan de presentación. Mantener el mismo menú y la navegación por fragmentos, añadir controles accesibles y conservar los estilos originales del acceso y la bienvenida. Dominio, aplicación e infraestructura se usan como referencia para verificar que los recorridos y permisos se preservan.

En la primera revisión visual, Maven aprobó 15 pruebas JUnit. Con H2 en memoria aprobaron 36 pruebas Jest, los ocho recorridos Playwright y la [prueba de acceso y menú](../../pruebas/e2e/menu.cjs). En Edge se comprobó el inicio de sesión a 390 px sin desbordamiento horizontal.

La revisión de la bienvenida restauró los estilos de acceso. La maqueta cargó por HTTP y se revisó la bienvenida en Edge a 1440 y 390 px, sin desbordamiento a 390 px. Volvieron a pasar 15 pruebas JUnit, 36 de Jest, los ocho recorridos Playwright y la prueba del menú con H2 en memoria.

Por preferencia del usuario, se retiró la maqueta y se restauraron las reglas de bienvenida del respaldo `respaldo/antes-ui-3d`. Se volvió a generar el JAR y pasó la prueba de acceso y menú con H2 en memoria.
