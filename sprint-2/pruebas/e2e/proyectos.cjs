const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright-core');
const { baseUrl, iniciar, encabezados } = require('../jest/sesion');

async function entrar(pagina, usuario, clave) {
  await pagina.goto(baseUrl + '/login.html');
  await pagina.locator('#usuario-acceso').fill(usuario);
  await pagina.locator('#clave-acceso').fill(clave);
  await pagina.locator('#entrar-acceso').click();
  await pagina.waitForURL('**/#inicio');
  await pagina.locator('.menu-modulos a[href="#proyectos"]').click();
  await pagina.locator('#total-obras').filter({ hasNotText: '—' }).waitFor();
}

async function probar() {
  if (!process.env.CONSTRUCTORA_URL || !process.env.CONSTRUCTORA_CLAVE_PROYECTOS) {
    throw new Error('Configura la URL y las credenciales de una instancia de pruebas.');
  }
  const canal = process.env.CONSTRUCTORA_CANAL_NAVEGADOR || (process.platform === 'win32' ? 'msedge' : 'chromium');
  const navegador = await chromium.launch({ channel: canal });
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 950 } });
    await entrar(pagina, 'proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
    const totalAntes = Number(await pagina.locator('#total-obras').textContent());
    await pagina.getByRole('button', { name: 'Nuevo proyecto' }).click();
    const alta = pagina.locator('#alta-obra');
    const nombre = 'Obra E2E ' + randomUUID();
    for (const [campo, valor] of Object.entries({
      nombre, tipo: 'Edificación', cliente: 'Cliente de ensayo', ubicacion: 'Ayacucho',
      responsable: 'Residente de ensayo', inicio: '2026-11-20', finEstimado: '2026-10-20',
      descripcion: 'Verificación automatizada del flujo de proyectos.', presupuestoContractual: '123456.78'
    })) await alta.locator('[name="' + campo + '"]').fill(valor);
    await alta.locator('[name="foto"]').setInputFiles('src/main/resources/static/portada-recursos.webp');
    await alta.getByRole('button', { name: 'Registrar proyecto' }).click();
    await alta.getByText('El fin estimado debe ser igual o posterior al inicio.').waitFor();
    await alta.locator('[name="finEstimado"]').fill('2027-03-01');
    await alta.getByRole('button', { name: 'Registrar proyecto' }).click();
    await pagina.getByText('Proyecto registrado.').waitFor();
    assert.equal(Number(await pagina.locator('#total-obras').textContent()), totalAntes + 1);
    await pagina.locator('#buscar-proyecto').fill(nombre);
    const fila = pagina.locator('#tabla-proyectos tbody tr');
    assert.equal(await fila.count(), 1);
    await fila.locator('img').waitFor();
    await fila.getByText('Ayacucho').waitFor();
    await pagina.getByText('Mostrando 1–1 de 1 proyecto').waitFor();
    await fila.getByRole('button', { name: 'Editar ' + nombre }).click();
    await pagina.locator('#detalle-obra [name="estado"]').selectOption('EN_EJECUCION');
    await pagina.getByRole('button', { name: 'Guardar cambios' }).click();
    await pagina.getByText('Proyecto actualizado.').waitFor();
    await pagina.locator('#filtro-proyecto').selectOption('EN_EJECUCION');
    await fila.getByRole('button', { name: 'Ver ' + nombre }).click();
    const detalle = pagina.locator('#dialogo-proyecto');
    await detalle.getByText('Cliente de ensayo').waitFor();
    await detalle.getByText('Presupuesto contractual inicial').waitFor();
    await detalle.getByText('Equipos asignados').waitFor();
    assert.equal(await detalle.locator('#valorizaciones-proyecto').isVisible(), false);
    assert.equal(await detalle.locator('#avance-resumen').textContent(), '0 %');
    await detalle.getByRole('link', { name: /Gestionar actividades/ }).click();
    await pagina.waitForURL('**/#actividades');
    assert.equal(await pagina.locator('#obra-actividades').textContent(), nombre);
    const altaActividad = pagina.locator('#alta-actividad');
    for (const tarea of ['Cimentación', 'Estructura']) {
      await pagina.getByRole('button', { name: 'Nueva actividad' }).click();
      await altaActividad.locator('[name="nombre"]').fill(tarea);
      await altaActividad.locator('[name="responsable"]').fill('Responsable de ensayo');
      await altaActividad.locator('[name="descripcion"]').fill('Actividad de la prueba de proyectos');
      await altaActividad.locator('[name="inicio"]').fill('2026-11-20');
      await altaActividad.locator('[name="fin"]').fill('2027-01-10');
      await altaActividad.getByRole('button', { name: 'Guardar actividad' }).click();
      await pagina.locator('#lista-actividades').getByText(tarea, { exact: true }).waitFor();
    }
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.locator('.menu-modulos a[href="#proyectos"]').click();
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth), 390);
    await fila.getByRole('button', { name: 'Ver ' + nombre }).click();
    await detalle.locator('#grafico-actividades-proyecto').waitFor();
    assert.equal(await detalle.locator('#total-actividades').textContent(), '2');
    await detalle.getByRole('button', { name: 'Cerrar' }).click();
    await probarArchivo(navegador, pagina);
    await pagina.close();
  } finally {
    await navegador.close();
  }
  console.log('Playwright verificó ficha, foto, fechas, filtros, edición, detalle, gráfico, paginación y archivado por rol.');
}

