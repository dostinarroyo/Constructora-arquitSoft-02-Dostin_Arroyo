const { baseUrl, iniciar, encabezados } = require('./sesion');
const { randomInt, randomUUID } = require('node:crypto');

jest.setTimeout(20000);

function llamar(sesion, ruta, metodo = 'GET', datos) {
  return fetch(baseUrl + ruta, {
    method: metodo,
    headers: { ...encabezados(sesion), 'Content-Type': 'application/json' },
    body: datos && JSON.stringify(datos),
  });
}

let admin;
let proyectos;
let finanzas;
let gerencia;
let personal;
let almacen;

async function crearCuenta(rol) {
  const usuario = rol.toLowerCase() + '-' + randomUUID();
  const clave = randomUUID();
  const alta = await llamar(admin, '/api/usuarios', 'POST', { usuario, clave, rol });
  expect(alta.status).toBe(201);
  return iniciar(usuario, clave);
}

async function obra(nombre) {
  const alta = await llamar(proyectos, '/api/proyectos', 'POST', { nombre });
  expect(alta.status).toBe(201);
  return (await alta.json()).id;
}

beforeAll(async () => {
  admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  finanzas = await iniciar('finanzas', process.env.CONSTRUCTORA_CLAVE_FINANZAS);
  [gerencia, personal, almacen] = await Promise.all(['GERENCIA', 'PERSONAL', 'ALMACEN'].map(crearCuenta));
});

test('registra versiones inmutables y gastos, incluso con cambios concurrentes', async () => {
  const id = await obra('Obra de presupuesto');
  const ruta = '/api/finanzas/obras/' + id;
  const crear = (importe, motivo) => llamar(finanzas, ruta + '/presupuestos', 'POST', { importe, motivo });
  const inicial = await crear(1000, 'Presupuesto inicial');
  expect(inicial.status).toBe(201);
  expect(await inicial.json()).toMatchObject({ numero: 1, importe: '1000.00', usuario: 'finanzas' });
  const cambios = await Promise.all([crear(1100, 'Primera revisión'), crear(1200, 'Segunda revisión')]);
  expect(cambios.map(respuesta => respuesta.status)).toEqual([201, 201]);
  const numeros = await Promise.all(cambios.map(async respuesta => (await respuesta.json()).numero));
  expect(numeros.sort()).toEqual([2, 3]);
  expect((await crear('10.001', 'Importe inválido')).status).toBe(400);
  const gasto = await llamar(finanzas, ruta + '/gastos', 'POST', { importe: '9007199254740993.25', concepto: 'Transporte' });
  expect(gasto.status).toBe(201);
  const estado = await (await llamar(finanzas, ruta)).json();
  expect(estado.vigente.numero).toBe(3);
  expect(estado.historial.map(item => item.numero)).toEqual([3, 2, 1]);
  expect(estado.historial[2]).toMatchObject({ importe: '1000.00', motivo: 'Presupuesto inicial' });
  expect(estado.gastos).toEqual([expect.objectContaining({ importe: '9007199254740993.25', concepto: 'Transporte' })]);
  expect((await llamar(proyectos, ruta)).status).toBe(403);
});

