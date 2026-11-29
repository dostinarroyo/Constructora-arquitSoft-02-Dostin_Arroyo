const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright-core');
const { baseUrl, iniciar, encabezados } = require('../jest/sesion');

async function probar() {
  assert.ok(process.env.CONSTRUCTORA_URL);
  const clave = process.env.CONSTRUCTORA_CLAVE_FINANZAS;
  const proyectos = await iniciar('proyectos',process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const admin = await iniciar('admin',process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const enviar = async(sesion,ruta,method,datos,esperado)=>{
    const r=await fetch(baseUrl+ruta,{method,headers:{...encabezados(sesion),'Content-Type':'application/json'},body:JSON.stringify(datos)});
    assert.equal(r.status,esperado,ruta);
    return r.json();
  };
  const obra = await enviar(proyectos,'/api/proyectos','POST',{nombre:'Flujo financiero '+randomUUID()},201);
  const ruta = '/api/proyectos/'+obra.id+'/actividades';
  const actividad = await enviar(proyectos,ruta,'POST',{nombre:'Cimientos',
    ficha:{descripcion:'Cimientos de prueba',responsable:'Residente',inicio:'2025-01-01',fin:'2025-03-01',
      partida:'01.01',unidad:'m3',metradoProgramado:20}},201);
  await enviar(proyectos,ruta+'/'+actividad.id+'/avance','PUT',{avance:50,fecha:'2025-01-20',metrado:4,descripcion:'Cimientos'},200);
  const jefe={usuario:'gerencia-'+randomUUID(),clave:randomUUID(),rol:'GERENCIA'};
  await enviar(admin,'/api/usuarios','POST',jefe,201);
  const navegador=await chromium.launch({channel:process.env.CONSTRUCTORA_CANAL_NAVEGADOR || (process.platform==='win32'?'msedge':'chromium')});
  async function entrar(usuario,clave) {
    const p=await navegador.newPage({viewport:{width:1672,height:941}});
    await p.goto(baseUrl+'/login.html');
    await p.locator('#usuario-acceso').fill(usuario);
    await p.locator('#clave-acceso').fill(clave);
    await p.locator('#entrar-acceso').click();
    await p.locator('.menu-modulos a[href="#finanzas"]').click();
    return p;
  }
  try {
    const p=await entrar('finanzas',clave);
    const consultaContrato=p.waitForResponse(response=>response.url().endsWith('/obras/'+obra.id+'/presupuestos'));
    await p.locator('#obra-gestion-fin').selectOption(String(obra.id));
    await consultaContrato;
    await p.getByRole('button',{name:'Presupuestos',exact:true}).click();
    await p.getByRole('button',{name:'Nueva versión',exact:true}).click();
    const contrato=p.locator('#fin-form-contrato');
    await contrato.locator('[name=motivo]').fill('Contrato de prueba');
    await contrato.locator('[name=actividad]').selectOption(String(actividad.id));
    await contrato.locator('[name=contractual]').fill('20');
    await contrato.locator('[name=precio]').fill('25');
    await contrato.getByRole('button',{name:'Publicar versión'}).click();
    await p.locator('#fin-partidas-contrato').getByText('01.01',{exact:true}).waitFor();
    await p.getByRole('button',{name:'Valorizaciones',exact:true}).click();
    await p.getByRole('button',{name:'Nueva valorización'}).click();
    const borrador=p.locator('#fin-form-borrador');
    await borrador.locator('[name=inicio]').fill('2025-01-01');
    await borrador.locator('[name=fin]').fill('2025-01-31');
    await borrador.getByRole('button',{name:'Cargar metrados ejecutados'}).click();
    await p.locator('#fin-prevision-total').getByText(/100.00/).waitFor();
    await borrador.getByRole('button',{name:'Guardar borrador'}).click();
    const fila=p.locator('#fin-listado tbody tr').filter({hasText:obra.nombre});
    await fila.getByText('Borrador',{exact:true}).waitFor();
    await fila.getByRole('button',{name:'Ver detalle'}).click();
    await p.locator('#fin-detalle').getByRole('button',{name:'Enviar a revisión'}).click();
    await p.locator('#fin-form-decision').getByRole('button',{name:'Enviar a revisión'}).click();
    await fila.getByText('Pendiente de revisión',{exact:true}).waitFor();
    const g=await entrar(jefe.usuario,jefe.clave);
    const pendiente=g.locator('#fin-listado tbody tr').filter({hasText:obra.nombre});
    await pendiente.getByRole('button',{name:'Ver detalle'}).click();
    await g.locator('#fin-detalle').getByRole('button',{name:'Aprobar',exact:true}).click();
    await g.locator('#fin-form-decision').getByRole('button',{name:'Aprobar valorización'}).click();
    await pendiente.getByText('Aprobada',{exact:true}).waitFor();
    await p.reload();
    await p.locator('#obra-gestion-fin').selectOption(String(obra.id));
    await p.getByRole('button',{name:'Pagos',exact:true}).click();
    await p.locator('#fin-tabla-pagos').getByRole('button',{name:'Registrar pago'}).click();
    const pago=p.locator('#fin-form-pago');
    await pago.locator('[name=importe]').fill('25');
    await pago.locator('[name=medio]').fill('Transferencia');
    await pago.locator('[name=referencia]').fill(randomUUID());
    await pago.getByRole('button',{name:'Registrar pago'}).click();
    await p.locator('#fin-tabla-pagos').getByText('Pago parcial',{exact:true}).waitFor();
    const descarga=p.waitForEvent('download');
    await p.getByRole('button',{name:'Exportar a Excel'}).click();
    assert.equal((await descarga).suggestedFilename(),'finanzas-pagos.xml');
    await p.setViewportSize({width:390,height:844});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
  }finally{await navegador.close();}
}
probar().then(()=>console.log('Edge verificó presupuesto, metrados, revisión, aprobación, pago, Excel y ancho móvil.'))
.catch(e=>{console.error(e);process.exitCode=1;});