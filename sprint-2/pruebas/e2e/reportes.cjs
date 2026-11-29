const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright-core');
const { baseUrl, iniciar, encabezados } = require('../jest/sesion');

async function probar() {
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const ruta = '/api/reportes/centro';
  const pedir = (sesion, recurso, opciones = {}) => fetch(baseUrl + recurso, {
    ...opciones,
    headers: { ...encabezados(sesion), 'Content-Type': 'application/json' }
  });
  const alta = { usuario: 'reportes-' + randomUUID().slice(0, 8), clave: randomUUID(), rol: 'GERENCIA' };
  assert.equal((await pedir(admin, '/api/usuarios', { method: 'POST', body: JSON.stringify(alta) })).status, 201);
  assert.equal((await pedir(admin, ruta)).status, 403);
  assert.equal((await pedir(proyectos, ruta + '/valorizaciones')).status, 403);
  assert.equal((await pedir(proyectos, ruta + '/valorizaciones/1/partidas')).status, 403);
  assert.equal((await pedir(proyectos, ruta + '/valorizaciones/exportaciones/pdf')).status, 403);
  const nombre = 'Obra de prueba ' + randomUUID();
  const nueva = await pedir(proyectos, '/api/proyectos', { method: 'POST', body: JSON.stringify({ nombre }) });
  assert.equal(nueva.status, 201);
  const obra = await nueva.json();
  const gerente = await iniciar(alta.usuario, alta.clave);
  const catalogo = await (await pedir(gerente, ruta)).json();
  assert.equal(catalogo.categorias.length, 7);
  const consulta = ruta + '/proyectos?obra=' + obra.id;
  const reporte = await (await pedir(gerente, consulta)).json();
  assert.equal(reporte.total, 1);
  assert.equal(reporte.filas[0].datos[1], nombre);
  const exportar = formato => pedir(gerente, ruta + '/proyectos/exportaciones/' + formato + '?obra=' + obra.id);
  const csv = await exportar('csv');
  assert.equal(csv.status, 200);
  const contenido = await csv.text();
  assert.ok(contenido.includes(reporte.filas[0].datos.map(d => '"' + d.replaceAll('"', '""') + '"').join(',')));
  const excel = await exportar('excel');
  assert.equal(excel.status, 200);
  assert.match(await excel.text(), /<Workbook/);
  const pdf = await exportar('pdf');
  assert.equal(pdf.status, 200);
  assert.match(await pdf.text(), /^%PDF-1\.4/);
  assert.equal((await pedir(gerente, consulta + '&desde=2026-02-01&hasta=2026-01-01')).status, 400);
  const vacio = await (await pedir(gerente, consulta + '&estado=FINALIZADO')).json();
  assert.equal(vacio.total, 0);

  const navegador = await chromium.launch({
    channel: process.env.CONSTRUCTORA_CANAL_NAVEGADOR || (process.platform === 'win32' ? 'msedge' : 'chromium')
  });
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1672, height: 941 } });
    const errores = [];
    pagina.on('pageerror', error => errores.push(error.message));
    await pagina.goto(baseUrl + '/login.html');
    await pagina.locator('#usuario-acceso').fill(alta.usuario);
    await pagina.locator('#clave-acceso').fill(alta.clave);
    await pagina.locator('#entrar-acceso').click();
    await pagina.locator('.menu-modulos a[href="#reportes"]').click();
    await pagina.locator('#datos-reporte tbody').waitFor();
    assert.equal(await pagina.locator('#categorias-reportes button').count(), 7);
    await pagina.locator('#filtros-reporte select[name="obra"]').selectOption(String(obra.id));
    await pagina.getByRole('button', { name: 'Generar reporte' }).click();
    await pagina.locator('#pagina-reporte').filter({ hasText: 'Mostrando 1–1 de 1' }).waitFor();
    await pagina.locator('#datos-reporte').getByText(nombre, { exact: true }).waitFor();
    await pagina.locator('.exportar-centro summary').click();
    const descarga = pagina.waitForEvent('download');
    await pagina.getByRole('button', { name: 'Descargar CSV' }).click();
    assert.equal((await descarga).suggestedFilename(), 'constructorasys-proyectos.csv');
    if (process.env.CONSTRUCTORA_CAPTURA_REPORTES) {
      await pagina.locator('.exportar-centro summary').click();
      await pagina.screenshot({ path: process.env.CONSTRUCTORA_CAPTURA_REPORTES, fullPage: true });
    }
    assert.deepEqual(errores, []);
  } finally {
    await navegador.close();
  }
}

probar().then(() => console.log('Centro de reportes verificado en API y navegador.'))
  .catch(error => { console.error(error); process.exitCode = 1; });
