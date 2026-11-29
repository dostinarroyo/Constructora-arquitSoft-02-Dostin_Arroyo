const { baseUrl, iniciar, encabezados } = require('./sesion');
const { randomUUID } = require('node:crypto');

function llamar(sesion, ruta, metodo = 'GET', datos) {
  return fetch(baseUrl + ruta, {
    method: metodo,
    headers: { ...encabezados(sesion), 'Content-Type': 'application/json' },
    body: datos && JSON.stringify(datos),
  });
}

test('controla existencias, trazabilidad y salidas concurrentes', async () => {
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const usuario = 'almacen-' + randomUUID();
  const clave = randomUUID();
  expect((await llamar(admin, '/api/usuarios', 'POST', { usuario, clave, rol: 'ALMACEN' })).status).toBe(201);
  const almacen = await iniciar(usuario, clave);
  const obra = await (await llamar(proyectos, '/api/proyectos', 'POST', { nombre: 'Obra con almacén' })).json();
  const alta = await llamar(almacen, '/api/materiales', 'POST', { nombre: 'Arena', unidad: 'm³' });
  expect(alta.status).toBe(201);
  const material = await alta.json();
  expect(material.stock).toBe(0);
  const ruta = '/api/materiales/' + material.id + '/movimientos';
  const mover = (datos, sesion = almacen) => llamar(sesion, ruta, 'POST', datos);
  const salida = { tipo: 'SALIDA', cantidad: 4, proyectoId: obra.id };
  expect((await mover({ tipo: 'ENTRADA', cantidad: 10 })).status).toBe(201);
  expect((await mover(salida)).status).toBe(201);
  expect((await mover({ ...salida, proyectoId: null })).status).toBe(400);
  expect((await mover({ ...salida, cantidad: 0 })).status).toBe(400);
  expect((await mover({ ...salida, cantidad: 7 })).status).toBe(409);
  const inicial = await (await llamar(almacen, ruta)).json();
  expect(inicial).toHaveLength(2);
  expect(inicial[0]).toMatchObject({ tipo: 'SALIDA', cantidad: 4, proyectoId: obra.id, usuario });
  const consulta = () => llamar(proyectos, '/api/materiales').then(respuesta => respuesta.json());
  expect(await consulta()).toContainEqual({ ...material, stock: 6 });
  expect((await mover(salida, proyectos)).status).toBe(403);
  const simultaneas = await Promise.all([mover(salida), mover(salida)]);
  expect(simultaneas.map(respuesta => respuesta.status).sort()).toEqual([201, 409]);
  expect(await consulta()).toContainEqual({ ...material, stock: 2 });
  expect(await (await llamar(almacen, ruta)).json()).toHaveLength(3);
});

