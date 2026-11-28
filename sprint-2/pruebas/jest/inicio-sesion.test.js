const { baseUrl, iniciar, encabezados } = require('./sesion');
const { randomUUID } = require('node:crypto');

jest.setTimeout(15000);

test('la página principal redirige al formulario sin una sesión', async () => {
  const respuesta = await fetch(baseUrl, { redirect: 'manual' });
  expect(respuesta.status).toBe(302);
  expect(respuesta.headers.get('Location')).toMatch(/\/login\.html$/);
});

test('el formulario rechaza una contraseña incorrecta', async () => {
  const { acceso } = await iniciar('finanzas', 'clave-incorrecta');
  expect(acceso.headers.get('Location')).toMatch(/\/login\.html\?error$/);
});

test('establece sesión, exige CSRF y permite cerrar sesión', async () => {
  const sesion = await iniciar('finanzas', process.env.CONSTRUCTORA_CLAVE_FINANZAS);
  const vista = await fetch(baseUrl + '/sesion', { headers: encabezados(sesion) });
  expect(await vista.json()).toEqual({ usuario: 'finanzas', rol: 'FINANZAS' });
  const portada = await fetch(baseUrl, { headers: encabezados(sesion) });
  expect(portada.status).toBe(200);
  expect(await portada.text()).toContain('Gestión y valorización de obras privadas');
  const resumen = await fetch(baseUrl + '/api/reportes/panel', { headers: encabezados(sesion) });
  expect(resumen.status).toBe(403);
  const sinCsrf = await fetch(baseUrl + '/api/valorizaciones/calculo', {
    method: 'POST',
    headers: { Cookie: sesion.cookie },
  });
  expect(sinCsrf.status).toBe(403);
  const salida = await fetch(baseUrl + '/logout', {
    method: 'POST',
    headers: encabezados(sesion),
    redirect: 'manual',
  });
  expect(salida.headers.get('Location')).toMatch(/\/login\.html\?salida$/);
  const despues = await fetch(baseUrl + '/api/valorizaciones/1', { headers: encabezados(sesion) });
  expect(despues.status).toBe(401);
});

test('el administrador crea y desactiva una cuenta, y su sesión pierde acceso', async () => {
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const usuario = 'prueba-' + randomUUID();
  const clave = randomUUID();
  const headers = { ...encabezados(admin), 'Content-Type': 'application/json' };
  const datos = { usuario, clave, rol: 'FINANZAS' };
  const crear = () => fetch(baseUrl + '/api/usuarios', {
    method: 'POST', headers, body: JSON.stringify(datos),
  });

  const alta = await crear();
  expect(alta.status).toBe(201);
  expect(await alta.json()).toEqual({ usuario, rol: 'FINANZAS', activa: true });
  expect((await crear()).status).toBe(409);
  const lista = await fetch(baseUrl + '/api/usuarios', { headers });
  expect(await lista.json()).toContainEqual({ usuario, rol: 'FINANZAS', activa: true });

  const operativa = await iniciar(usuario, clave);
  const propia = await fetch(baseUrl + '/api/usuarios/' + usuario, {
    method: 'PUT',
    headers: { ...encabezados(operativa), 'Content-Type': 'application/json' },
    body: JSON.stringify({ rol: 'PROYECTOS', activa: true }),
  });
  expect(propia.status).toBe(403);
  const cambio = await fetch(baseUrl + '/api/usuarios/' + usuario, {
    method: 'PUT', headers, body: JSON.stringify({ rol: 'FINANZAS', activa: false }),
  });
  expect(cambio.status).toBe(204);
  const antigua = await fetch(baseUrl + '/api/valorizaciones/1', { headers: encabezados(operativa) });
  expect(antigua.status).toBe(401);
  const reintento = await iniciar(usuario, clave);
  expect(reintento.acceso.headers.get('Location')).toMatch(/\/login\.html\?error$/);
  const actualizar = (rol, activa) => fetch(baseUrl + '/api/usuarios/' + usuario, {
    method: 'PUT', headers, body: JSON.stringify({ rol, activa }),
  });
  expect((await actualizar('FINANZAS', true)).status).toBe(204);
  const reactivada = await iniciar(usuario, clave);
  expect((await actualizar('PROYECTOS', true)).status).toBe(204);
  expect((await actualizar('FINANZAS', true)).status).toBe(204);
  const anteriorAlCambio = await fetch(baseUrl + '/api/valorizaciones/1', { headers: encabezados(reactivada) });
  expect(anteriorAlCambio.status).toBe(401);
});
