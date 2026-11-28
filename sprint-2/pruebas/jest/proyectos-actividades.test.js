const { baseUrl, iniciar, encabezados } = require('./sesion');
const { randomUUID } = require('node:crypto');

function llamar(sesion, ruta, metodo = 'GET', datos) {
  return fetch(baseUrl + ruta, {
    method: metodo,
    headers: { ...encabezados(sesion), 'Content-Type': 'application/json' },
    body: datos && JSON.stringify(datos),
  });
}

test('gestiona una obra y calcula el avance a partir de sus actividades', async () => {
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const alta = await llamar(proyectos, '/api/proyectos', 'POST', { nombre: 'Obra de seguimiento' });
  expect(alta.status).toBe(201);
  const { id } = await alta.json();
  const ruta = '/api/proyectos/' + id;
  expect(await (await llamar(proyectos, ruta)).json()).toMatchObject({ estado: 'PLANIFICADO', avance: 0 });
  const cambio = await llamar(proyectos, ruta, 'PUT', { nombre: 'Obra renombrada', estado: 'EN_EJECUCION' });
  expect(await cambio.json()).toMatchObject({ id, nombre: 'Obra renombrada', estado: 'EN_EJECUCION' });

  const actividades = ruta + '/actividades';
  for (const [nombre, avance] of [['Cimentación', 20], ['Estructura', 80]]) {
    const altaActividad = await llamar(proyectos, actividades, 'POST', { nombre });
    expect(altaActividad.status).toBe(201);
    const actividad = await altaActividad.json();
    const actualiza = actividades + '/' + actividad.id + '/avance';
    expect((await llamar(proyectos, actualiza, 'PUT', { avance: 101 })).status).toBe(400);
    const guardado = await llamar(proyectos, actualiza, 'PUT', { avance });
    expect(await guardado.json()).toMatchObject({ nombre, avance });
  }

  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const usuario = 'gerencia-' + randomUUID();
  const clave = randomUUID();
  expect((await llamar(admin, '/api/usuarios', 'POST', { usuario, clave, rol: 'GERENCIA' })).status).toBe(201);
  const gerencia = await iniciar(usuario, clave);
  expect(await (await llamar(gerencia, ruta)).json()).toMatchObject({ avance: 50 });
  expect(await (await llamar(gerencia, actividades)).json()).toHaveLength(2);
  expect((await llamar(gerencia, actividades, 'POST', { nombre: 'Restringida' })).status).toBe(403);
  expect((await llamar(proyectos, '/api/proyectos/9223372036854775807/actividades')).status).toBe(404);
});

test('persiste la ficha sin romper las ediciones antiguas y valida las fechas', async () => {
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const finanzas = await iniciar('finanzas', process.env.CONSTRUCTORA_CLAVE_FINANZAS);
  const ficha = {
    tipo: 'Edificación', cliente: 'Cliente de prueba', ubicacion: 'Ayacucho',
    inicio: '2026-10-01', finEstimado: '2027-01-15',
    responsable: 'Responsable de prueba', descripcion: 'Obra sintética de integración',
    presupuestoContractual: 123456.78
  };
  const solicitud = { nombre: 'Prueba de ficha', ficha };
  expect((await llamar(finanzas, '/api/proyectos', 'POST', solicitud)).status).toBe(403);
  expect((await llamar(proyectos, '/api/proyectos', 'POST', {
    ...solicitud, ficha: { ...ficha, finEstimado: '2026-01-01' }
  })).status).toBe(400);
  const alta = await llamar(proyectos, '/api/proyectos', 'POST', solicitud);
  expect(alta.status).toBe(201);
  const ruta = '/api/proyectos/' + (await alta.json()).id;
  const detalle = await llamar(proyectos, ruta);
  expect(await detalle.json()).toMatchObject({ ficha, estado: 'PLANIFICADO', avance: 0 });
  expect((await llamar(finanzas, ruta, 'PUT', solicitud)).status).toBe(403);
  expect((await llamar(proyectos, ruta, 'DELETE')).status).toBe(405);
  const edicion = { nombre: 'Ficha actualizada', estado: 'EN_EJECUCION' };
  const editada = await llamar(proyectos, ruta, 'PUT', { ...edicion, ficha: { ...ficha, ubicacion: 'Huamanga' } });
  expect(await editada.json()).toMatchObject({ ...edicion, ficha: { ...ficha, ubicacion: 'Huamanga' } });
  const anterior = await llamar(proyectos, ruta, 'PUT', { ...edicion, nombre: 'Cliente REST anterior' });
  expect(await anterior.json()).toMatchObject({ nombre: 'Cliente REST anterior', ficha: { ...ficha, ubicacion: 'Huamanga' } });
  const { presupuestoContractual, ...fichaAnterior } = ficha;
  const sinImporte = await llamar(proyectos, ruta, 'PUT', { ...edicion, ficha: fichaAnterior });
  expect(await sinImporte.json()).toMatchObject({ ficha: { presupuestoContractual } });
  expect((await llamar(proyectos, ruta, 'PUT', {
    ...edicion, ficha: { ...ficha, presupuestoContractual: 1.001 }
  })).status).toBe(400);
});

