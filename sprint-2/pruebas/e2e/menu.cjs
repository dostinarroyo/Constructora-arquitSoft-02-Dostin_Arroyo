const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { baseUrl } = require('../jest/sesion');

async function probarMenu() {
  const navegador = await chromium.launch({
    channel: process.env.CONSTRUCTORA_CANAL_NAVEGADOR || (process.platform === 'win32' ? 'msedge' : 'chromium')
  });
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    await pagina.goto(baseUrl + '/login.html');
    await pagina.locator('#usuario-acceso').fill('proyectos');
    await pagina.locator('#clave-acceso').fill(process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
    const verClave = pagina.locator('#mostrar-clave');
    await verClave.click();
    assert.equal(await pagina.locator('#clave-acceso').getAttribute('type'), 'text');
    await verClave.click();
    await pagina.locator('#entrar-acceso').click();
    await pagina.locator('#inicio').waitFor();

    const menu = pagina.locator('#menu-lateral');
    const proyectos = menu.getByRole('link', { name: 'Proyectos', exact: true });
    const reportes = menu.getByRole('link', { name: 'Reportes', exact: true });
    assert.equal(await menu.getByRole('link', { name: 'Usuarios y roles' }).count(), 0);
    assert.equal(await menu.getByText('Documentación API').count(), 0);
    assert.equal((await pagina.request.get(baseUrl + '/swagger.html')).status(), 200);

    const origen = await pagina.evaluate(() => performance.timeOrigin);
    await proyectos.click();
    await pagina.locator('#proyectos').waitFor();
    await menu.getByRole('button', { name: 'Contraer menú' }).click();
    await pagina.waitForFunction(() => Math.round(document.querySelector('#menu-lateral').getBoundingClientRect().width) === 72);
    assert.equal(await proyectos.getAttribute('aria-current'), 'page');
    await reportes.focus();
    await pagina.locator('#etiqueta-menu').filter({ hasText: 'Reportes' }).waitFor();
    await reportes.press('Enter');
    await pagina.locator('#reportes').waitFor();
    assert.equal(await pagina.evaluate(() => performance.timeOrigin), origen);
    await pagina.reload();
    await menu.getByRole('button', { name: 'Expandir menú' }).waitFor();
    assert.equal(await reportes.getAttribute('aria-current'), 'page');

    await pagina.setViewportSize({ width: 390, height: 844 });
    const abrir = pagina.getByRole('button', { name: 'Abrir menú' });
    await abrir.click();
    await menu.getByRole('button', { name: 'Cerrar menú' }).waitFor();
    await pagina.keyboard.press('Escape');
    assert.equal(await abrir.getAttribute('aria-expanded'), 'false');
    assert.equal(await abrir.evaluate(boton => boton === document.activeElement), true);
    await abrir.click();
    await proyectos.click();
    await pagina.locator('#proyectos').waitFor();
    assert.equal(await abrir.getAttribute('aria-expanded'), 'false');
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth), 390);

    await pagina.setViewportSize({ width: 1440, height: 900 });
    await menu.getByRole('button', { name: 'Expandir menú' }).click();
    await pagina.waitForFunction(() => Math.round(document.querySelector('#menu-lateral').getBoundingClientRect().width) === 260);
    assert.equal(await proyectos.getAttribute('aria-current'), 'page');
  } finally {
    await navegador.close();
  }
}

probarMenu().then(() => console.log('Acceso, menú adaptable, teclado y persistencia verificados.'))
  .catch(error => { console.error(error); process.exitCode = 1; });
