const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright-core');
const { baseUrl, iniciar, encabezados } = require('../jest/sesion');

async function entrar(pagina, usuario, clave) {
  await pagina.goto(baseUrl + '/login.html');
  await pagina.locator('#usuario-acceso').fill(usuario);
  await pagina.locator('#clave-acceso').fill(clave);
  await pagina.locator('#entrar-acceso').click();
  await pagina.locator('.menu-modulos a[href="#almacen"]').click();
  await pagina.locator('#mat-total').filter({ hasNotText: '—' }).waitFor();
}

async function probar() {
  if (!process.env.CONSTRUCTORA_URL || !process.env.CONSTRUCTORA_CLAVE_ADMIN) throw Error('Configura una instancia de pruebas.');
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const crear = (sesion, ruta, datos) => fetch(baseUrl + ruta, {
    method: 'POST', headers: { ...encabezados(sesion), 'Content-Type': 'application/json' }, body: JSON.stringify(datos),
  });
  const cuentas = {};
  for (const rol of ['ALMACEN', 'REVISION']) {
    const usuario = rol.toLowerCase() + '-' + randomUUID();
    const clave = randomUUID();
    assert.equal((await crear(admin, '/api/usuarios', { usuario, clave, rol })).status, 201);
    cuentas[rol] = [usuario, clave];
  }
  const obra = await (await crear(proyectos, '/api/proyectos', { nombre: 'Obra ensayo ' + randomUUID() })).json();
  const actividad = await (await crear(proyectos, '/api/proyectos/' + obra.id + '/actividades', { nombre: 'Cimentación' })).json();
  const navegador = await chromium.launch({ channel: process.env.CONSTRUCTORA_CANAL_NAVEGADOR || (process.platform === 'win32' ? 'msedge' : 'chromium') });
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 950 } });
    await entrar(pagina, ...cuentas.ALMACEN);
    await pagina.getByRole('button', { name: 'Nuevo material' }).click();
    const ficha = pagina.locator('#alta-material');
    const nombre = 'Fierro corrugado de prueba ' + randomUUID().slice(0, 8);
    for (const [campo, valor] of Object.entries({ nombre, unidad: 'varillas', categoria: 'Acero', especificaciones: '½ pulgada × 9 m', minimo: '8' })) {
      await ficha.locator('[name=' + campo + ']').fill(valor);
    }
    await ficha.getByRole('button', { name: 'Guardar material' }).click();
    await pagina.locator('#buscar-material').fill(nombre);
    const fila = pagina.locator('#inventario-materiales tr').filter({ hasText: nombre });
    await fila.getByText('Agotado').waitFor();
    const material = (await fila.locator('td').first().textContent()).replace('MAT-', '').replace(/^0+/, '');
    await pagina.locator('#acciones-almacen').getByRole('button', { name: 'Registrar entrada' }).click();
    const movimiento = pagina.locator('#movimiento-stock');
    await movimiento.locator('[name=materialId]').selectOption(material);
    await movimiento.locator('[name=cantidad]').fill('10');
    await movimiento.locator('[name=costoUnitario]').fill('35');
    await movimiento.getByRole('button', { name: 'Confirmar movimiento' }).click();
    await fila.getByText('Disponible').waitFor();
    await pagina.locator('#acciones-almacen').getByRole('button', { name: 'Registrar salida' }).click();
    await movimiento.locator('[name=materialId]').selectOption(material);
    await movimiento.locator('[name=proyectoId]').selectOption(String(obra.id));
    await movimiento.locator('[name=actividadId]').selectOption(String(actividad.id));
    await movimiento.locator('[name=contraparte]').fill('Residente');
    await movimiento.locator('[name=cantidad]').fill('4');
    pagina.once('dialog', dialogo => dialogo.dismiss());
    await movimiento.getByRole('button', { name: 'Confirmar movimiento' }).click();
    assert.equal(await movimiento.isVisible(), true);
    pagina.once('dialog', dialogo => dialogo.accept());
    await movimiento.getByRole('button', { name: 'Confirmar movimiento' }).click();
    await fila.getByText('Stock bajo').waitFor();
    if (process.env.CONSTRUCTORA_CAPTURA_ALMACEN) await pagina.screenshot({ path: process.env.CONSTRUCTORA_CAPTURA_ALMACEN, fullPage: true });
    await fila.getByRole('button', { name: 'Kardex de ' + nombre }).click();
    await pagina.locator('#historial-stock').getByText('Cimentación', { exact: true }).waitFor();
    const descarga = pagina.waitForEvent('download');
    await pagina.getByRole('button', { name: 'Exportar CSV' }).click();
    assert.equal((await descarga).suggestedFilename(), 'kardex-constructora.csv');
    await pagina.getByRole('button', { name: 'Consumo por obra' }).click();
    await pagina.locator('#obra-consumo-almacen').selectOption(String(obra.id));
    await pagina.getByText(/Neto 4 varillas/).waitFor();
    await pagina.getByRole('button', { name: 'Inventario', exact: true }).click();
    await pagina.locator('#acciones-almacen').getByRole('button', { name: 'Registrar salida' }).click();
    await movimiento.locator('[name=materialId]').selectOption(material);
    await movimiento.locator('[name=proyectoId]').selectOption(String(obra.id));
    await movimiento.locator('[name=contraparte]').fill('Residente');
    await movimiento.locator('[name=cantidad]').fill('6');
    pagina.once('dialog', dialogo => dialogo.accept());
    await movimiento.getByRole('button', { name: 'Confirmar movimiento' }).click();
    await fila.getByText('Agotado').waitFor();
    await pagina.setViewportSize({ width: 390, height: 844 });
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth), 390);
    const lectura = await navegador.newPage();
    await entrar(lectura, ...cuentas.REVISION);
    assert.equal(await lectura.getByRole('button', { name: 'Nuevo material' }).count(), 0);
    await lectura.getByRole('button', { name: 'Kardex', exact: true }).click();
    await lectura.locator('#historial-stock').getByText(nombre).first().waitFor();
  } finally { await navegador.close(); }
  console.log('Edge verificó inventario, estados de stock, recepción por actividad, Kardex, CSV, entregas y permisos.');
}

probar().catch(error => { console.error(error); process.exitCode = 1; });