test('evita nombres vigentes duplicados y sincroniza el catálogo con el avance físico', async () => {
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const finanzas = await iniciar('finanzas', process.env.CONSTRUCTORA_CLAVE_FINANZAS);
  const nombre = 'Integración ' + randomUUID();
  expect((await llamar(proyectos, '/api/proyectos', 'POST', { nombre, estado: 'FINALIZADO' })).status).toBe(400);
  const altas = await Promise.all([
    llamar(proyectos, '/api/proyectos', 'POST', { nombre }),
    llamar(proyectos, '/api/proyectos', 'POST', { nombre: ' ' + nombre.toUpperCase() + ' ' })
  ]);
  expect(altas.map(respuesta => respuesta.status).sort()).toEqual([201, 409]);
  const obra = await altas.find(respuesta => respuesta.status === 201).json();
  const ruta = '/api/proyectos/' + obra.id;
  const altaEnEjecucion = await llamar(proyectos, '/api/proyectos', 'POST', {
    nombre: nombre + ' otra', estado: 'EN_EJECUCION'
  });
  const segunda = await altaEnEjecucion.json();
  expect(await (await llamar(proyectos, '/api/proyectos/' + segunda.id)).json())
    .toMatchObject({ avance: 0, estado: 'EN_EJECUCION' });
  expect((await llamar(proyectos, '/api/proyectos/' + segunda.id, 'PUT', {
    nombre, estado: 'EN_EJECUCION'
  })).status).toBe(409);
  expect((await llamar(finanzas, '/api/proyectos/catalogo')).status).toBe(403);
  expect((await llamar(finanzas, ruta + '/recursos')).status).toBe(403);
  expect(await (await llamar(proyectos, ruta + '/recursos')).json())
    .toEqual({ movimientos: 0, asignacionesPersonal: 0, equiposAsignados: 0 });
  const primera = await (await llamar(proyectos, ruta + '/actividades', 'POST', { nombre: 'Cimentación' })).json();
  const ultima = await (await llamar(proyectos, ruta + '/actividades', 'POST', { nombre: 'Entrega' })).json();
  const avance = (actividad, porcentaje) =>
    llamar(proyectos, ruta + '/actividades/' + actividad.id + '/avance', 'PUT', { avance: porcentaje });
  expect((await avance(primera, 100)).status).toBe(200);
  expect((await avance(ultima, 99)).status).toBe(200);
  expect(await (await llamar(proyectos, ruta)).json()).toMatchObject({ avance: 99, estado: 'EN_EJECUCION' });
  expect((await llamar(proyectos, ruta, 'PUT', { nombre: obra.nombre, estado: 'PLANIFICADO' })).status).toBe(400);
  expect((await llamar(proyectos, ruta, 'PUT', { nombre: obra.nombre, estado: 'FINALIZADO' })).status).toBe(400);
  expect((await avance(ultima, 100)).status).toBe(200);
  const catalogo = await (await llamar(proyectos, '/api/proyectos/catalogo')).json();
  expect(catalogo.find(item => item.id === obra.id)).toMatchObject({ avance: 100, estado: 'FINALIZADO' });
});
