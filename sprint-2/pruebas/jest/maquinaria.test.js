const { baseUrl, iniciar, encabezados } = require('./sesion');
const { randomUUID } = require('node:crypto');

const fecha = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Lima',dateStyle:'short'}).format(new Date());
const llamar = (sesion,ruta,method='GET',datos) => fetch(baseUrl+ruta,{
  method, headers:{...encabezados(sesion),'Content-Type':'application/json'}, body:JSON.stringify(datos)
});

test('conserva ficha y bitácora y protege asignaciones, mantenimientos y bajas', async () => {
  const [admin,proyectos] = await Promise.all(['admin','proyectos'].map(usuario =>
    iniciar(usuario,process.env['CONSTRUCTORA_CLAVE_'+usuario.toUpperCase()])));
  const usuario = 'revision-' + randomUUID();
  const clave = randomUUID();
  expect((await llamar(admin,'/api/usuarios','POST',{usuario,clave,rol:'REVISION'})).status).toBe(201);
  const revision = await iniciar(usuario,clave);
  const obras = await Promise.all(['Norte','Sur'].map(nombre =>
    llamar(proyectos,'/api/proyectos','POST',{nombre:'Maquinaria '+nombre+' '+randomUUID()}).then(r=>r.json())));
  const ficha = {tipo:'Compactadora',marca:'Prueba',modelo:'A',capacidad:11,unidad:'t',propiedad:'PROPIA'};
  const alta = await llamar(proyectos,'/api/equipos','POST',{nombre:'Equipo '+randomUUID(),estado:'DISPONIBLE',ficha});
  expect(alta.status).toBe(201);
  const equipo = await alta.json();
  const ruta = '/api/equipos/'+equipo.id;
  const operar = (accion,datos={},sesion=proyectos) => llamar(sesion,ruta+'/operaciones','POST',{accion,...datos});
  expect((await llamar(proyectos,ruta,'PUT',{...equipo,ficha:{...ficha,modelo:'B'}})).status).toBe(200);
  expect(await (await llamar(revision,ruta)).json()).toMatchObject({ficha:{...ficha,modelo:'B'}});
  expect((await operar('ASIGNAR',{proyectoId:obras[0].id},revision)).status).toBe(403);
  const simultaneas = await Promise.all(obras.map(({id})=>operar('ASIGNAR',{proyectoId:id})));
  expect(simultaneas.map(r=>r.status).sort()).toEqual([200,409]);
  const asignado = await simultaneas.find(r=>r.ok).json();
  expect((await operar('DESACTIVAR',{nota:'Retiro'})).status).toBe(409);
  expect((await operar('CORRECTIVO',{nota:'Ajuste'})).status).toBe(409);
  expect((await operar('UTILIZAR',{fecha,horas:0,costo:50})).status).toBe(400);
  expect((await operar('UTILIZAR',{fecha,horas:8.25,costo:180.5})).status).toBe(200);
  expect((await operar('UTILIZAR',{fecha,horas:16,costo:300})).status).toBe(409);
  expect((await operar('FINALIZAR_ASIGNACION',{nota:'Fin del turno'})).status).toBe(200);
  for(const accion of ['PREVENTIVO','CORRECTIVO']) {
    expect((await operar(accion,{nota:'Servicio planificado'})).status).toBe(200);
    expect((await operar('ASIGNAR',{proyectoId:obras[0].id})).status).toBe(409);
    expect((await operar('FINALIZAR_MANTENIMIENTO',{nota:'Servicio terminado'})).status).toBe(200);
  }
  expect((await operar('DESACTIVAR')).status).toBe(400);
  expect(await (await operar('DESACTIVAR',{nota:'Retiro definitivo'})).json()).toMatchObject({desactivado:true});
  expect((await operar('ASIGNAR',{proyectoId:obras[0].id})).status).toBe(409);
  const bitacora = await (await llamar(revision,'/api/equipos/historial')).json();
  const eventos = bitacora.filter(e=>e.equipoId===equipo.id);
  expect(eventos.map(e=>e.tipo)).toEqual(['BAJA','CORRECTIVO','PREVENTIVO','UTILIZACION','ASIGNACION']);
  expect(eventos[3]).toMatchObject({proyectoId:asignado.proyectoId,asignacionId:eventos[4].id,fecha,horas:8.25,costo:180.5});
  expect(eventos[4]).toMatchObject({motivoCierre:'Fin del turno',usuarioCierre:'proyectos'});
});