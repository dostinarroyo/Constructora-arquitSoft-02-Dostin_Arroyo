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
  await pagina.locator('.menu-modulos a[href="#actividades"]').click();
}

async function probar() {
  if (!process.env.CONSTRUCTORA_URL || !process.env.CONSTRUCTORA_CLAVE_PROYECTOS) {
    throw Error('Configura una instancia y credenciales de prueba.');
  }
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const crear = (sesion, ruta, datos) => fetch(baseUrl + ruta, {
    method: 'POST', headers: { ...encabezados(sesion), 'Content-Type': 'application/json' }, body: JSON.stringify(datos),
  });
  const obras = [];
  for (const etiqueta of ['Andenes', 'Centro comunal']) {
    const respuesta = await crear(proyectos, '/api/proyectos', { nombre: etiqueta + ' ' + randomUUID() });
    assert.equal(respuesta.status, 201);
    obras.push(await respuesta.json());
  }
  const usuario = 'revision-actividades-' + randomUUID();
  const clave = randomUUID();
  assert.equal((await crear(admin, '/api/usuarios', { usuario, clave, rol: 'REVISION' })).status, 201);
  const canal = process.env.CONSTRUCTORA_CANAL_NAVEGADOR || (process.platform === 'win32' ? 'msedge' : 'chromium');
  const navegador = await chromium.launch({ channel: canal });
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 950 } });
    await entrar(pagina, 'proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
    const obra = pagina.locator('#obra-seguimiento');
    await obra.locator('option').filter({ hasText: obras[0].nombre }).waitFor({ state: 'attached' });
    await obra.selectOption(String(obras[0].id));
    await pagina.getByRole('button', { name: 'Nueva actividad' }).click();
    const ficha = pagina.locator('#alta-actividad');
    for (const [campo, valor] of Object.entries({ nombre: 'Cimentación', responsable: 'Ing. Residente',
      inicio: '2025-01-10', fin: '2025-01-28', descripcion: 'Programación de cimentación',
      partida: 'Concreto', unidad: 'm3', metradoProgramado: '25' })) {
      await ficha.locator('[name=' + campo + ']').fill(valor);
    }
    await ficha.getByRole('button', { name: 'Guardar actividad' }).click();
    const tabla = pagina.locator('#lista-actividades');
    await tabla.getByText('Cimentación').waitFor();
    await tabla.getByText('Atrasada').waitFor();
    await tabla.getByRole('button', { name: 'Editar Cimentación' }).click();
    await ficha.locator('[name=responsable]').fill('Ing. Torres');
    await ficha.getByRole('button', { name: 'Guardar actividad' }).click();
    await tabla.getByText('Ing. Torres').waitFor();
    await tabla.getByRole('button', { name: 'Registrar avance de Cimentación' }).click();
    const registro = pagina.locator('#registrar-avance-actividad');
    await registro.locator('[name=fecha]').fill('2025-01-17');
    await registro.locator('[name=avance]').fill('60');
    await registro.locator('[name=descripcion]').fill('Cimentación parcial');
    await registro.locator('[name=metrado]').fill('15');
    await registro.locator('[name=evidencia]').setInputFiles('src/main/resources/static/portada-recursos.webp');
    await registro.getByRole('button', { name: 'Registrar avance' }).click();
    await pagina.locator('#avance-obra-actividad').getByText('60 %').waitFor();
    await pagina.getByRole('button', { name: 'Cronograma' }).click();
    await pagina.locator('.gantt-barra').getByText('60 %').waitFor();
    await pagina.locator('#escala-actividad').selectOption('semana');
    assert.ok(await pagina.locator('.gantt-escala span').count() > 1);
    await pagina.getByRole('button', { name: 'Historial', exact: true }).click();
    await pagina.locator('#historial-actividades img').waitFor();
    await pagina.getByRole('button', { name: 'Seguimiento de avances' }).click();
    await pagina.locator('#actividad-seguimiento').getByText('Cimentación').waitFor();
    await pagina.getByRole('button', { name: 'Actividades registradas' }).click();
    await obra.selectOption(String(obras[1].id));
    await pagina.getByText('Sin actividades para mostrar').waitFor();
    await pagina.locator('#obra-actividades').getByText(obras[1].nombre).waitFor();
    await obra.selectOption(String(obras[0].id));
    await tabla.getByText('Cimentación').waitFor();
    await pagina.locator('#buscar-actividad').fill('ACT-');
    await tabla.getByText('Cimentación').waitFor();
    await pagina.locator('#filtrar-actividad').selectOption('Completada');
    await pagina.getByText('Sin actividades para mostrar').waitFor();
    await pagina.locator('#filtrar-actividad').selectOption('');
    await tabla.getByText('Cimentación').waitFor();
    await pagina.locator('#buscar-actividad').fill('');
    await pagina.locator('#buscar-actividad').blur();
    if (process.env.CONSTRUCTORA_CAPTURA_ACTIVIDADES) {
      await pagina.screenshot({ path: process.env.CONSTRUCTORA_CAPTURA_ACTIVIDADES, fullPage: true });
    }
    await pagina.setViewportSize({ width: 390, height: 844 });
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth), 390);
    const lectura = await navegador.newPage();
    await entrar(lectura, usuario, clave);
    await lectura.locator('#obra-seguimiento').selectOption(String(obras[0].id));
    await lectura.locator('#lista-actividades').getByText('Cimentación').waitFor();
    assert.equal(await lectura.getByRole('button', { name: 'Nueva actividad' }).isVisible(), false);
    assert.equal(await lectura.getByRole('button', { name: 'Editar Cimentación' }).count(), 0);
    const finanzas = await navegador.newPage();
    await finanzas.goto(baseUrl + '/login.html');
    await finanzas.locator('#usuario-acceso').fill('finanzas');
    await finanzas.locator('#clave-acceso').fill(process.env.CONSTRUCTORA_CLAVE_FINANZAS);
    await finanzas.locator('#entrar-acceso').click();
    await finanzas.locator('.menu-modulos a[href="#finanzas"]').click();
    await finanzas.locator('#fin-legadas').evaluate(details => { details.open = true; });
    await finanzas.locator('#fin-calculo-legado > summary').click();
    const valorizar = finanzas.locator('#valorizacion');
    await valorizar.locator('[name=proyectoId]').selectOption(String(obras[0].id));
    await valorizar.locator('[name=inicioPeriodo]').fill('2025-01-01');
    await valorizar.locator('[name=finPeriodo]').fill('2025-01-31');
    await valorizar.getByRole('button', { name: 'Cargar metrados de actividades' }).click();
    await valorizar.getByText('Metrados incorporados.', { exact: false }).waitFor();
    assert.equal(await valorizar.locator('[name=metradoEjecutado]').inputValue(), '15');
  } finally {
    await navegador.close();
  }
  console.log('Edge verificó selección, ficha, avance, evidencia, Gantt, historial, filtros, móvil y lectura por rol.');
}

probar().catch(error => { console.error(error); process.exitCode = 1; });
