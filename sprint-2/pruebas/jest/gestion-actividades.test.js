const { randomInt, randomUUID } = require('node:crypto');
const { baseUrl, iniciar, encabezados } = require('./sesion');

jest.setTimeout(20000);

function api(sesion, ruta, method = 'GET', datos) {
  return fetch(baseUrl + ruta, {
    method, headers: { ...encabezados(sesion), 'Content-Type': 'application/json' },
    body: datos && JSON.stringify(datos),
  });
}

async function cuenta(admin, rol) {
  const usuario = 'actividad-' + randomUUID();
  const clave = randomUUID();
  expect((await api(admin, '/api/usuarios', 'POST', { usuario, clave, rol })).status).toBe(201);
  return iniciar(usuario, clave);
}

test('gestiona ficha, historial, correcciones, avance de obra y metrados por período', async () => {
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const finanzas = await iniciar('finanzas', process.env.CONSTRUCTORA_CLAVE_FINANZAS);
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const revision = await cuenta(admin, 'REVISION');
  const gerencia = await cuenta(admin, 'GERENCIA');
  const personal = await cuenta(admin, 'PERSONAL');
  const crearObra = async () => (await (await api(proyectos, '/api/proyectos', 'POST',
    { nombre: 'Gestión de actividades ' + randomUUID() })).json()).id;
  const obra = await crearObra();
  const otra = await crearObra();
  const raiz = '/api/proyectos/' + obra;
  const ruta = raiz + '/actividades';
  const ficha = { descripcion: 'Recepción del frente', responsable: 'Residente', inicio: '2025-01-01',
    fin: '2025-02-01', partida: 'Concreto', unidad: 'm3', metradoProgramado: 25.125 };
  const alta = { nombre: 'Estructura de prueba', ficha };
  expect((await api(revision, ruta, 'POST', alta)).status).toBe(403);
  expect((await api(proyectos, ruta, 'POST', { ...alta, ficha: { ...ficha, fin: '2024-01-01' } })).status).toBe(400);
  const respuesta = await api(proyectos, ruta, 'POST', alta);
  expect(respuesta.status).toBe(201);
  const { id } = await respuesta.json();
  const actividad = ruta + '/' + id;
  expect((await api(revision, '/api/proyectos/' + otra + '/actividades/' + id)).status).toBe(404);
  expect(await (await api(revision, actividad)).json()).toMatchObject(alta);
  expect((await api(proyectos, actividad, 'PUT', { ...alta, nombre: 'Estructura editada' })).status).toBe(200);
  const avance = { avance: 60, fecha: '2025-01-10', descripcion: 'Frente habilitado', metrado: 12.125 };
  expect((await api(revision, actividad + '/avance', 'PUT', avance)).status).toBe(403);
  expect((await api(proyectos, actividad + '/avance', 'PUT', avance)).status).toBe(200);
  expect(await (await api(proyectos, raiz)).json()).toMatchObject({ avance: 60, estado: 'EN_EJECUCION' });
  expect((await api(proyectos, actividad + '/avance', 'PUT', { ...avance, avance: 50 })).status).toBe(400);
  expect((await api(proyectos, actividad + '/avance', 'PUT', {
    ...avance, avance: 50, metrado: 10, observaciones: 'Corrección de medición'
  })).status).toBe(200);
  expect((await api(proyectos, actividad, 'PUT', { ...alta, ficha: { ...ficha, partida: 'Otra partida' } })).status).toBe(409);
  const partidas = ruta + '/partidas?desde=2025-01-01&hasta=2025-01-31';
  expect(await (await api(finanzas, partidas)).json()).toEqual([{ partida: 'Concreto', unidad: 'm3', metradoEjecutado: 10 }]);
  expect((await api(proyectos, partidas)).status).toBe(403);
  expect(await (await api(revision, ruta + '/historial')).json()).toEqual(expect.arrayContaining([
    expect.objectContaining({ operacion: 'CORRECCION', anterior: '60', actualizado: '50', actor: 'proyectos' }),
    expect.objectContaining({ operacion: 'EDICION', actividadId: id }),
  ]));
  const otroHistorial = '/api/proyectos/' + otra + '/actividades/historial';
  expect(await (await api(revision, otroHistorial)).json()).toEqual([]);
  const solicitar = url => api(proyectos, url + '/archivo', 'POST', { observaciones: 'Solicitud de prueba' });
  const aprobar = url => api(gerencia, url + '/archivo', 'PUT', { decision: 'APROBADA', observaciones: 'Resolución de prueba' });
  expect((await solicitar(actividad)).status).toBe(200);
  expect((await aprobar(actividad)).status).toBe(409);
  const asignada = await (await api(proyectos, ruta, 'POST', { nombre: 'Tarea con cuadrilla' })).json();
  const trabajador = await (await api(personal, '/api/personal', 'POST', {
    nombres: 'Persona de', apellidos: 'Prueba', dni: String(randomInt(10000000, 99999999)), cargo: 'Obra', activo: true,
  })).json();
  expect((await api(proyectos, '/api/personal/asignaciones', 'POST', {
    trabajadorId: trabajador.id, proyectoId: obra, actividadId: asignada.id,
  })).status).toBe(201);
  const urlAsignada = ruta + '/' + asignada.id;
  expect((await solicitar(urlAsignada)).status).toBe(200);
  expect((await aprobar(urlAsignada)).status).toBe(409);
  const sinAvance = await (await api(proyectos, ruta, 'POST', { ...alta, nombre: 'Tarea descartada' })).json();
  const url = ruta + '/' + sinAvance.id;
  expect((await solicitar(url)).status).toBe(200);
  expect((await api(revision, url + '/archivo', 'PUT', { decision: 'APROBADA', observaciones: 'Sin permiso' })).status).toBe(403);
  expect((await aprobar(url)).status).toBe(200);
  expect(await (await api(personal, ruta)).json()).toHaveLength(2);
  expect(await (await api(revision, url)).json()).toMatchObject({ archivo: 'APROBADA' });
  expect(await (await api(proyectos, raiz)).json()).toMatchObject({ avance: 25 });
});