test('registra personal, protege el DNI y comprueba la obra de la actividad', async () => {
  const id = await obra('Obra de personal');
  const otra = await obra('Otra obra de personal');
  const altaActividad = await llamar(proyectos, '/api/proyectos/' + id + '/actividades', 'POST', { nombre: 'Montaje' });
  expect(altaActividad.status).toBe(201);
  const actividad = await altaActividad.json();
  const ficha = {
    nombres: 'Persona de prueba', apellidos: 'Registro sintético',
    dni: String(randomInt(10000000, 99999999)), cargo: 'Operación', activo: true,
  };
  const alta = await llamar(personal, '/api/personal', 'POST', ficha);
  expect(alta.status).toBe(201);
  const trabajador = await alta.json();
  expect(trabajador).toMatchObject(ficha);
  expect((await llamar(personal, '/api/personal', 'POST', ficha)).status).toBe(409);
  const vista = await (await llamar(proyectos, '/api/personal')).json();
  expect(vista.find(item => item.id === trabajador.id)).not.toHaveProperty('dni');
  expect((await llamar(proyectos, '/api/personal/' + trabajador.id, 'PUT', ficha)).status).toBe(403);
  const asignar = (proyectoId) => llamar(proyectos, '/api/personal/asignaciones', 'POST', {
    trabajadorId: trabajador.id, proyectoId, actividadId: actividad.id,
  });
  expect((await asignar(otra)).status).toBe(400);
  const asignada = await asignar(id);
  expect(asignada.status).toBe(201);
  expect(await (await llamar(personal, '/api/personal/asignaciones')).json()).toContainEqual(await asignada.json());
  expect((await llamar(personal, '/api/personal/' + trabajador.id, 'PUT', { ...ficha, activo: false })).status).toBe(400);
  expect((await llamar(personal, '/api/personal/' + trabajador.id, 'PUT', { ...ficha, activo: false, motivo: 'Fin de contrato' })).status).toBe(200);
  expect((await asignar(id)).status).toBe(400);
});

test('gestiona estados de equipos y asignaciones válidas', async () => {
  const id = await obra('Obra de maquinaria');
  const alta = await llamar(proyectos, '/api/equipos', 'POST', { nombre: 'Mezcladora', estado: 'DISPONIBLE' });
  expect(alta.status).toBe(201);
  const equipo = await alta.json();
  const ruta = '/api/equipos/' + equipo.id;
  const guardar = (estado, proyectoId) => llamar(proyectos, ruta, 'PUT', { nombre: 'Mezcladora', estado, proyectoId });
  expect((await guardar('ASIGNADA', 999999999)).status).toBe(400);
  expect(await (await llamar(proyectos, ruta)).json()).toMatchObject({ estado: 'DISPONIBLE', proyectoId: null });
  expect(await (await guardar('ASIGNADA', id)).json()).toMatchObject({ estado: 'ASIGNADA', proyectoId: id });
  for (const estado of ['EN_MANTENIMIENTO', 'FUERA_DE_SERVICIO']) {
    expect(await (await guardar(estado, null)).json()).toMatchObject({ estado, proyectoId: null });
  }
  expect((await llamar(finanzas, ruta)).status).toBe(403);
});

test('aplica la matriz de reportes y el panel muestra datos de origen', async () => {
  const nombre = 'Obra para el panel ' + randomUUID();
  await obra(nombre);
  const reporte = '/api/reportes/';
  const tipos = ['proyectos', 'materiales', 'personal', 'maquinaria', 'finanzas'];
  const matriz = [
    [admin, []],
    [gerencia, tipos],
    [proyectos, tipos],
    [almacen, ['materiales']],
    [personal, ['personal']],
    [finanzas, ['proyectos', 'materiales', 'finanzas']],
  ];
  for (const [sesion, permitidos] of matriz) {
    const respuestas = await Promise.all(tipos.map(tipo => llamar(sesion, reporte + tipo)));
    expect(respuestas.map(respuesta => respuesta.status)).toEqual(tipos.map(tipo => permitidos.includes(tipo) ? 200 : 403));
  }
  const panel = await (await llamar(gerencia, reporte + 'panel')).json();
  expect(panel.filas.find(([indicador]) => indicador === 'Obras')[1]).toMatch(/^[1-9]\d*$/);
  expect((await llamar(proyectos, reporte + 'panel')).status).toBe(403);
  const agregado = await (await llamar(gerencia, reporte + 'personal')).json();
  expect(agregado.columnas).toEqual(['Obra', 'Trabajadores asignados', 'Asignaciones']);
  expect(JSON.stringify(agregado)).not.toContain('Persona de prueba');
  const porObra = await (await llamar(gerencia, reporte + 'proyectos')).json();
  expect(porObra.filas).toContainEqual([nombre, 'PLANIFICADO', '0', '0']);
});
