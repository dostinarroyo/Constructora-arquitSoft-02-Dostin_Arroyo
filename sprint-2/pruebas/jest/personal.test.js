const { baseUrl, iniciar, encabezados } = require('./sesion');
const { randomInt, randomUUID } = require('node:crypto');

const fecha = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', dateStyle: 'short' }).format(new Date());
const ruta = '/api/personal';
const llamar = (sesion, url, method = 'GET', body) => fetch(baseUrl + url, {
  method, headers: { ...encabezados(sesion), 'Content-Type': 'application/json' }, body: JSON.stringify(body)
});

async function crear(sesion, url, datos) {
  const respuesta = await llamar(sesion, url, 'POST', datos);
  expect(respuesta.status).toBe(201);
  return respuesta.json();
}

test('gestiona ficha, catálogo, asignación concurrente, asistencia y costos con permisos', async () => {
  const [admin, proyectos, finanzas] = await Promise.all(['ADMIN','PROYECTOS','FINANZAS'].map(rol =>
    iniciar(rol.toLowerCase(), process.env['CONSTRUCTORA_CLAVE_' + rol])));
  const cuenta = async rol => {
    const usuario = rol.toLowerCase() + '-' + randomUUID();
    const clave = randomUUID();
    await crear(admin, '/api/usuarios', {usuario, clave, rol});
    return iniciar(usuario, clave);
  };
  const [personal, revision] = await Promise.all(['PERSONAL','REVISION'].map(cuenta));
  const [obra, otra] = await Promise.all(['Ampliación', 'Traslado'].map(nombre =>
    crear(proyectos,'/api/proyectos',{nombre: nombre + ' ' + randomUUID()})));
  const actividad = await crear(proyectos, '/api/proyectos/' + obra.id + '/actividades', {nombre:'Encofrado'});
  const especialidad = 'Montaje ' + randomUUID();
  expect((await llamar(personal,ruta+'/catalogo','PUT',{tipo:'ESPECIALIDAD',nombre:especialidad,activa:true})).status).toBe(204);
  expect(await (await llamar(personal,ruta+'/catalogo')).json()).toContainEqual({tipo:'ESPECIALIDAD',nombre:especialidad,activa:true});
  expect((await llamar(revision,ruta+'/catalogo')).status).toBe(403);
  const ficha = {nombres:'Persona',apellidos:'Sintética',dni:String(randomInt(10000000,99999999)),cargo:'Oficial',
    activo:true,celular:'900000000',especialidad,ingreso:fecha,modalidad:'HORA',tarifa:12.25};
  const trabajador = await crear(personal,ruta,ficha);
  const editar = {...ficha, cargo:'Operario'};
  const cambio = await llamar(personal,ruta+'/'+trabajador.id,'PUT',editar);
  expect(cambio.status).toBe(200);
  expect(await cambio.json()).toMatchObject(editar);
  for (const sesion of [proyectos, revision]) {
    const fichas = await (await llamar(sesion,ruta)).json();
    const resumen = fichas.find(f=>f.id===trabajador.id);
    for (const clave of ['dni','celular','ingreso','tarifa','modalidad']) expect(resumen).not.toHaveProperty(clave);
  }
  const datos = {trabajadorId:trabajador.id,proyectoId:obra.id,actividadId:actividad.id,inicio:fecha,funcion:'Ejecución'};
  const asignaciones = ruta+'/asignaciones';
  expect((await llamar(proyectos,asignaciones,'POST',{...datos,proyectoId:otra.id})).status).toBe(400);
  const simultaneas = await Promise.all([llamar(proyectos,asignaciones,'POST',datos), llamar(personal,asignaciones,'POST',datos)]);
  expect(simultaneas.map(r=>r.status).sort()).toEqual([201,409]);
  const asignacion = await simultaneas.find(r=>r.status===201).json();
  expect(asignacion).toMatchObject({obra:obra.nombre,actividad:'Encofrado',inicio:fecha});
  const jornada = {trabajadorId:trabajador.id,proyectoId:obra.id,fecha,estado:'PRESENTE',horas:7.5};
  expect((await llamar(proyectos,ruta+'/asistencia','POST',jornada)).status).toBe(403);
  expect((await llamar(personal,ruta+'/asistencia','POST',{...jornada,proyectoId:otra.id})).status).toBe(400);
  expect((await llamar(personal,ruta+'/asistencia','POST',jornada)).status).toBe(201);
  expect((await llamar(personal,ruta+'/asistencia','POST',jornada)).status).toBe(409);
  const costo = ruta+'/costos/'+obra.id+'?desde='+fecha+'&hasta='+fecha;
  expect(await (await llamar(finanzas,costo)).json()).toEqual({proyectoId:obra.id,jornadasPresentes:1,pendientes:0,total:91.88});
  expect((await llamar(revision,costo)).status).toBe(403);
  expect((await llamar(finanzas,ruta)).status).toBe(403);
  expect((await llamar(finanzas,ruta+'/asistencia?obra='+obra.id+'&fecha='+fecha)).status).toBe(403);
  const traslado = await crear(personal,asignaciones,{...datos,proyectoId:otra.id,actividadId:null,reemplaza:asignacion.id,motivo:'Traslado'});
  const historial = await (await llamar(revision,asignaciones)).json();
  expect(historial.find(a=>a.id===asignacion.id)).toMatchObject({cierre:fecha,motivo:'Traslado'});
  expect((await llamar(proyectos,asignaciones+'/'+traslado.id+'/finalizacion','POST',{motivo:'Fin de obra'})).status).toBe(204);
  expect((await llamar(personal,ruta+'/'+trabajador.id,'PUT',{...editar,activo:false,motivo:'Fin de contrato'})).status).toBe(200);
  expect((await llamar(personal,asignaciones,'POST',datos)).status).toBe(400);
  expect(await (await llamar(finanzas,costo)).json()).toMatchObject({total:91.88});
});