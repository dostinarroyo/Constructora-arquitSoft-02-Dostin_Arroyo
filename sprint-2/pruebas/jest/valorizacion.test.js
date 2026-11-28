const { baseUrl, iniciar, encabezados } = require('./sesion');
let finanzas;
let proyectos;

beforeAll(async () => {
  const sesionFinanzas = await iniciar('finanzas', process.env.CONSTRUCTORA_CLAVE_FINANZAS);
  const sesionProyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  expect(sesionFinanzas.acceso.headers.get('Location')).toMatch(/\/$/);
  expect(sesionProyectos.acceso.headers.get('Location')).toMatch(/\/$/);
  finanzas = encabezados(sesionFinanzas);
  proyectos = encabezados(sesionProyectos);
});
const solicitud = {
  proyectoId: 1,
  inicioPeriodo: '2026-11-01',
  finPeriodo: '2026-11-30',
  partidas: [
    { partida: 'Partida en m²', metradoEjecutado: '10', precioUnitario: '25' },
    { partida: 'Partida en m³', metradoEjecutado: '4', precioUnitario: '80' },
  ],
};

function calcular(datos) {
  return fetch(baseUrl + '/api/valorizaciones/calculo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...finanzas },
    body: JSON.stringify(datos),
  });
}

test('devuelve el desglose y el total del período', async () => {
  const respuesta = await calcular(solicitud);
  expect(respuesta.status).toBe(200);
  expect(await respuesta.json()).toMatchObject({
    proyectoId: 1,
    partidas: [{ importe: '250' }, { importe: '320' }],
    importeTotal: '570',
  });
});

test.each([
  { partidas: [] },
  { finPeriodo: '2026-10-31' },
  { proyectoId: 0 },
  { partidas: [{ ...solicitud.partidas[0], metradoEjecutado: '-1' }] },
])('rechaza entradas inválidas', async cambios => {
  const respuesta = await calcular({ ...solicitud, ...cambios });
  expect(respuesta.status).toBe(400);
  expect(await respuesta.json()).toHaveProperty('mensaje');
});

test('sirve la interfaz y el contrato OpenAPI', async () => {
  const interfaz = await fetch(baseUrl, { headers: finanzas });
  expect(interfaz.status).toBe(200);
  expect(await interfaz.text()).toContain('Calcular valorización');
  const contrato = await fetch(baseUrl + '/openapi.yaml', { headers: finanzas });
  expect(contrato.status).toBe(200);
  expect(await contrato.text()).toContain('/api/valorizaciones/calculo');
});

test('guarda el desglose y permite consultarlo por número', async () => {
  const alta = await fetch(baseUrl + '/api/proyectos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...proyectos },
    body: JSON.stringify({ nombre: 'Obra de integración' }),
  });
  expect(alta.status).toBe(201);
  const obra = await alta.json();
  const catalogo = await fetch(baseUrl + '/api/proyectos', { headers: finanzas });
  expect(await catalogo.json()).toContainEqual(obra);

  const guardado = await fetch(baseUrl + '/api/valorizaciones', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...finanzas },
    body: JSON.stringify({ ...solicitud, proyectoId: obra.id }),
  });
  expect(guardado.status).toBe(201);
  const registro = await guardado.json();
  expect(registro.valorizacion.proyectoId).toBe(obra.id);
  expect(registro.valorizacion.importeTotal).toBe('570');
  expect(registro.valorizacion.partidas[0]).toMatchObject({
    metradoEjecutado: '10',
    precioUnitario: '25',
    importe: '250',
  });
  const consulta = await fetch(baseUrl + guardado.headers.get('Location'), { headers: finanzas });
  expect(consulta.status).toBe(200);
  expect(await consulta.json()).toEqual(registro);

  const rechazo = await fetch(baseUrl + '/api/valorizaciones', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...solicitud, proyectoId: obra.id }),
  });
  expect(rechazo.status).toBe(401);
  const siguiente = await fetch(baseUrl + '/api/valorizaciones/' + (registro.id + 1), { headers: finanzas });
  expect(siguiente.status).toBe(404);
  const privado = await fetch(baseUrl + guardado.headers.get('Location'));
  expect(privado.status).toBe(401);
  expect(await privado.text()).not.toContain('valorizacion');
});

test('rechaza guardar para una obra que no está registrada', async () => {
  const respuesta = await fetch(baseUrl + '/api/valorizaciones', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...finanzas },
    body: JSON.stringify({ ...solicitud, proyectoId: '9223372036854775807' }),
  });
  expect(respuesta.status).toBe(400);
});

test('devuelve 404 al consultar un registro inexistente', async () => {
  const respuesta = await fetch(baseUrl + '/api/valorizaciones/9223372036854775807', { headers: finanzas });
  expect(respuesta.status).toBe(404);
});

test.each([
  ['POST', '/api/valorizaciones/calculo'],
  ['POST', '/api/valorizaciones'],
  ['GET', '/api/valorizaciones/1'],
])('protege %s %s con el rol Finanzas', async (method, ruta) => {
  const anonima = await fetch(baseUrl + ruta, { method });
  expect(anonima.status).toBe(401);
  const otroRol = await fetch(baseUrl + ruta, { method, headers: proyectos });
  expect(otroRol.status).toBe(403);
});
