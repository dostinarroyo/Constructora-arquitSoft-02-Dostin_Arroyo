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
