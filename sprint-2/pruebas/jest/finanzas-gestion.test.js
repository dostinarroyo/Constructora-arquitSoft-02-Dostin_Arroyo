const { baseUrl, iniciar, encabezados } = require('./sesion');
const { randomUUID, randomInt } = require('node:crypto');

const prefijo='/api/finanzas/gestion';
const llamar=(sesion,ruta,method='GET',datos)=>fetch(baseUrl+ruta,{
  method,headers:{...encabezados(sesion),'Content-Type':'application/json'},body:JSON.stringify(datos)
});

async function respuesta(sesion,ruta,method,datos,estado) {
  const r=await llamar(sesion,ruta,method,datos);
  if(r.status!==estado) throw Error(ruta+' devolvió '+r.status+' en lugar de '+estado+' '+await r.text());
  return r;
}

test('carga el contrato y las ejecuciones una vez, audita la revisión y liquida pagos y costos',async()=>{
  const [admin,proyectos,finanzas]=await Promise.all(['ADMIN','PROYECTOS','FINANZAS'].map(n=>iniciar(n.toLowerCase(),process.env['CONSTRUCTORA_CLAVE_'+n])));
  const crearCuenta=async rol=>{
    const usuario=rol.toLowerCase()+'-'+randomUUID();
    const clave=randomUUID();
    await respuesta(admin,'/api/usuarios','POST',{usuario,clave,rol},201);
    return iniciar(usuario,clave);
  };
  const [gerencia,almacen,personal]=await Promise.all(['GERENCIA','ALMACEN','PERSONAL'].map(crearCuenta));
  const obra=await (await respuesta(proyectos,'/api/proyectos','POST',{nombre:'Finanzas contractuales '+randomUUID()},201)).json();
  const actividades='/api/proyectos/'+obra.id+'/actividades';
  const a=await (await respuesta(proyectos,actividades,'POST',{nombre:'Cimentación',
    ficha:{descripcion:'Excavación',responsable:'Residente',inicio:'2025-01-01',fin:'2025-03-01',
      partida:'01.01',unidad:'m3',metradoProgramado:20}},201)).json();
  const ruta=prefijo+'/obras/'+obra.id;
  const lista=prefijo+'/valorizaciones';
  const periodo={obra:obra.id,inicio:'2025-01-01',fin:'2025-01-31'};
  const avance=actividades+'/'+a.id+'/avance';
  await respuesta(proyectos,avance,'PUT',{avance:50,fecha:'2025-01-20',descripcion:'Ejecución',metrado:4.125},200);
  const query='?inicio='+periodo.inicio+'&fin='+periodo.fin;
  await respuesta(finanzas,ruta+'/prevision'+query,'GET',undefined,409);
  const partida={actividadId:a.id,codigo:'01.01',descripcion:'Excavación',unidad:'m3',contractual:20,precio:24.1};
  await respuesta(finanzas,ruta+'/presupuestos','POST',{motivo:'Contrato inicial',partidas:[{...partida,actividadId:a.id+9999}]},400);
  await respuesta(finanzas,ruta+'/presupuestos','POST',{motivo:'Contrato inicial',partidas:[partida]},200);
  const previo=await (await respuesta(finanzas,ruta+'/prevision'+query,'GET',undefined,200)).json();
  expect(previo).toMatchObject({version:1,total:99.41,contractual:482,
    partidas:[{partida:{precio:24.1},ejecutado:4.125,anterior:0,saldo:15.875}]});
  const concurrencia=await Promise.all([llamar(finanzas,lista,'POST',{...periodo,total:9999}),llamar(finanzas,lista,'POST',periodo)]);
  expect(concurrencia.map(r=>r.status).sort()).toEqual([201,409]);
  const guardado=await concurrencia.find(r=>r.ok).json();
  const id=guardado.cuenta.registro.id;
  expect(guardado.cuenta.registro.detalle.total).toBe(99.41);
  await respuesta(finanzas,ruta+'/presupuestos','POST',{motivo:'Reducción incompatible',
    partidas:[{...partida,contractual:4}]},400);
  const registro=lista+'/'+id;
  await respuesta(finanzas,registro+'/pagos','POST',{fecha:'2025-02-10',importe:10,medio:'Transferencia',referencia:randomUUID()},409);
  await respuesta(finanzas,registro+'/enviar','POST',undefined,200);
  await respuesta(finanzas,registro+'/resolver','POST',{accion:'APROBAR'},403);
  await respuesta(finanzas,registro+'/observar','POST',{motivo:'Sin permiso'},403);
  await respuesta(gerencia,registro+'/observar','POST',{motivo:''},400);
  await respuesta(gerencia,registro+'/observar','POST',{motivo:'Aclarar la ejecución'},200);
  await respuesta(finanzas,registro,'PUT',{...periodo,observaciones:'Detalle subsanado'},200);
  await respuesta(finanzas,registro+'/enviar','POST',undefined,200);
  await respuesta(gerencia,registro+'/resolver','POST',{accion:'APROBAR'},200);
  await respuesta(finanzas,registro,'PUT',periodo,409);
  const pago={fecha:'2025-02-10',importe:20,medio:'Transferencia',referencia:randomUUID()};
  const parcial=await (await respuesta(finanzas,registro+'/pagos','POST',pago,200)).json();
  expect(parcial.cuenta).toMatchObject({saldo:79.41,cobro:'PARCIAL'});
  await respuesta(finanzas,registro+'/pagos','POST',{...pago,importe:80,referencia:randomUUID()},409);
  await respuesta(finanzas,registro+'/pagos','POST',pago,409);
  const pagado=await (await respuesta(finanzas,registro+'/pagos','POST',{...pago,importe:79.41,referencia:randomUUID()},200)).json();
  expect(pagado.cuenta).toMatchObject({saldo:0,cobro:'PAGADO'});
  expect(pagado.historial.map(h=>h.accion)).toEqual(['GUARDAR','ENVIAR','OBSERVAR','SUBSANAR','ENVIAR','APROBAR','PAGO','PAGO']);
  await respuesta(gerencia,registro+'/resolver','POST',{accion:'ANULAR',motivo:'Prueba de baja'},409);
  const gasto={fecha:'2025-02-10',categoria:'TRANSPORTE',concepto:'Flete externo',importe:13.5,
    referencia:randomUUID(),independiente:true};
  await respuesta(finanzas,ruta+'/gastos','POST',{...gasto,independiente:false},400);
  await respuesta(finanzas,ruta+'/gastos','POST',gasto,200);
  await respuesta(finanzas,ruta+'/gastos','POST',gasto,409);
  const material=await (await respuesta(almacen,'/api/materiales','POST',{nombre:'Arena '+randomUUID(),unidad:'m³'},201)).json();
  const mover='/api/materiales/'+material.id+'/movimientos';
  const detalle={fechaOperacion:'2025-01-20',motivo:'COMPRA',costoUnitario:5};
  await respuesta(almacen,mover,'POST',{tipo:'ENTRADA',cantidad:10,detalle},201);
  await respuesta(almacen,mover,'POST',{tipo:'SALIDA',cantidad:3,proyectoId:obra.id,
    detalle:{...detalle,motivo:'ENTREGA',contraparte:'Residente'}},201);
  const hoy=new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeZone:'America/Lima'}).format(new Date());
  const trabajador=await (await respuesta(personal,'/api/personal','POST',{nombres:'Prueba',apellidos:'Finanzas',
    cargo:'Operario',activo:true,dni:String(randomInt(10000000,99999999)),modalidad:'HORA',tarifa:10},201)).json();
  await respuesta(personal,'/api/personal/asignaciones','POST',{trabajadorId:trabajador.id,proyectoId:obra.id,inicio:hoy},201);
  await respuesta(personal,'/api/personal/asistencia','POST',{trabajadorId:trabajador.id,proyectoId:obra.id,
    fecha:hoy,estado:'PRESENTE',horas:2},201);
  const equipo=await (await respuesta(proyectos,'/api/equipos','POST',{nombre:'Equipo financiero',
    estado:'ASIGNADA',proyectoId:obra.id},201)).json();
  await respuesta(proyectos,'/api/equipos/'+equipo.id+'/operaciones','POST',{accion:'UTILIZAR',fecha:hoy,horas:2,costo:30},200);
  const resumen=await (await respuesta(finanzas,ruta+'/resumen','GET',undefined,200)).json();
  expect(resumen).toMatchObject({contractual:482,aprobado:99.41,pendiente:0,costo:78.5});
  expect(resumen.recursos).toEqual(expect.arrayContaining([expect.objectContaining({recurso:'Materiales',total:15}),
    expect.objectContaining({recurso:'Personal',total:20}),expect.objectContaining({recurso:'Maquinaria',total:30})]));
  await respuesta(finanzas,'/api/finanzas/obras/'+obra.id+'/presupuestos','POST',
    {importe:600,motivo:'Presupuesto operativo posterior'},201);
  const actualizado=await (await respuesta(finanzas,ruta+'/resumen','GET',undefined,200)).json();
  expect(actualizado).toMatchObject({contractual:482,presupuesto:600,aprobado:99.41,pagado:99.41,pendiente:0,costo:78.5});
  const reporte=await (await respuesta(finanzas,'/api/reportes/centro/finanzas?obra='+obra.id,'GET',undefined,200)).json();
  expect(reporte.filas[0].datos.slice(1).map(Number)).toEqual([
    actualizado.contractual,actualizado.presupuesto,actualizado.costo,actualizado.aprobado,actualizado.pagado,actualizado.pendiente
  ]);
  expect((await respuesta(finanzas,ruta+'/pagos','GET',undefined,200)).ok).toBe(true);
  await respuesta(gerencia,ruta+'/resumen','GET',undefined,403);
  await respuesta(proyectos,lista,'GET',undefined,403);
  const pdf=await respuesta(finanzas,registro+'/pdf','GET',undefined,200);
  expect(pdf.headers.get('content-type')).toBe('application/pdf');
  const documento=Buffer.from(await pdf.arrayBuffer()).toString('latin1');
  expect(documento.startsWith('%PDF-1.4')).toBe(true);
  expect(documento).toContain('99.41');
  expect(documento).toMatch(/startxref\n\d+\n%%EOF/);
});
