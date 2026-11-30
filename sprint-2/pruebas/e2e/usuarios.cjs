const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright-core');
const { baseUrl, iniciar, encabezados } = require('../jest/sesion');

async function probar() {
  const admin = await iniciar('admin', process.env.CONSTRUCTORA_CLAVE_ADMIN);
  const proyectos = await iniciar('proyectos', process.env.CONSTRUCTORA_CLAVE_PROYECTOS);
  const ruta = '/api/usuarios';
  const pedir = (sesion, recurso, method = 'GET', datos) => fetch(baseUrl + recurso,{
    method, headers:{...encabezados(sesion),'Content-Type':'application/json'},
    body:datos ? JSON.stringify(datos) : undefined
  });
  const usuario = 'cuenta-' + randomUUID().slice(0,8);
  const clave = randomUUID(), nueva = randomUUID();
  const antes = await (await pedir(admin,ruta+'/gestion')).json();
  assert.equal(antes.roles.length,6);
  assert.ok(!antes.roles.includes('REVISION'));
  assert.equal((await pedir(admin,ruta,'POST',{usuario,clave,rol:'REVISION'})).status,400);
  assert.equal((await pedir(proyectos,ruta+'/gestion')).status,403);
  assert.equal((await pedir(proyectos,ruta+'/auditoria')).status,403);
  assert.equal((await pedir(proyectos,ruta+'/admin/clave','PUT',{clave})).status,403);
  assert.equal((await pedir(admin,ruta+'/admin','PUT',{rol:'PROYECTOS',activa:false})).status,404);
  const navegador = await chromium.launch({channel:process.env.CONSTRUCTORA_CANAL_NAVEGADOR || (process.platform==='win32'?'msedge':'chromium')});
  try {
    const pagina = await navegador.newPage({viewport:{width:1672,height:941}});
    await pagina.goto(baseUrl+'/login.html');
    await pagina.locator('#usuario-acceso').fill('admin');
    await pagina.locator('#clave-acceso').fill(process.env.CONSTRUCTORA_CLAVE_ADMIN);
    await pagina.locator('#entrar-acceso').click();
    await pagina.locator('a[href="#usuarios"]').click();
    await pagina.getByRole('button',{name:'Nuevo usuario'}).click();
    const modal = pagina.locator('#dialogo-usuario');
    await modal.locator('[name=usuario]').fill(usuario);
    await modal.locator('[name=nombres]').fill('Cuenta de prueba');
    await modal.locator('[name=correo]').fill(usuario+'@ejemplo.test');
    assert.equal(await modal.locator('[name=rol] option[value=REVISION]').count(),0);
    await modal.locator('[name=rol]').selectOption('ALMACEN');
    await modal.locator('[name=clave]').fill(clave);
    await modal.getByRole('button',{name:'Guardar'}).click();
    await pagina.getByText('Cuenta guardada.',{exact:true}).waitFor();
    await pagina.locator('#filtros-usuarios [name=texto]').fill(usuario);
    await pagina.locator('#contador-usuarios').filter({hasText:'Mostrando 1–1 de 1 usuarios'}).waitFor();
    const original = await iniciar(usuario,clave);
    assert.equal(original.acceso.headers.get('location'),baseUrl+'/');
    assert.equal((await pedir(original,ruta)).status,403);
    assert.equal((await pedir(original,ruta+'/gestion')).status,403);
    const filtrado = await (await pedir(admin,ruta+'/gestion?texto='+usuario)).json();
    assert.equal(filtrado.total,antes.total+1);
    assert.equal(filtrado.filas[0].correo,usuario+'@ejemplo.test');
    assert.ok(filtrado.filas[0].acceso);
    assert.equal((await pedir(admin,ruta,'POST',{usuario,clave,rol:'ALMACEN'})).status,409);
    assert.equal((await pedir(admin,ruta+'/'+usuario,'PUT',{rol:'REVISION',activa:true})).status,400);
    assert.equal((await pedir(admin,ruta+'/'+usuario+'/perfil','PUT',{
      rol:'PERSONAL',nombres:'Perfil editado',correo:usuario+'@ejemplo.test'
    })).status,204);
    assert.equal((await pedir(original,'/sesion')).status,401);
    const previo = await iniciar(usuario,clave);
    assert.equal((await (await pedir(previo,'/sesion')).json()).rol,'PERSONAL');
    assert.equal((await pedir(admin,ruta+'/'+usuario+'/clave','PUT',{clave:nueva})).status,204);
    assert.equal((await pedir(previo,'/sesion')).status,401);
    const actual = await iniciar(usuario,nueva);
    assert.equal(actual.acceso.headers.get('location'),baseUrl+'/');
    await pagina.locator('#filtros-usuarios [name=texto]').fill(usuario+'@ejemplo.test');
    await pagina.locator('#cuentas').getByText('Perfil editado',{exact:true}).waitFor();
    pagina.once('dialog',d=>d.accept());
    await pagina.getByRole('button',{name:'Desactivar '+usuario}).click();
    await pagina.getByText('Cuenta desactivada.',{exact:true}).waitFor();
    assert.equal((await pedir(actual,'/sesion')).status,401);
    await pagina.getByRole('button',{name:'Roles y permisos'}).click();
    await pagina.getByRole('heading',{name:'Matriz de permisos'}).waitFor();
    await pagina.getByRole('button',{name:'Auditoría'}).click();
    await pagina.locator('#usuarios-auditoria').getByText('Crear cuenta',{exact:true}).first().waitFor();
    const obra = await pedir(proyectos,'/api/proyectos','POST',{nombre:'Obra para auditoría '+randomUUID()});
    assert.equal(obra.status,201);
    const auditoria = await (await pedir(admin,ruta+'/auditoria')).json();
    assert.ok(auditoria.some(e=>e.operacion==='Cambiar rol o estado' && e.registro===usuario && e.resultado===204));
    assert.ok(!JSON.stringify(auditoria).includes(clave) && !JSON.stringify(auditoria).includes(nueva));
    assert.ok(auditoria.some(e=>e.modulo==='Proyectos' && e.actor==='proyectos' && e.resultado===201));
  } finally {
    await navegador.close();
  }
}

probar().then(()=>console.log('Administración verificada en API y navegador.'))
  .catch(error=>{console.error(error);process.exitCode=1;});
