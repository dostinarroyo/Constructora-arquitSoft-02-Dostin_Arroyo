const { randomInt, randomUUID } = require('node:crypto');
const { baseUrl, iniciar, encabezados } = require('./sesion');

jest.setTimeout(20000);

const archivo = '/api/proyectos/archivo';
const solicitudes = archivo + '/solicitudes';

function api(sesion, ruta, metodo = 'GET', datos) {
  return fetch(baseUrl + ruta, {
    method: metodo,
    headers: { ...encabezados(sesion), 'Content-Type': 'application/json' },
    body: datos && JSON.stringify(datos),
  });
}

async function crearCuenta(admin, rol) {
  const usuario = rol.toLowerCase() + '-' + randomUUID();
  const clave = randomUUID();
  expect((await api(admin, '/api/usuarios', 'POST', { usuario, clave, rol })).status).toBe(201);
  return { usuario, clave, sesion: await iniciar(usuario, clave) };
}

test('solicita, rechaza y archiva sin perder historial ni ampliar permisos', async () => {
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const finanzas = await iniciar('finanzas', process.env.CONSTRUCTORA_CLAVE_FINANZAS);
  const { sesion: gerencia } = await crearCuenta(admin, 'GERENCIA');
  const { sesion: revision } = await crearCuenta(admin, 'REVISION');
  const { sesion: almacen } = await crearCuenta(admin, 'ALMACEN');
  const { sesion: personal } = await crearCuenta(admin, 'PERSONAL');
  const nombre = 'Obra para archivo ' + randomUUID();
  const { id } = await (await api(proyectos, '/api/proyectos', 'POST', { nombre })).json();
  const ruta = '/api/proyectos/' + id;
  const finanzasObra = '/api/finanzas/obras/' + id;
  const datos = { proyectoId: id, confirmacion: nombre, motivo: 'Cierre de obra de integración.' };
  const aprobar = { decision: 'APROBADA', observaciones: 'Se verificó el cierre.' };
  expect((await api(revision, solicitudes)).status).toBe(403);
  expect((await api(revision, solicitudes, 'POST', datos)).status).toBe(403);
  expect((await api(gerencia, solicitudes, 'POST', datos)).status).toBe(403);
  expect((await api(proyectos, ruta, 'DELETE')).status).toBe(405);
  expect((await api(proyectos, solicitudes, 'POST', { ...datos, confirmacion: nombre + ' ' })).status).toBe(400);
  const primeras = await Promise.all([1, 2].map(() => api(proyectos, solicitudes, 'POST', datos)));
  expect(primeras.map(respuesta => respuesta.status).sort()).toEqual([201, 409]);
  const primera = await primeras.find(respuesta => respuesta.status === 201).json();
  expect((await api(proyectos, solicitudes + '/' + primera.id, 'PUT', aprobar)).status).toBe(403);
  expect((await api(gerencia, solicitudes + '/' + primera.id, 'PUT', {
    decision: 'RECHAZADA', observaciones: 'Se mantiene operativa.'
  })).status).toBe(200);
  expect(await (await api(proyectos, ruta)).json()).toMatchObject({ archivado: false, estado: 'PLANIFICADO' });

  const actividad = await (await api(proyectos, ruta + '/actividades', 'POST', { nombre: 'Entrega' })).json();
  const equipo = await (await api(proyectos, '/api/equipos', 'POST', { nombre: 'Equipo para cierre', estado: 'DISPONIBLE' })).json();
  const rutaEquipo = '/api/equipos/' + equipo.id;
  expect((await api(proyectos, rutaEquipo, 'PUT', { nombre: equipo.nombre, estado: 'ASIGNADA', proyectoId: id })).status).toBe(200);
  const material = await (await api(almacen, '/api/materiales', 'POST', { nombre: 'Material para cierre', unidad: 'kg' })).json();
  const movimientos = '/api/materiales/' + material.id + '/movimientos';
  expect((await api(almacen, movimientos, 'POST', { tipo: 'ENTRADA', cantidad: 10 })).status).toBe(201);
  const salida = { tipo: 'SALIDA', cantidad: 1, proyectoId: id };
  expect((await api(almacen, movimientos, 'POST', salida)).status).toBe(201);
  const trabajador = await (await api(personal, '/api/personal', 'POST', {
    nombres: 'Persona', apellidos: 'Sintética', cargo: 'Obra', activo: true, dni: String(randomInt(10000000, 99999999))
  })).json();
  const asignacion = { trabajadorId: trabajador.id, proyectoId: id, actividadId: actividad.id };
  expect((await api(proyectos, '/api/personal/asignaciones', 'POST', asignacion)).status).toBe(201);
  expect((await api(finanzas, finanzasObra + '/presupuestos', 'POST', { importe: 5000, motivo: 'Presupuesto inicial' })).status).toBe(201);
  expect((await api(finanzas, finanzasObra + '/gastos', 'POST', { importe: 50, concepto: 'Cierre' })).status).toBe(201);
  const valorizacion = await (await api(finanzas, '/api/valorizaciones', 'POST', {
    proyectoId: id, inicioPeriodo: '2026-11-01', finPeriodo: '2026-11-30',
    partidas: [{ partida: 'Entrega', metradoEjecutado: 1, precioUnitario: 50 }]
  })).json();
  expect(await (await api(gerencia, archivo + '/obras/' + id + '/dependencias')).json()).toMatchObject({
    actividades: 1, actividadesPendientes: 1, equiposAsignados: 1, presupuestos: 1, gastos: 1, valorizaciones: 1,
    movimientos: 1, asignacionesPersonal: 1,
  });
  expect(await (await api(revision, ruta + '/recursos')).json())
    .toEqual({ movimientos: 1, asignacionesPersonal: 1, equiposAsignados: 1 });
  const siguiente = await (await api(proyectos, solicitudes, 'POST', datos)).json();
  const resolver = () => api(gerencia, solicitudes + '/' + siguiente.id, 'PUT', aprobar);
  expect((await resolver()).status).toBe(409);
  expect((await api(proyectos, ruta + '/actividades/' + actividad.id + '/avance', 'PUT', { avance: 100 })).status).toBe(200);
  expect((await resolver()).status).toBe(409);
  expect((await api(proyectos, rutaEquipo, 'PUT', { nombre: equipo.nombre, estado: 'DISPONIBLE' })).status).toBe(200);
  const resoluciones = await Promise.all([resolver(), resolver()]);
  expect(resoluciones.map(respuesta => respuesta.status).sort()).toEqual([200, 409]);
  expect(await (await api(gerencia, solicitudes)).json()).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: primera.id, estado: 'RECHAZADA' }),
    expect.objectContaining({ id: siguiente.id, estado: 'APROBADA', observaciones: aprobar.observaciones }),
  ]));
  expect((await (await api(proyectos, '/api/proyectos')).json()).map(obra => obra.id)).not.toContain(id);
  expect(await (await api(revision, ruta)).json()).toMatchObject({ archivado: true, avance: 100 });
  expect(await (await api(proyectos, ruta + '/actividades')).json()).toHaveLength(1);
  expect(await (await api(almacen, movimientos)).json()).toHaveLength(2);
  expect(await (await api(proyectos, '/api/personal/asignaciones')).json()).toEqual(
    expect.arrayContaining([expect.objectContaining(asignacion)]));
  expect((await api(almacen, movimientos, 'POST', salida)).status).toBe(400);
  expect((await api(proyectos, '/api/personal/asignaciones', 'POST', asignacion)).status).toBe(400);
  expect((await api(proyectos, rutaEquipo, 'PUT', { nombre: equipo.nombre, estado: 'ASIGNADA', proyectoId: id })).status).toBe(400);
  expect((await api(proyectos, ruta + '/actividades', 'POST', { nombre: 'Otra actividad' })).status).toBe(404);
  expect((await api(proyectos, ruta, 'PUT', { nombre, estado: 'FINALIZADO' })).status).toBe(404);
  expect((await api(finanzas, finanzasObra)).status).toBe(200);
  expect((await api(finanzas, finanzasObra + '/gastos', 'POST', { importe: 10, concepto: 'Posterior' })).status).toBe(404);
  expect((await api(finanzas, '/api/valorizaciones/' + valorizacion.id)).status).toBe(200);
});

test('el solicitante no resuelve su propia solicitud después de cambiar de rol', async () => {
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const cuenta = await crearCuenta(admin, 'PROYECTOS');
  const nombre = 'Obra sin autoaprobación ' + randomUUID();
  const { id } = await (await api(cuenta.sesion, '/api/proyectos', 'POST', { nombre })).json();
  const solicitud = await (await api(cuenta.sesion, solicitudes, 'POST', {
    proyectoId: id, confirmacion: nombre, motivo: 'Ensayo de identidad.',
  })).json();
  expect((await api(admin, '/api/usuarios/' + cuenta.usuario, 'PUT', { rol: 'GERENCIA', activa: true })).status).toBe(204);
  const gerencia = await iniciar(cuenta.usuario, cuenta.clave);
  expect((await api(gerencia, solicitudes + '/' + solicitud.id, 'PUT', {
    decision: 'APROBADA', observaciones: 'Decisión de la misma persona.',
  })).status).toBe(409);
});