test('persiste variante, Kardex, devolución por actividad y costos de referencia', async () => {
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const finanzas = await iniciar('finanzas', process.env.CONSTRUCTORA_CLAVE_FINANZAS);
  const crearSesion = async rol => {
    const usuario = rol.toLowerCase() + '-' + randomUUID();
    const clave = randomUUID();
    expect((await llamar(admin, '/api/usuarios', 'POST', { usuario, clave, rol })).status).toBe(201);
    return iniciar(usuario, clave);
  };
  const almacen = await crearSesion('ALMACEN');
  const revision = await crearSesion('REVISION');
  const { id: proyectoId } = await (await llamar(proyectos, '/api/proyectos', 'POST', { nombre: 'Materiales ' + randomUUID() })).json();
  const { id: actividadId } = await (await llamar(proyectos, '/api/proyectos/' + proyectoId + '/actividades', 'POST',
    { nombre: 'Cimentación' })).json();
  const variante = { nombre: 'Fierro de prueba', unidad: 'varillas', ficha: {
    categoria: 'Acero', especificaciones: '½ pulgada × 9 m', minimo: 7, factor: 8.95, unidadConversion: 'kg'
  } };
  const alta = await llamar(almacen, '/api/materiales', 'POST', variante);
  expect(alta.status).toBe(201);
  const material = await alta.json();
  expect((await llamar(almacen, '/api/materiales', 'POST', variante)).status).toBe(409);
  const ruta = '/api/materiales/' + material.id;
  const operar = (tipo, cantidad, motivo, obra, actividad, extra = {}, sesion = almacen) =>
    llamar(sesion, ruta + '/movimientos', 'POST', { tipo, cantidad, proyectoId: obra, detalle: {
      fechaOperacion: '2025-06-03', motivo, actividadId: actividad, ...extra
    } });
  expect((await operar('ENTRADA', 2.5, 'COMPRA', null, null)).status).toBe(400);
  expect((await operar('ENTRADA', 10, 'COMPRA', null, null, { costoUnitario: 35.125 })).status).toBe(201);
  expect((await operar('SALIDA', 4, 'ENTREGA', proyectoId, 999999, { contraparte: 'Capataz' })).status).toBe(400);
  const salida = await operar('SALIDA', 4, 'ENTREGA', proyectoId, actividadId, { contraparte: 'Capataz' });
  expect(salida.status).toBe(201);
  expect(await salida.json()).toMatchObject({ detalle: { anterior: 10, resultante: 6,
    operacion: { actividadId, costoUnitario: 35.125 } } });
  expect((await operar('ENTRADA', 5, 'DEVOLUCION', proyectoId, actividadId)).status).toBe(409);
  expect((await operar('ENTRADA', 1, 'DEVOLUCION', proyectoId, actividadId)).status).toBe(201);
  expect((await operar('ENTRADA', 1, 'AJUSTE', null, null)).status).toBe(400);
  expect((await operar('ENTRADA', 1, 'AJUSTE', null, null, { documento: 'AJ-01', observaciones: 'Conteo físico' }, revision)).status).toBe(403);
  expect((await llamar(almacen, ruta, 'PUT', { ...variante, unidad: 'kg' })).status).toBe(409);
  expect((await llamar(almacen, ruta + '/archivo', 'POST', { motivo: 'Retirar catálogo' })).status).toBe(409);
  const entregas = await (await llamar(finanzas, '/api/materiales/entregas/' + proyectoId)).json();
  expect(entregas.map(item => item.movimiento.detalle.operacion.motivo)).toEqual(['DEVOLUCION','ENTREGA']);
  const consumo = '/api/materiales/consumo/' + proyectoId;
  const dia = '?desde=2025-06-03&hasta=2025-06-03';
  for (const sesion of [almacen, revision]) {
    const respuesta = await llamar(sesion, consumo + dia);
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual([{ materialId: material.id, nombre: variante.nombre,
      unidad: 'varillas', entregado: 4, devuelto: 1, neto: 3 }]);
  }
  expect(await (await llamar(revision, consumo + '?desde=2025-06-04')).json()).toEqual([]);
  expect((await llamar(revision, consumo + '?desde=2025-06-04&hasta=2025-06-03')).status).toBe(400);
  expect((await llamar(proyectos, consumo)).status).toBe(403);
  expect((await llamar(finanzas, consumo)).status).toBe(403);
  expect((await llamar(proyectos, '/api/materiales/kardex')).status).toBe(403);
  const kardex = await (await llamar(revision, '/api/materiales/kardex')).json();
  expect(kardex.filter(m => m.materialId === material.id)).toHaveLength(3);
  const vacio = await (await llamar(almacen, '/api/materiales', 'POST', {
    ...variante, ficha: { ...variante.ficha, especificaciones: '¾ pulgada × 9 m' }
  })).json();
  expect((await llamar(almacen, '/api/materiales/' + vacio.id + '/archivo', 'POST', { motivo: 'Retiro de catálogo' })).status).toBe(204);
  expect((await llamar(almacen, '/api/materiales/' + vacio.id + '/movimientos', 'POST', { tipo: 'ENTRADA', cantidad: 1 })).status).toBe(409);
  const { id: otraObra } = await (await llamar(proyectos, '/api/proyectos', 'POST', { nombre: 'Segunda obra ' + randomUUID() })).json();
  const { id: otraActividad } = await (await llamar(proyectos, '/api/proyectos/' + otraObra + '/actividades', 'POST',
    { nombre: 'Estructura' })).json();
  const simultaneas = await Promise.all([
    operar('SALIDA', 4, 'ENTREGA', proyectoId, actividadId, { contraparte: 'Capataz' }),
    operar('SALIDA', 4, 'ENTREGA', otraObra, otraActividad, { contraparte: 'Residente' }),
  ]);
  expect(simultaneas.map(r => r.status).sort()).toEqual([201, 409]);
});
