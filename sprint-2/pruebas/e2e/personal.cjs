const assert = require('node:assert/strict');
const { randomUUID, randomInt } = require('node:crypto');
const { chromium } = require('playwright-core');
const { baseUrl, iniciar, encabezados } = require('../jest/sesion');

async function probar() {
  assert.ok(process.env.CONSTRUCTORA_URL, 'Se requiere una instancia aislada.');
  const [admin, proyectos] = await Promise.all(['admin','proyectos'].map(rol =>
    iniciar(rol, process.env['CONSTRUCTORA_CLAVE_' + rol.toUpperCase()])));
  const crear = async (sesion, ruta, datos) => {
    const respuesta = await fetch(baseUrl + ruta, {method:'POST', headers:{...encabezados(sesion),'Content-Type':'application/json'}, body:JSON.stringify(datos)});
    assert.equal(respuesta.status,201);
    return respuesta.json();
  };
  const cuenta = {usuario:'personal-' + randomUUID(),clave:randomUUID(),rol:'PERSONAL'};
  await crear(admin,'/api/usuarios',cuenta);
  const obra = await crear(proyectos,'/api/proyectos',{nombre:'Obra de asistencia ' + randomUUID()});
  const actividad = await crear(proyectos,'/api/proyectos/' + obra.id + '/actividades',{nombre:'Replanteo de obra'});
  const navegador = await chromium.launch({channel: process.env.CONSTRUCTORA_CANAL_NAVEGADOR || (process.platform === 'win32' ? 'msedge' : 'chromium')});
  try {
    const pagina = await navegador.newPage({viewport:{width:1672,height:941}});
    await pagina.goto(baseUrl + '/login.html');
    await pagina.locator('#usuario-acceso').fill(cuenta.usuario);
    await pagina.locator('#clave-acceso').fill(cuenta.clave);
    await pagina.locator('#entrar-acceso').click();
    await pagina.locator('.menu-modulos a[href="#personal"]').click();
    const total = pagina.locator('#personal-total');
    await total.getByText(/^\d+$/).waitFor();
    const inicial = Number(await total.textContent());
    const ficha = pagina.locator('#ficha-trabajador');
    const persona = 'Prueba ' + randomUUID().slice(0,8);
    for (const [campo, valor] of Object.entries({nombres:persona,apellidos:'Sintética',dni:String(randomInt(10000000,99999999)),cargo:'Oficial',especialidad:'Carpintería'})) {
      await ficha.locator('[name="' + campo + '"]').fill(valor);
    }
    await ficha.getByRole('button',{name:'Guardar trabajador'}).click();
    await total.getByText(String(inicial + 1),{exact:true}).waitFor();
    await pagina.getByRole('searchbox',{name:'Buscar trabajador'}).fill(persona);
    const fila = pagina.locator('#directorio-personal tbody tr').filter({hasText:persona});
    await fila.getByText('Disponible',{exact:true}).waitFor();
    await fila.getByRole('button',{name:/Editar/}).click();
    await ficha.locator('[name="cargo"]').fill('Operario');
    await ficha.getByRole('button',{name:'Guardar trabajador'}).click();
    await fila.getByText('Operario',{exact:true}).waitFor();
    await fila.getByRole('button',{name:/Asignar a/}).click();
    const asignar = pagina.locator('#asignar-personal');
    await asignar.locator('[name="proyectoId"]').selectOption(String(obra.id));
    await asignar.locator('[name="actividadId"]').selectOption(String(actividad.id));
    await asignar.getByRole('button',{name:'Guardar asignación'}).click();
    await fila.getByText('Asignado',{exact:true}).waitFor();
    await fila.getByText(actividad.nombre,{exact:true}).waitFor();
    if (process.env.CONSTRUCTORA_CAPTURA_PERSONAL) await pagina.screenshot({path:process.env.CONSTRUCTORA_CAPTURA_PERSONAL,fullPage:true});
    await pagina.getByRole('button',{name:'Control de asistencia'}).click();
    await pagina.locator('#obra-asistencia-personal').selectOption(String(obra.id));
    const jornada = pagina.locator('.jornada-personal').filter({hasText:persona});
    await jornada.getByRole('button',{name:'Registrar asistencia'}).click();
    await jornada.getByText('PRESENTE · 8 h',{exact:true}).waitFor();
    await pagina.getByRole('button',{name:'Personal por obra'}).click();
    await pagina.locator('#resumen-obra-personal').selectOption(String(obra.id));
    await pagina.locator('#totales-obra-personal').getByText(/^1 asignados/).waitFor();
    await pagina.getByRole('button',{name:'Asignaciones',exact:true}).click();
    await pagina.getByRole('button',{name:new RegExp('Finalizar asignación de ' + persona)}).click();
    await pagina.locator('#confirmar-personal [name="motivo"]').fill('Cierre de prueba');
    await pagina.getByRole('button',{name:'Confirmar',exact:true}).click();
    await pagina.locator('#dialogo-personal').waitFor({state:'hidden'});
    await pagina.getByRole('button',{name:'Trabajadores',exact:true}).click();
    await fila.getByText('Disponible',{exact:true}).waitFor();
    await fila.getByRole('button',{name:/Desactivar a/}).click();
    await pagina.locator('#confirmar-personal [name="motivo"]').fill('Fin de contrato de prueba');
    await pagina.getByRole('button',{name:'Confirmar',exact:true}).click();
    await fila.getByText('Inactivo',{exact:true}).waitFor();
    await fila.getByRole('button',{name:/Historial de/}).click();
    await pagina.locator('#historial-personal').getByText('Cierre de prueba',{exact:true}).waitFor();
    await pagina.getByRole('button',{name:'Trabajadores',exact:true}).click();
    await pagina.setViewportSize({width:390,height:844});
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth),390);
  } finally {await navegador.close();}
}
probar().then(() => console.log('Edge verificó directorio, asignación por actividad, asistencia, cierre, baja e historial.'))
  .catch(error => {console.error(error);process.exitCode=1;});