async function probarArchivo(navegador, pagina) {
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const clave = randomUUID();
  for (const rol of ['GERENCIA', 'REVISION']) {
    const usuario = 'e2e-' + rol.toLowerCase() + '-' + randomUUID();
    const respuesta = await fetch(baseUrl + '/api/usuarios', {
      method: 'POST', headers: { ...encabezados(admin), 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, clave, rol }),
    });
    assert.equal(respuesta.status, 201);
    await probarAccesoArchivo(navegador, pagina, proyectos, { usuario, clave, rol });
  }
}

async function probarAccesoArchivo(navegador, pagina, proyectos, cuenta) {
  const otraPagina = await navegador.newPage({ viewport: { width: 1440, height: 950 } });
  try {
    if (cuenta.rol === 'REVISION') {
      await entrar(otraPagina, cuenta.usuario, cuenta.clave);
      assert.equal(await otraPagina.locator('#nuevo-proyecto').isVisible(), false);
      assert.equal(await otraPagina.locator('#historial-archivo').isVisible(), false);
      assert.equal(await otraPagina.locator('#tabla-proyectos .accion-archivo').count(), 0);
      const fila = otraPagina.locator('#tabla-proyectos tbody tr').first();
      await fila.getByRole('button', { name: /^Ver / }).click();
      await otraPagina.getByRole('link', { name: /Ir a Valorizaciones/ }).click();
      await otraPagina.waitForURL('**/#finanzas');
      assert.ok(await otraPagina.locator('#valorizacion [name=proyectoId]').inputValue());
      return;
    }
    const marca = 'Archivo E2E ' + randomUUID();
    for (let i = 0; i < 9; i++) {
      const respuesta = await fetch(baseUrl + '/api/proyectos', {
        method: 'POST', headers: { ...encabezados(proyectos), 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: marca + ' ' + i }),
      });
      assert.equal(respuesta.status, 201);
    }
    await pagina.reload();
    await pagina.locator('#buscar-proyecto').fill(marca);
    await pagina.getByText('Página 1 de 2').waitFor();
    assert.equal(await pagina.locator('#tabla-proyectos tbody tr').count(), 8);
    await pagina.getByRole('button', { name: 'Siguiente' }).click();
    await pagina.getByText('Página 2 de 2').waitFor();
    assert.equal(await pagina.locator('#tabla-proyectos tbody tr').count(), 1);
    await pagina.locator('#tabla-proyectos .accion-archivo').click();
    const nombre = await pagina.locator('#obra-archivo').textContent();
    await pagina.locator('#solicitar-archivo [name=motivo]').fill('Cierre E2E');
    await pagina.locator('#solicitar-archivo [name=confirmacion]').fill(nombre);
    await pagina.getByRole('button', { name: 'Enviar solicitud' }).click();
    await pagina.getByText('Solicitud de archivado enviada a Gerencia.').waitFor();
    await pagina.getByRole('button', { name: 'Solicitudes de archivado' }).click();
    await pagina.locator('#tabla-archivo tbody tr').filter({ hasText: nombre }).getByText('PENDIENTE').waitFor();
    assert.equal(await pagina.getByRole('button', { name: 'Resolver', exact: true }).count(), 0);
    await pagina.getByRole('button', { name: 'Proyectos registrados' }).click();

    await entrar(otraPagina, cuenta.usuario, cuenta.clave);
    assert.equal(await otraPagina.locator('#nuevo-proyecto').isVisible(), false);
    await otraPagina.getByRole('button', { name: 'Solicitudes de archivado' }).click();
    const solicitud = otraPagina.locator('#tabla-archivo tbody tr').filter({ hasText: nombre });
    await solicitud.getByRole('button', { name: 'Resolver' }).click();
    await otraPagina.locator('#resolver-archivo [name=observaciones]').fill('Aprobación E2E.');
    await otraPagina.getByRole('button', { name: 'Aprobar archivado' }).click();
    await solicitud.getByText('APROBADA').waitFor();
    await solicitud.getByRole('button', { name: 'Ver obra' }).click();
    await otraPagina.locator('#estado-resumen-proyecto').getByText('Archivado').waitFor();
  } finally {
    await otraPagina.close();
  }
}

probar().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
