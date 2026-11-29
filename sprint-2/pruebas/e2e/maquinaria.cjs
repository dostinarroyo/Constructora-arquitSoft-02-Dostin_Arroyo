const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright-core');
const { baseUrl, iniciar, encabezados } = require('../jest/sesion');

async function probar() {
  assert.ok(process.env.CONSTRUCTORA_URL);
  const clave = process.env.CONSTRUCTORA_CLAVE_PROYECTOS;
  const sesion = await iniciar('proyectos',clave);
  const creada = await fetch(baseUrl+'/api/proyectos',{method:'POST',headers:{...encabezados(sesion),'Content-Type':'application/json'},
    body:JSON.stringify({nombre:'Obra equipos '+randomUUID()})});
  assert.equal(creada.status,201);
  const obra = await creada.json();
  const navegador = await chromium.launch({channel:process.env.CONSTRUCTORA_CANAL_NAVEGADOR || (process.platform==='win32'?'msedge':'chromium')});
  try {
    const pagina = await navegador.newPage({viewport:{width:1672,height:941}});
    await pagina.goto(baseUrl+'/login.html');
    await pagina.locator('#usuario-acceso').fill('proyectos');
    await pagina.locator('#clave-acceso').fill(clave);
    await pagina.locator('#entrar-acceso').click();
    await pagina.locator('.menu-modulos a[href="#maquinaria"]').click();
    const total = pagina.locator('#maq-total');
    await total.getByText(/^\d+$/).waitFor();
    const anterior = Number(await total.textContent());
    await pagina.getByRole('button',{name:'Registrar maquinaria'}).click();
    const nombre = 'Compactadora '+randomUUID().slice(0,8);
    const ficha = pagina.locator('#ficha-equipo');
    await ficha.locator('[name=nombre]').fill(nombre);
    await ficha.locator('[name=marca]').fill('Marca comprobada');
    await ficha.getByRole('button',{name:'Guardar equipo'}).click();
    await total.getByText(String(anterior+1),{exact:true}).waitFor();
    await pagina.getByRole('searchbox',{name:'Buscar maquinaria'}).fill(nombre);
    const fila = pagina.locator('#directorio-equipos tr').filter({hasText:nombre});
    await fila.getByText('Disponible',{exact:true}).waitFor();
    const dialogo = pagina.locator('#operar-equipo');
    async function cambiar(etiqueta, valores = {}) {
      await fila.getByRole('button',{name:etiqueta+' '+nombre,exact:true}).click();
      for (const [campo,valor] of Object.entries(valores)) {
        const entrada = dialogo.locator('[name='+campo+']');
        if (['tipo','proyectoId'].includes(campo)) await entrada.selectOption(valor);
        else await entrada.fill(valor);
      }
      await dialogo.getByRole('button',{name:etiqueta === 'Desactivar' ? 'Desactivar equipo' : etiqueta,exact:true}).click();
      await dialogo.waitFor({state:'hidden'});
    }
    await cambiar('Asignar a obra',{proyectoId:String(obra.id)});
    await fila.getByText('En operación',{exact:true}).waitFor();
    await cambiar('Registrar utilización',{horas:'8',costo:'245.50'});
    await cambiar('Finalizar asignación',{nota:'Fin del servicio'});
    await cambiar('Registrar mantenimiento',{tipo:'CORRECTIVO',nota:'Revisión del equipo'});
    await fila.getByText('En mantenimiento',{exact:true}).waitFor();
    await cambiar('Finalizar mantenimiento',{nota:'Servicio terminado'});
    await fila.getByText('Disponible',{exact:true}).waitFor();
    await pagina.getByRole('button',{name:'Utilización',exact:true}).click();
    await pagina.locator('#tabla-una-utilizacion').getByText(nombre,{exact:true}).waitFor();
    await pagina.getByRole('button',{name:'Historial',exact:true}).click();
    await pagina.locator('#tabla-una-historial').getByText('Fin del servicio',{exact:true}).first().waitFor();
    await pagina.getByRole('button',{name:'Inventario',exact:true}).click();
    await cambiar('Desactivar',{nota:'Retiro de prueba'});
    await pagina.locator('#estado-equipo').selectOption('BAJA');
    await fila.getByText('Desactivado',{exact:true}).waitFor();
    await pagina.setViewportSize({width:390,height:844});
    assert.equal(await pagina.evaluate(()=>document.documentElement.scrollWidth),390);
  } finally {await navegador.close();}
}
probar().then(()=>console.log('Edge verificó alta, asignación, utilización, mantenimiento, historial y baja.'))
  .catch(error=>{console.error(error);process.exitCode=1;});